
import { model, Schema, Types } from "mongoose";
import type { UserRole } from "./user.model";

export const INVITATION_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "REVOKED",
  "EXPIRED",
] as const;

export type InvitationStatus =
  (typeof INVITATION_STATUSES)[number];

export const INVITABLE_ROLES = [
  "SUBCONTRACTOR",
  "SUPERVISOR",
  "WORKER",
] as const;

export type InvitableRole = Extract<
  UserRole,
  (typeof INVITABLE_ROLES)[number]
>;

export interface OrganizationInvitationFields {
  organizationId: Types.ObjectId;
  fullName: string;
  email: string;
  role: InvitableRole;
  invitedBy: Types.ObjectId;
  subcontractorId?: Types.ObjectId | null;
  tokenHash: string;
  status: InvitationStatus;
  expiresAt: Date;
  acceptedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const organizationInvitationSchema =
  new Schema<OrganizationInvitationFields>(
    {
      organizationId: {
        type: Schema.Types.ObjectId,
        ref: "Organization",
        required: true,
        index: true,
      },
      fullName: {
        type: String,
        required: true,
        trim: true,
      },
      email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
      },
      role: {
        type: String,
        enum: INVITABLE_ROLES,
        required: true,
      },
      invitedBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      subcontractorId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
      tokenHash: {
        type: String,
        required: true,
        select: false,
        unique: true,
      },
      status: {
        type: String,
        enum: INVITATION_STATUSES,
        default: "PENDING",
        required: true,
      },
      expiresAt: {
        type: Date,
        required: true,
        index: true,
      },
      acceptedAt: {
        type: Date,
        default: null,
      },
    },
    { timestamps: true },
  );

organizationInvitationSchema.index({
  organizationId: 1,
  email: 1,
  status: 1,
});

export const OrganizationInvitation =
  model<OrganizationInvitationFields>(
    "OrganizationInvitation",
    organizationInvitationSchema,
  );
