import "dotenv/config";
import mongoose from "mongoose";
import { connectToE2EDatabase } from "../config/database";
import { getServerEnvironment } from "../config/environment";
import { AIVerification } from "../models/ai-verification.model";
import { Attendance } from "../models/attendance.model";
import { Milestone } from "../models/milestone.model";
import { Organization } from "../models/organization.model";
import { OrganizationInvitation } from "../models/organization-invitation.model";
import { Payment } from "../models/payment.model";
import { Project } from "../models/project.model";
import { ProjectAssignment } from "../models/project-assignment.model";
import { Submission } from "../models/submission.model";
import { User } from "../models/user.model";
import { WorkerProjectAssignment } from "../models/worker-project-assignment.model";
import {
  cleanupE2ERecords,
  E2E_SEED_GROUPS,
  E2E_SEED_MANIFEST_ID,
  type E2ESeedGroup,
  type E2ESeedManifest,
} from "../utils/e2e-seed-manifest";

async function cleanupE2E(): Promise<void> {
  if (process.env.E2E_TEST_MODE !== "true") {
    throw new Error("E2E cleanup requires E2E_TEST_MODE=true");
  }
  const expectedRunId = process.env.E2E_RUN_ID;
  if (
    !expectedRunId ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      expectedRunId,
    )
  ) {
    throw new Error("E2E_RUN_ID must match the run ID printed by the seed command");
  }

  const { MONGODB_URI, JWT_SECRET } = getServerEnvironment();
  await connectToE2EDatabase(MONGODB_URI);

  const database = mongoose.connection.db;
  if (!database) throw new Error("MongoDB connection is not ready");
  const manifestCollection =
    database.collection<E2ESeedManifest>("e2e_seed_manifests");
  const collections: Record<E2ESeedGroup, string> = {
    users: User.collection.name,
    organizations: Organization.collection.name,
    projects: Project.collection.name,
    projectAssignments: ProjectAssignment.collection.name,
    workerProjectAssignments: WorkerProjectAssignment.collection.name,
    attendances: Attendance.collection.name,
    submissions: Submission.collection.name,
    aiVerifications: AIVerification.collection.name,
    milestones: Milestone.collection.name,
    payments: Payment.collection.name,
    invitations: OrganizationInvitation.collection.name,
  };

  const session = await mongoose.startSession();
  let cleaned = false;
  try {
    await session.withTransaction(async () => {
      cleaned = false;
      const rawManifest = await manifestCollection.findOne(
        { _id: E2E_SEED_MANIFEST_ID },
        { session },
      );
      if (!rawManifest) return;

      const store = {
        async findOwnedIds(group: E2ESeedGroup, ids: string[], runId: string) {
          const documents = await database
            .collection(collections[group])
            .find(
              {
                _id: { $in: ids.map((id) => new mongoose.Types.ObjectId(id)) },
                _e2eRunId: runId,
              },
              { session, projection: { _id: 1 } },
            )
            .toArray();
          return documents.map((document) => document._id.toString());
        },
        async deleteOwned(group: E2ESeedGroup, ids: string[], runId: string) {
          const result = await database
            .collection(collections[group])
            .deleteMany(
              {
                _id: { $in: ids.map((id) => new mongoose.Types.ObjectId(id)) },
                _e2eRunId: runId,
              },
              { session },
            );
          return result.deletedCount;
        },
      };

      const manifest = await cleanupE2ERecords(
        rawManifest,
        JWT_SECRET,
        expectedRunId,
        store,
      );
      const deleted = await manifestCollection.deleteOne(
        {
          _id: E2E_SEED_MANIFEST_ID,
          runId: manifest.runId,
          signature: manifest.signature,
        },
        { session },
      );
      if (deleted.deletedCount !== 1) {
        throw new Error("Tracked E2E manifest changed during cleanup");
      }
      cleaned = true;
    });
  } finally {
    await session.endSession();
  }

  if (cleaned) {
    console.log("Only verified records from the selected E2E run were removed.");
  } else {
    console.log("No tracked E2E seed was found; no records were changed.");
  }
}

void cleanupE2E()
  .catch((error: unknown) => {
    const errorType = error instanceof Error ? error.name : "UnknownError";
    console.error(
      `E2E cleanup failed (${errorType}). Verify the isolated E2E configuration.`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
