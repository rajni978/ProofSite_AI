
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
import { ProjectAssignment } from "../src/models/project-assignment.model";
import { User } from "../src/models/user.model";
import { WorkerProjectAssignment } from "../src/models/worker-project-assignment.model";
import { signAuthToken } from "../src/utils/jwt";

function apiUrl(port: number, path: string): string {
  return `http://127.0.0.1:${port}/api${path}`;
}

test(
  "worker management and project assignments enforce subcontractor ownership",
  { skip: process.env.E2E_TEST_MODE !== "true" },
  async () => {
    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri || !process.env.JWT_SECRET) {
      throw new Error("E2E_TEST_MODE requires MONGODB_URI and JWT_SECRET");
    }

    let connected = false;
    let server: ReturnType<typeof app.listen> | undefined;

    const createdUserIds: string[] = [];
    const createdOrganizationIds: string[] = [];
    const createdProjectIds: string[] = [];

    try {
      await connectToE2EDatabase(mongoUri, {
        serverSelectionTimeoutMS: 8000,
      });
      connected = true;

      await Promise.all([
        Organization.init(),
        Project.init(),
        ProjectAssignment.init(),
        WorkerProjectAssignment.init(),
        User.init(),
      ]);

      server = app.listen(0);
      await once(server, "listening");

      const address = server.address();
      assert.ok(address && typeof address !== "string");

      const port = (address as AddressInfo).port;
      const suffix = randomBytes(6).toString("hex");

      // Create Admin and Organization.
      const admin = await User.create({
        fullName: "Test Admin",
        email: `worker-test-admin-${suffix}@example.com`,
        password: "temporary-admin-password",
        role: "ADMIN",
      });
      createdUserIds.push(admin.id);

      const organization = await Organization.create({
        ownerUserId: admin._id,
        company: {
          companyName: `Worker Test Company ${suffix}`,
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
        contact: {
          name: "Test Contact",
          designation: "Project Director",
        },
        firstProject: null,
        currentStep: "review",
        onboardingStatus: "COMPLETED",
        initialProjectId: null,
      });
      createdOrganizationIds.push(organization.id);

      admin.organizationId = organization._id;
      await admin.save();

      // Helper to create test users.
      async function createUser(
        role: "SUBCONTRACTOR" | "WORKER",
        name: string,
        email: string,
        subcontractorId?: mongoose.Types.ObjectId,
      ) {
        const user = await User.create({
          fullName: name,
          email,
          password: "temporary-user-password",
          role,
          organizationId: organization._id,
          ...(role === "WORKER"
            ? { subcontractorId: subcontractorId ?? null }
            : {}),
        });

        createdUserIds.push(user.id);
        return user;
      }

      const subcontractorA = await createUser(
        "SUBCONTRACTOR",
        "Subcontractor A",
        `sub-a-${suffix}@example.com`,
      );

      const subcontractorB = await createUser(
        "SUBCONTRACTOR",
        "Subcontractor B",
        `sub-b-${suffix}@example.com`,
      );

      const workerA = await createUser(
        "WORKER",
        "Worker A",
        `worker-a-${suffix}@example.com`,
        subcontractorA._id,
      );

      const workerB = await createUser(
        "WORKER",
        "Worker B",
        `worker-b-${suffix}@example.com`,
        subcontractorB._id,
      );

      // Create an active project.
      const project = await Project.create({
        organizationId: organization._id,
        name: "Worker Assignment Test Project",
        siteAddress: "200 River Avenue",
        location: "Seattle, Washington",
        startDate: new Date("2027-04-01"),
        endDate: new Date("2028-08-31"),
        status: "ACTIVE",
        createdBy: admin._id,
      });
      createdProjectIds.push(project.id);

      // Admin assigns this project to Subcontractor A.
      await ProjectAssignment.create({
        organizationId: organization._id,
        projectId: project._id,
        subcontractorId: subcontractorA._id,
        assignedBy: admin._id,
        status: "ACTIVE",
      });

      function headers(userId: string) {
        return {
          authorization: `Bearer ${signAuthToken(userId)}`,
          "content-type": "application/json",
        };
      }

      const adminHeaders = headers(admin.id);
      const subcontractorAHeaders = headers(subcontractorA.id);
      const subcontractorBHeaders = headers(subcontractorB.id);
      const workerHeaders = headers(workerA.id);

      // 1. Subcontractor A should see only their own worker.
      const subcontractorWorkerList = await fetch(
        apiUrl(port, "/workers"),
        { headers: subcontractorAHeaders },
      );

      assert.equal(subcontractorWorkerList.status, 200);

      const subcontractorWorkerBody =
        (await subcontractorWorkerList.json()) as {
          workers: { id: string }[];
          summary: {
            total: number;
            active: number;
            disabled: number;
          };
        };

      assert.deepEqual(
        subcontractorWorkerBody.workers.map((worker) => worker.id),
        [workerA.id],
      );

      assert.deepEqual(subcontractorWorkerBody.summary, {
        total: 1,
        active: 1,
        disabled: 0,
      });

      // 2. Admin should see both workers in the organization.
      const adminWorkerList = await fetch(
        apiUrl(port, "/workers"),
        { headers: adminHeaders },
      );

      assert.equal(adminWorkerList.status, 200);

      const adminWorkerBody = (await adminWorkerList.json()) as {
        workers: { id: string }[];
        summary: {
          total: number;
          active: number;
          disabled: number;
        };
      };

      assert.equal(adminWorkerBody.workers.length, 2);

      assert.deepEqual(
        new Set(adminWorkerBody.workers.map((worker) => worker.id)),
        new Set([workerA.id, workerB.id]),
      );

      assert.equal(adminWorkerBody.summary.total, 2);

      // 3. A Worker must not access worker management.
      const workerList = await fetch(
        apiUrl(port, "/workers"),
        { headers: workerHeaders },
      );

      assert.equal(workerList.status, 403);

      // 4. Subcontractor B has no assignment to this project.
      const unassignedSubcontractorList = await fetch(
        apiUrl(port, `/projects/${project.id}/workers`),
        { headers: subcontractorBHeaders },
      );

      assert.equal(unassignedSubcontractorList.status, 403);

      // 5. Subcontractor A cannot assign a worker belonging to B.
      const crossTeamAssignment = await fetch(
        apiUrl(port, `/projects/${project.id}/workers`),
        {
          method: "POST",
          headers: subcontractorAHeaders,
          body: JSON.stringify({ workerId: workerB.id }),
        },
      );

      assert.equal(crossTeamAssignment.status, 404);

      // 6. Subcontractor A can assign their own worker.
      const validAssignment = await fetch(
        apiUrl(port, `/projects/${project.id}/workers`),
        {
          method: "POST",
          headers: subcontractorAHeaders,
          body: JSON.stringify({ workerId: workerA.id }),
        },
      );

      assert.equal(validAssignment.status, 201);

      const validAssignmentBody = (await validAssignment.json()) as {
        assignment: {
          id: string;
          workerId: string;
          status: string;
        };
      };

      assert.equal(validAssignmentBody.assignment.workerId, workerA.id);
      assert.equal(validAssignmentBody.assignment.status, "ACTIVE");

      // 7. Duplicate active assignment must be rejected.
      const duplicateAssignment = await fetch(
        apiUrl(port, `/projects/${project.id}/workers`),
        {
          method: "POST",
          headers: subcontractorAHeaders,
          body: JSON.stringify({ workerId: workerA.id }),
        },
      );

      assert.equal(duplicateAssignment.status, 409);

      // 8. Subcontractor A can list their project's worker assignments.
      const assignmentList = await fetch(
        apiUrl(port, `/projects/${project.id}/workers`),
        { headers: subcontractorAHeaders },
      );

      assert.equal(assignmentList.status, 200);

      const assignmentListBody = (await assignmentList.json()) as {
        assignments: {
          workerId: string;
          subcontractorId: string;
          status: string;
        }[];
      };

      assert.equal(assignmentListBody.assignments.length, 1);
      assert.equal(assignmentListBody.assignments[0].workerId, workerA.id);
      assert.equal(
        assignmentListBody.assignments[0].subcontractorId,
        subcontractorA.id,
      );

      // 9. Worker can see their assigned active project.
      const workerProjects = await fetch(
        apiUrl(port, "/workers/me/projects"),
        { headers: workerHeaders },
      );

      assert.equal(workerProjects.status, 200);

      const workerProjectsBody = (await workerProjects.json()) as {
        projects: { id: string; name: string }[];
      };

      assert.equal(workerProjectsBody.projects.length, 1);
      assert.equal(workerProjectsBody.projects[0].id, project.id);
      assert.equal(
        workerProjectsBody.projects[0].name,
        "Worker Assignment Test Project",
      );

      // 10. Remove the worker from the project.
      const assignmentId = validAssignmentBody.assignment.id;

      const removeAssignment = await fetch(
        apiUrl(
          port,
          `/projects/${project.id}/workers/${assignmentId}`,
        ),
        {
          method: "DELETE",
          headers: subcontractorAHeaders,
        },
      );

      assert.equal(removeAssignment.status, 200);

      // Worker should no longer see the project.
      const workerProjectsAfterRemoval = await fetch(
        apiUrl(port, "/workers/me/projects"),
        { headers: workerHeaders },
      );

      assert.equal(workerProjectsAfterRemoval.status, 200);

      const workerProjectsAfterRemovalBody =
        (await workerProjectsAfterRemoval.json()) as {
          projects: { id: string }[];
        };

      assert.equal(workerProjectsAfterRemovalBody.projects.length, 0);
    } finally {
      if (server?.listening) {
        await new Promise<void>((resolve, reject) => {
          server?.close((error) =>
            error ? reject(error) : resolve(),
          );
        });
      }

      if (connected) {
        // Delete assignments using the test project IDs.
        // This also cleans up if an assertion failed before an ID was saved.
        if (createdProjectIds.length > 0) {
          await WorkerProjectAssignment.deleteMany({
            projectId: { $in: createdProjectIds },
          }).catch(() => undefined);

          await ProjectAssignment.deleteMany({
            projectId: { $in: createdProjectIds },
          }).catch(() => undefined);

          await Project.deleteMany({
            _id: { $in: createdProjectIds },
          }).catch(() => undefined);
        }

        if (createdUserIds.length > 0) {
          await User.deleteMany({
            _id: { $in: createdUserIds },
          }).catch(() => undefined);
        }

        if (createdOrganizationIds.length > 0) {
          await Organization.deleteMany({
            _id: { $in: createdOrganizationIds },
          }).catch(() => undefined);
        }

        await mongoose.disconnect();
      }
    }
  },
);
