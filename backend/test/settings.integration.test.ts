import "dotenv/config";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import mongoose from "mongoose";
import { connectToE2EDatabase } from "../src/config/database";
import app from "../src/app";
import { OrganizationInvitation } from "../src/models/organization-invitation.model";
import { User } from "../src/models/user.model";
import { signAuthToken } from "../src/utils/jwt";

test(
  "admin settings change password and filter team and invitation history",
  { skip: process.env.E2E_TEST_MODE !== "true" },
  async () => {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri || !process.env.JWT_SECRET) {
      throw new Error("E2E_TEST_MODE requires MONGODB_URI and JWT_SECRET");
    }

    const suffix = randomBytes(12).toString("hex");
    const organizationId = new mongoose.Types.ObjectId();
    const adminEmail = `settings-admin-${suffix}@example.com`;
    const updatedAdminEmail = `settings-updated-admin-${suffix}@example.com`;
    const workerEmail = `settings-worker-${suffix}@example.com`;
    const disabledWorkerEmail = `settings-disabled-${suffix}@example.com`;
    const subcontractorEmail = `settings-subcontractor-${suffix}@example.com`;
    let connected = false;
    let server: ReturnType<typeof app.listen> | undefined;

    try {
      await connectToE2EDatabase(mongoUri, { serverSelectionTimeoutMS: 8000 });
      connected = true;
      await Promise.all([User.init(), OrganizationInvitation.init()]);

      const admin = await User.create({
        fullName: "Settings Test Admin",
        email: adminEmail,
        password: "current-settings-password",
        role: "ADMIN",
        organizationId,
        onboardingStatus: "COMPLETED",
      });
      await User.create([
        {
          fullName: "Active Worker",
          email: workerEmail,
          password: "temporary-worker-password",
          role: "WORKER",
          status: "ACTIVE",
          organizationId,
        },
        {
          fullName: "Disabled Worker",
          email: disabledWorkerEmail,
          password: "temporary-worker-password",
          role: "WORKER",
          status: "DISABLED",
          organizationId,
        },
        {
          fullName: "Active Subcontractor",
          email: subcontractorEmail,
          password: "temporary-subcontractor-password",
          role: "SUBCONTRACTOR",
          status: "ACTIVE",
          organizationId,
        },
      ]);

      const invitationStatuses = ["PENDING", "ACCEPTED", "REVOKED"] as const;
      await OrganizationInvitation.create(
        invitationStatuses.map((status, index) => ({
          organizationId,
          fullName: `History Member ${index}`,
          email: `history-${index}-${suffix}@example.com`,
          role: "WORKER",
          invitedBy: admin._id,
          tokenHash: randomBytes(32).toString("hex"),
          status,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          acceptedAt: status === "ACCEPTED" ? new Date() : null,
        })),
      );

      server = app.listen(0);
      await once(server, "listening");
      const address = server.address();
      assert.ok(address && typeof address !== "string");
      const baseUrl = `http://127.0.0.1:${(address as AddressInfo).port}/api`;
      const headers = {
        authorization: `Bearer ${signAuthToken(admin.id)}`,
        "content-type": "application/json",
      };

      const accountBefore = await fetch(`${baseUrl}/settings/account`, {
        headers,
      });
      assert.equal(accountBefore.status, 200);
      assert.equal((await accountBefore.json()).account.email, adminEmail);

      const accountUpdate = await fetch(`${baseUrl}/settings/account`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          fullName: "Updated Settings Admin",
          email: updatedAdminEmail,
          currentPassword: "current-settings-password",
        }),
      });
      assert.equal(accountUpdate.status, 200);
      assert.equal((await accountUpdate.json()).account.email, updatedAdminEmail);

      const invalidPasswordChange = await fetch(`${baseUrl}/settings/password`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          currentPassword: "incorrect-current-password",
          newPassword: "replacement-settings-password",
        }),
      });
      assert.equal(invalidPasswordChange.status, 401);

      const passwordChange = await fetch(`${baseUrl}/settings/password`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          currentPassword: "current-settings-password",
          newPassword: "replacement-settings-password",
        }),
      });
      assert.equal(passwordChange.status, 200);
      assert.deepEqual(await passwordChange.json(), {
        message: "Password changed successfully",
      });

      const oldPasswordLogin = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: updatedAdminEmail,
          password: "current-settings-password",
        }),
      });
      assert.equal(oldPasswordLogin.status, 401);

      const newPasswordLogin = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: updatedAdminEmail,
          password: "replacement-settings-password",
        }),
      });
      assert.equal(newPasswordLogin.status, 200);

      const filteredTeam = await fetch(
        `${baseUrl}/organization/team?role=WORKER&status=ACTIVE`,
        { headers },
      );
      assert.equal(filteredTeam.status, 200);
      const filteredTeamBody = (await filteredTeam.json()) as {
        members: {
          email: string;
          role: string;
          status: string;
        }[];
      };
      assert.equal(filteredTeamBody.members.length, 1);
      assert.equal(filteredTeamBody.members[0].email, workerEmail);
      assert.equal(filteredTeamBody.members[0].role, "WORKER");
      assert.equal(filteredTeamBody.members[0].status, "ACTIVE");

      const invalidRoleFilter = await fetch(
        `${baseUrl}/organization/team?role=ADMIN`,
        { headers },
      );
      assert.equal(invalidRoleFilter.status, 400);

      const invitationHistory = await fetch(
        `${baseUrl}/organization-invitations`,
        { headers },
      );
      assert.equal(invitationHistory.status, 200);
      const historyBody = (await invitationHistory.json()) as {
        invitations: { status: string; tokenHash?: string }[];
        summary: { total: number };
      };
      assert.equal(historyBody.summary.total, 3);
      assert.deepEqual(
        historyBody.invitations.map((invitation) => invitation.status).sort(),
        ["ACCEPTED", "PENDING", "REVOKED"],
      );
      assert.equal(
        historyBody.invitations.some((invitation) => "tokenHash" in invitation),
        false,
      );
    } finally {
      if (server?.listening) {
        await new Promise<void>((resolve, reject) => {
          server?.close((error) => (error ? reject(error) : resolve()));
        });
      }
      if (connected) {
        await OrganizationInvitation.deleteMany({ organizationId });
        await User.deleteMany({
          email: {
            $in: [
              adminEmail,
              updatedAdminEmail,
              workerEmail,
              disabledWorkerEmail,
              subcontractorEmail,
            ],
          },
        });
        await mongoose.disconnect();
      }
    }
  },
);
