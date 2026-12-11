import { model, Schema, Types } from "mongoose";
import type {
  AIEvidence,
  AIFindingInput,
  AIFindingReviewStatus,
  AIFindingKind,
  AIRiskLevel,
  AIVerificationType,
  AIAnalysisStatus,
} from "../types/ai-verification";
import {
  AI_FINDING_KINDS,
  AI_FINDING_REVIEW_STATUSES,
  AI_RISK_LEVELS,
  AI_VERIFICATION_TYPES,
  AI_ANALYSIS_STATUSES,
} from "../types/ai-verification";

export interface AIFindingFields extends AIFindingInput {
  _id?: Types.ObjectId;
  reviewStatus: AIFindingReviewStatus;
  reviewNote?: string;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
}

export interface AIReviewActionFields {
  findingId: Types.ObjectId;
  action: Exclude<AIFindingReviewStatus, "NEEDS_REVIEW">;
  note?: string;
  reviewedBy: Types.ObjectId;
  createdAt: Date;
}

export interface AIAdminNoteFields {
  note: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
}

export interface AIVerificationFields {
  organizationId: Types.ObjectId;
  submissionId: Types.ObjectId;
  projectId: Types.ObjectId;
  submittedBy: Types.ObjectId;
  type: AIVerificationType;
  status: AIAnalysisStatus;
  summary?: string;
  confidence?: number;
  riskLevel?: AIRiskLevel;
  findings: AIFindingFields[];
  warnings: string[];
  providerModel?: string;
  failureMessage?: string;
  reviewActions: AIReviewActionFields[];
  adminNotes: AIAdminNoteFields[];
  createdAt: Date;
  updatedAt: Date;
}

const evidenceSchema = new Schema<AIEvidence>(
  {
    imageIndex: { type: Number, required: true, min: 0 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { _id: false },
);

const findingSchema = new Schema<AIFindingFields>(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    kind: { type: String, enum: AI_FINDING_KINDS, required: true },
    riskLevel: { type: String, enum: AI_RISK_LEVELS, required: true },
    confidence: { type: Number, required: true, min: 0, max: 1 },
    evidence: { type: [evidenceSchema], required: true, default: [] },
    reviewStatus: {
      type: String,
      enum: AI_FINDING_REVIEW_STATUSES,
      required: true,
      default: "NEEDS_REVIEW",
    },
    reviewNote: { type: String, trim: true, maxlength: 1000 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: false },
);

const reviewActionSchema = new Schema<AIReviewActionFields>(
  {
    findingId: { type: Schema.Types.ObjectId, required: true },
    action: {
      type: String,
      enum: ["CONFIRMED", "INCORRECT", "MANUAL_INSPECTION"],
      required: true,
    },
    note: { type: String, trim: true, maxlength: 1000 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const adminNoteSchema = new Schema<AIAdminNoteFields>(
  {
    note: { type: String, required: true, trim: true, maxlength: 2000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const aiVerificationSchema = new Schema<AIVerificationFields>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    submissionId: {
      type: Schema.Types.ObjectId,
      ref: "Submission",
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
    type: {
      type: String,
      enum: AI_VERIFICATION_TYPES,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: AI_ANALYSIS_STATUSES,
      required: true,
      index: true,
    },
    summary: { type: String, trim: true, maxlength: 2000 },
    confidence: { type: Number, min: 0, max: 1 },
    riskLevel: { type: String, enum: AI_RISK_LEVELS },
    findings: { type: [findingSchema], default: [] },
    warnings: { type: [String], default: [] },
    providerModel: { type: String, trim: true },
    failureMessage: { type: String, trim: true, maxlength: 500 },
    reviewActions: { type: [reviewActionSchema], default: [] },
    adminNotes: { type: [adminNoteSchema], default: [] },
  },
  { timestamps: true },
);

aiVerificationSchema.index({
  organizationId: 1,
  submissionId: 1,
  type: 1,
  createdAt: -1,
});
aiVerificationSchema.index({
  organizationId: 1,
  type: 1,
  status: 1,
  createdAt: -1,
});

export const AIVerification = model<AIVerificationFields>(
  "AIVerification",
  aiVerificationSchema,
);
