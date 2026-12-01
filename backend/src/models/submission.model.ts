
import { model, Schema, Types } from "mongoose";

export const SUBMISSION_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
] as const;

export type SubmissionStatus =
  (typeof SUBMISSION_STATUSES)[number];

export interface SubmissionImage {
  url: string;
  publicId: string;
  format: string;
  bytes: number;
}

export interface SubmissionFields {
  organizationId: Types.ObjectId;
  projectId: Types.ObjectId;
  submittedBy: Types.ObjectId;

  description: string;
  workDate: Date;

  images: SubmissionImage[];

  status: SubmissionStatus;

  reviewedBy?: Types.ObjectId | null;
  reviewNote?: string;
  reviewedAt?: Date | null;

  createdAt: Date;
  updatedAt: Date;
}

const submissionImageSchema = new Schema<SubmissionImage>(
  {
    url: {
      type: String,
      required: true,
    },
    publicId: {
      type: String,
      required: true,
    },
    format: {
      type: String,
      required: true,
    },
    bytes: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const submissionSchema = new Schema<SubmissionFields>(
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
      index: true,
    },

    submittedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },

    workDate: {
      type: Date,
      default: Date.now,
      required: true,
    },

    images: {
      type: [submissionImageSchema],
      required: true,
      validate: {
        validator: (images: SubmissionImage[]) =>
          images.length >= 1 && images.length <= 5,
        message: "A submission must contain between 1 and 5 images",
      },
    },

    status: {
      type: String,
      enum: SUBMISSION_STATUSES,
      default: "PENDING",
      required: true,
      index: true,
    },

    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewNote: {
      type: String,
      trim: true,
      maxlength: 1000,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Useful indexes for filtering submission history.
submissionSchema.index({
  organizationId: 1,
  projectId: 1,
  createdAt: -1,
});

submissionSchema.index({
  submittedBy: 1,
  createdAt: -1,
});

export const Submission = model<SubmissionFields>(
  "Submission",
  submissionSchema,
);
