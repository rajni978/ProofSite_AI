
import { model, Schema, Types } from "mongoose";

export const PROJECT_ASSIGNMENT_STATUSES = [
  "ACTIVE",
  "COMPLETED",
  "REMOVED",
] as const;

export type ProjectAssignmentStatus =
  (typeof PROJECT_ASSIGNMENT_STATUSES)[number];

export interface ProjectAssignmentFields {
  organizationId: Types.ObjectId;
  projectId: Types.ObjectId;
  subcontractorId: Types.ObjectId;
  assignedBy: Types.ObjectId;
  status: ProjectAssignmentStatus;
  assignedAt: Date;
  removedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const projectAssignmentSchema =
  new Schema<ProjectAssignmentFields>(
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
        enum: PROJECT_ASSIGNMENT_STATUSES,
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

projectAssignmentSchema.index(
  { projectId: 1, subcontractorId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "ACTIVE" },
  },
);

projectAssignmentSchema.index({
  subcontractorId: 1,
  status: 1,
});

export const ProjectAssignment = model<ProjectAssignmentFields>(
  "ProjectAssignment",
  projectAssignmentSchema,
);
