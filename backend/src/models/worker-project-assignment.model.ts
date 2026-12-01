import { model, Schema, Types } from "mongoose";

export const WORKER_PROJECT_ASSIGNMENT_STATUSES = [
  "ACTIVE",
  "COMPLETED",
  "REMOVED",
] as const;

export type WorkerProjectAssignmentStatus =
  (typeof WORKER_PROJECT_ASSIGNMENT_STATUSES)[number];

export interface WorkerProjectAssignmentFields {
  organizationId: Types.ObjectId;
  projectId: Types.ObjectId;
  workerId: Types.ObjectId;
  subcontractorId: Types.ObjectId;
  assignedBy: Types.ObjectId;
  status: WorkerProjectAssignmentStatus;
  assignedAt: Date;
  removedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const workerProjectAssignmentSchema =
  new Schema<WorkerProjectAssignmentFields>(
    {
      organizationId: {
        type: Schema.Types.ObjectId,
        ref: "Organization",
        required: true,
        index: true,
      },
      projectId: {
        type: Schema.Types.ObjectId,
        ref: "Project",
        required: true,
      },
      workerId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      subcontractorId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      assignedBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      status: {
        type: String,
        enum: WORKER_PROJECT_ASSIGNMENT_STATUSES,
        default: "ACTIVE",
        required: true,
      },
      assignedAt: {
        type: Date,
        default: Date.now,
        required: true,
      },
      removedAt: {
        type: Date,
        default: null,
      },
    },
    { timestamps: true },
  );

workerProjectAssignmentSchema.index(
  { projectId: 1, workerId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "ACTIVE" },
  },
);

workerProjectAssignmentSchema.index({
  subcontractorId: 1,
  status: 1,
});

workerProjectAssignmentSchema.index({
  workerId: 1,
  status: 1,
});

export const WorkerProjectAssignment =
  model<WorkerProjectAssignmentFields>(
    "WorkerProjectAssignment",
    workerProjectAssignmentSchema,
  );
