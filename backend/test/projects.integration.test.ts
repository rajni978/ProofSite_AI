import "dotenv/config";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import mongoose from "mongoose";
import { connectToE2EDatabase } from "../src/config/database";
import app from "../src/app";
import { Organization } from "../src/models/organization.model";
import { Project } from "../src/models/project.model";
import { User } from "../src/models/user.model";
import { signAuthToken } from "../src/utils/jwt";

function projectUrl(port: number, path = ""): string {
  return `http://127.0.0.1:${port}/api/projects${path}`;
}

test(
  "project CRUD enforces authentication, ADMIN role, and organization-level access",
  { skip: process.env.E2E_TEST_MODE !== "true" },
  async () => {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri || !process.env.JWT_SECRET) {
      throw new Error("E2E_TEST_MODE requires MONGODB_URI and JWT_SECRET");
    }

    let connected = false;
    let server: ReturnType<typeof app.listen> | undefined;
    const createdIds: { userIds: string[]; orgIds: string[]; projectIds: string[] } = {
      userIds: [],
      orgIds: [],
      projectIds: [],
    };

    try {
      await connectToE2EDatabase(mongoUri, { serverSelectionTimeoutMS: 8000 });
      connected = true;
      await Promise.all([Organization.init(), Project.init()]);

      server = app.listen(0);
      await once(server, "listening");
      const address = server.address();
      assert.ok(address && typeof address !== "string");
      const port = (address as AddressInfo).port;

      async function provisionAdminWithOrg(suffix: string) {
        const email = `project-admin-${suffix}@example.com`;
        const user = await User.create({
          fullName: "Project Admin",
          email,
          password: "temporary-admin-password",
          role: "ADMIN",
        });
        createdIds.userIds.push(user.id);

        const organization = await Organization.create({
          ownerUserId: user._id,
          company: {
            companyName: `Co ${suffix}`,
            businessEmail: `office-${suffix}@example.com`,
            phone: "+1 (206) 555-0000",
            address: {
              street: "100 Main Street",
              city: "Seattle",
              region: "Washington",
              postalCode: "98101",
              country: "United States",
            },
          },
          contact: { name: "Taylor Morgan", designation: "Project Director" },
          firstProject: null,
          currentStep: "review",
          onboardingStatus: "COMPLETED",
          initialProjectId: null,
        });
        createdIds.orgIds.push(organization.id);

        user.organizationId = organization._id;
        await user.save();

        const token = signAuthToken(user.id);
        const headers = {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        };
        return { userId: user.id, organizationId: organization.id, headers };
      }

      const adminA = await provisionAdminWithOrg(randomBytes(6).toString("hex"));
      const adminB = await provisionAdminWithOrg(randomBytes(6).toString("hex"));
      const worker = await User.create({
        fullName: "Project Worker",
        email: `project-worker-${randomBytes(6).toString("hex")}@example.com`,
        password: "temporary-worker-password",
        role: "WORKER",
      });
      createdIds.userIds.push(worker.id);
      const workerHeaders = {
        authorization: `Bearer ${signAuthToken(worker.id)}`,
        "content-type": "application/json",
      };

      const projectInput = {
        name: "Riverside Tower",
        siteAddress: "200 River Avenue",
        location: "Portland, Oregon",
        startDate: "2027-04-01",
        endDate: "2028-08-31",
      };

      const unauthenticatedList = await fetch(projectUrl(port));
      assert.equal(unauthenticatedList.status, 401);

      const unauthenticatedCreate = await fetch(projectUrl(port), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(projectInput),
      });
      assert.equal(unauthenticatedCreate.status, 401);

      const forbiddenCreate = await fetch(projectUrl(port), {
        method: "POST",
        headers: workerHeaders,
        body: JSON.stringify(projectInput),
      });
      assert.equal(forbiddenCreate.status, 403);

      const createResponse = await fetch(projectUrl(port), {
        method: "POST",
        headers: adminA.headers,
        body: JSON.stringify(projectInput),
      });
      assert.equal(createResponse.status, 201);
      const createBody = await createResponse.text();
      const created = JSON.parse(createBody) as {
        project: { id: string; name: string; organizationId: string; status: string };
      };
      assert.equal(created.project.name, "Riverside Tower");
      assert.equal(created.project.organizationId, adminA.organizationId);
      assert.equal(created.project.status, "PLANNING");
      createdIds.projectIds.push(created.project.id);

      const listResponse = await fetch(projectUrl(port), { headers: adminA.headers });
      assert.equal(listResponse.status, 200);
      const listBody = (await listResponse.json()) as {
        projects: { id: string }[];
      };
      assert.equal(listBody.projects.length, 1);
      assert.equal(listBody.projects[0].id, created.project.id);

      const crossOrgList = await fetch(projectUrl(port), { headers: adminB.headers });
      assert.equal(crossOrgList.status, 200);
      const crossOrgBody = (await crossOrgList.json()) as { projects: { id: string }[] };
      assert.equal(crossOrgBody.projects.length, 0);

      const getResponse = await fetch(
        projectUrl(port, `/${created.project.id}`),
        { headers: adminA.headers },
      );
      assert.equal(getResponse.status, 200);
      const getBody = (await getResponse.json()) as { project: { id: string; name: string } };
      assert.equal(getBody.project.id, created.project.id);
      assert.equal(getBody.project.name, "Riverside Tower");

      const crossOrgGet = await fetch(
        projectUrl(port, `/${created.project.id}`),
        { headers: adminB.headers },
      );
      assert.equal(crossOrgGet.status, 404);

      const invalidIdResponse = await fetch(projectUrl(port, "/not-an-object-id"), {
        headers: adminA.headers,
      });
      assert.equal(invalidIdResponse.status, 400);

      const fakeId = new mongoose.Types.ObjectId().toString();
      const missingResponse = await fetch(projectUrl(port, `/${fakeId}`), {
        headers: adminA.headers,
      });
      assert.equal(missingResponse.status, 404);

      const updateResponse = await fetch(projectUrl(port, `/${created.project.id}`), {
        method: "PATCH",
        headers: adminA.headers,
        body: JSON.stringify({
          name: "Riverside Tower Updated",
          status: "ACTIVE",
        }),
      });
      assert.equal(updateResponse.status, 200);
      const updateBody = await updateResponse.text();
      const updated = JSON.parse(updateBody) as {
        project: { id: string; name: string; status: string };
      };
      assert.equal(updated.project.name, "Riverside Tower Updated");
      assert.equal(updated.project.status, "ACTIVE");

      const badDateResponse = await fetch(projectUrl(port, `/${created.project.id}`), {
        method: "PATCH",
        headers: adminA.headers,
        body: JSON.stringify({
          startDate: "2029-01-01",
          endDate: "2028-01-01",
        }),
      });
      assert.equal(badDateResponse.status, 400);

      // Updating only startDate to a date after the stored endDate must be rejected.
      const startDateTooLateResponse = await fetch(
        projectUrl(port, `/${created.project.id}`),
        {
          method: "PATCH",
          headers: adminA.headers,
          body: JSON.stringify({ startDate: "2029-01-01" }),
        },
      );
      assert.equal(startDateTooLateResponse.status, 400);

      // Updating only endDate to a date before the stored startDate must be rejected.
      const endDateTooEarlyResponse = await fetch(
        projectUrl(port, `/${created.project.id}`),
        {
          method: "PATCH",
          headers: adminA.headers,
          body: JSON.stringify({ endDate: "2026-01-01" }),
        },
      );
      assert.equal(endDateTooEarlyResponse.status, 400);

      const forbiddenUpdate = await fetch(projectUrl(port, `/${created.project.id}`), {
        method: "PATCH",
        headers: workerHeaders,
        body: JSON.stringify({ name: "Nope" }),
      });
      assert.equal(forbiddenUpdate.status, 403);

      const workerList = await fetch(projectUrl(port), { headers: workerHeaders });
      assert.equal(workerList.status, 403);
    } finally {
      if (server?.listening) {
        await new Promise<void>((resolve, reject) => {
          server?.close((error) => (error ? reject(error) : resolve()));
        });
      }
      if (connected) {
        for (const projectId of createdIds.projectIds) {
          await Project.deleteOne({ _id: projectId }).catch(() => undefined);
        }
        for (const orgId of createdIds.orgIds) {
          await Organization.deleteOne({ _id: orgId }).catch(() => undefined);
        }
        for (const userId of createdIds.userIds) {
          await User.deleteOne({ _id: userId }).catch(() => undefined);
        }
        await mongoose.disconnect();
      }
    }
  },
);
