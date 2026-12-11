import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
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
  createE2ESeedManifest,
  E2E_SEED_GROUPS,
  E2E_SEED_MANIFEST_ID,
  E2E_SEED_OWNER,
  type E2ESeedManifest,
  type E2ESeedGroup,
  type E2ESeedRecordIds,
} from "../utils/e2e-seed-manifest";

function getAdminCredentials(): { email: string; password: string } {
  const email = process.env.E2E_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.E2E_ADMIN_PASSWORD;

  if (!email || !email.endsWith("@proofsite.test")) {
    throw new Error("E2E_ADMIN_EMAIL must use the reserved @proofsite.test domain");
  }
  if (
    !password ||
    password.length < 12 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new Error(
      "E2E_ADMIN_PASSWORD must be at least 12 characters and no more than 72 bytes",
    );
  }

  return { email, password };
}

async function seedE2E(): Promise<void> {
  if (process.env.E2E_TEST_MODE !== "true") {
    throw new Error("E2E seed requires E2E_TEST_MODE=true");
  }

  const { MONGODB_URI, JWT_SECRET } = getServerEnvironment();
  const { email, password } = getAdminCredentials();
  await connectToE2EDatabase(MONGODB_URI);

  const database = mongoose.connection.db;
  if (!database) throw new Error("MongoDB connection is not ready");
  const manifestCollection =
    database.collection<E2ESeedManifest>("e2e_seed_manifests");

  if (await manifestCollection.findOne({ _id: E2E_SEED_MANIFEST_ID })) {
    throw new Error("Tracked E2E seed already exists; use the scoped cleanup command first");
  }
  if (await User.exists({ email })) {
    throw new Error("Configured E2E Admin email already exists; refusing to alter it");
  }

  await Promise.all([
    AIVerification.init(),
    Attendance.init(),
    Milestone.init(),
    Organization.init(),
    OrganizationInvitation.init(),
    Payment.init(),
    Project.init(),
    ProjectAssignment.init(),
    Submission.init(),
    User.init(),
    WorkerProjectAssignment.init(),
  ]);

  const session = await mongoose.startSession();
  const runId = randomUUID();
  try {
    await session.withTransaction(async () => {
      if (
        await manifestCollection.findOne(
          { _id: E2E_SEED_MANIFEST_ID },
          { session },
        )
      ) {
        throw new Error("Tracked E2E seed already exists");
      }

      const admin = await new User({
        fullName: "ProofSite E2E Admin",
        email,
        password,
        role: "ADMIN",
        status: "ACTIVE",
        onboardingStatus: "COMPLETED",
      }).save({ session });

      const organization = await new Organization({
        ownerUserId: admin._id,
        company: {
          companyName: "ProofSite E2E Organization",
          businessEmail: email,
          phone: "+1 555 0100",
          address: {
            street: "100 Test Avenue",
            city: "Testville",
            region: "Test State",
            postalCode: "00000",
            country: "United States",
          },
        },
        contact: {
          name: "ProofSite E2E Admin",
          designation: "Administrator",
        },
        currentStep: "review",
        onboardingStatus: "COMPLETED",
      }).save({ session });

      admin.organizationId = organization._id;
      await admin.save({ session });

      const now = new Date();
      const project = await new Project({
        organizationId: organization._id,
        name: "E2E Sample Construction Project",
        siteAddress: "200 Test Avenue",
        location: "Testville",
        latitude: 47.6062,
        longitude: -122.3321,
        geofenceRadius: 100,
        startDate: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000),
        endDate: new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000),
        status: "ACTIVE",
        createdBy: admin._id,
      }).save({ session });

      organization.initialProjectId = project._id;
      await organization.save({ session });

      const subcontractor = await new User({
        fullName: "E2E Sample Subcontractor",
        email: "subcontractor@proofsite.test",
        password: randomBytes(32).toString("base64url"),
        role: "SUBCONTRACTOR",
        status: "ACTIVE",
        organizationId: organization._id,
        onboardingStatus: "NOT_REQUIRED",
      }).save({ session });

      const worker = await new User({
        fullName: "E2E Sample Worker",
        email: "worker@proofsite.test",
        password: randomBytes(32).toString("base64url"),
        role: "WORKER",
        status: "ACTIVE",
        organizationId: organization._id,
        subcontractorId: subcontractor._id,
        onboardingStatus: "NOT_REQUIRED",
      }).save({ session });

      const projectAssignment = await new ProjectAssignment({
        organizationId: organization._id,
        projectId: project._id,
        subcontractorId: subcontractor._id,
        assignedBy: admin._id,
        status: "ACTIVE",
      }).save({ session });

      const workerAssignment = await new WorkerProjectAssignment({
        organizationId: organization._id,
        projectId: project._id,
        workerId: worker._id,
        subcontractorId: subcontractor._id,
        assignedBy: admin._id,
        status: "ACTIVE",
      }).save({ session });

      const attendance = await new Attendance({
        organizationId: organization._id,
        projectId: project._id,
        workerId: worker._id,
        subcontractorId: subcontractor._id,
        workDate: now.toISOString().slice(0, 10),
        checkInAt: new Date(now.getTime() - 8 * 60 * 60 * 1000),
        checkInLocation: {
          latitude: 47.6062,
          longitude: -122.3321,
          accuracy: 10,
          distanceFromSite: 5,
        },
        checkOutAt: now,
        checkOutLocation: {
          latitude: 47.6062,
          longitude: -122.3321,
          accuracy: 10,
          distanceFromSite: 5,
        },
        geofenceRadius: 100,
        status: "CHECKED_OUT",
      }).save({ session });

      const submission = await new Submission({
        organizationId: organization._id,
        projectId: project._id,
        submittedBy: worker._id,
        description: "Synthetic proof of completed foundation preparation work.",
        workDate: now,
        images: [
          {
            url: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
            publicId: "e2e-test/proof-image",
            format: "jpg",
            bytes: 0,
          },
        ],
        status: "PENDING",
      }).save({ session });

      const verification = await new AIVerification({
        organizationId: organization._id,
        submissionId: submission._id,
        projectId: project._id,
        submittedBy: worker._id,
        type: "PROOF_OF_WORK",
        status: "COMPLETED",
        summary: "Synthetic verification result for the E2E fixture.",
        confidence: 0.92,
        riskLevel: "LOW",
        findings: [
          {
            title: "Work area visible",
            description: "The fixture contains a synthetic, non-public image reference.",
            kind: "VISIBLE_OBSERVATION",
            riskLevel: "LOW",
            confidence: 0.92,
            evidence: [{ imageIndex: 0, description: "Synthetic E2E evidence." }],
            reviewStatus: "NEEDS_REVIEW",
          },
        ],
        warnings: [],
        reviewActions: [],
        adminNotes: [],
      }).save({ session });

      const milestone = await new Milestone({
        organizationId: organization._id,
        projectId: project._id,
        title: "E2E Foundation Inspection",
        description: "Synthetic milestone for dashboard verification.",
        dueDate: new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000),
        progress: 50,
        status: "IN_PROGRESS",
        createdBy: admin._id,
      }).save({ session });

      const payment = await new Payment({
        organizationId: organization._id,
        projectId: project._id,
        subcontractorId: subcontractor._id,
        description: "Synthetic E2E milestone payment",
        amount: 125000,
        currency: "INR",
        status: "PENDING",
        dueDate: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000),
        createdBy: admin._id,
      }).save({ session });

      const invitation = await new OrganizationInvitation({
        organizationId: organization._id,
        fullName: "E2E Invited Worker",
        email: "invited-worker@proofsite.test",
        role: "WORKER",
        invitedBy: admin._id,
        subcontractorId: subcontractor._id,
        tokenHash: randomBytes(32).toString("hex"),
        status: "PENDING",
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
      }).save({ session });

      const recordIds: E2ESeedRecordIds = {
        users: [admin.id, subcontractor.id, worker.id],
        organizations: [organization.id],
        projects: [project.id],
        projectAssignments: [projectAssignment.id],
        workerProjectAssignments: [workerAssignment.id],
        attendances: [attendance.id],
        submissions: [submission.id],
        aiVerifications: [verification.id],
        milestones: [milestone.id],
        payments: [payment.id],
        invitations: [invitation.id],
      };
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

      for (const group of E2E_SEED_GROUPS) {
        const collection = database.collection(collections[group]);
        for (const id of recordIds[group]) {
          const marked = await collection.updateOne(
            { _id: new mongoose.Types.ObjectId(id) },
            { $set: { _e2eRunId: runId } },
            { session },
          );
          if (marked.matchedCount !== 1) {
            throw new Error("Unable to mark a created record as E2E-owned");
          }
        }
      }

      const manifest = createE2ESeedManifest(
        {
          _id: E2E_SEED_MANIFEST_ID,
          createdBy: E2E_SEED_OWNER,
          createdAt: now,
          runId,
          version: 1,
          recordIds,
        },
        JWT_SECRET,
      );
      await manifestCollection.insertOne(manifest, { session });
    });
  } finally {
    await session.endSession();
  }

  console.log(`E2E seed created. Run ID: ${runId}`);
}

void seedE2E()
  .catch((error: unknown) => {
    const errorType = error instanceof Error ? error.name : "UnknownError";
    console.error(
      `E2E seed failed (${errorType}). Verify the isolated E2E configuration.`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
