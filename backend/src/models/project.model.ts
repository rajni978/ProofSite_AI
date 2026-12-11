import { model, Schema, Types } from "mongoose";

export const PROJECT_STATUSES = [
  "PLANNING",
  "ACTIVE",
  "ON_HOLD",
  "COMPLETED",
  "ARCHIVED",
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface ProjectFields {
  organizationId: Types.ObjectId;
  name: string;
  siteAddress: string;
  location: string;
  latitude?: number;
  longitude?: number;
  geofenceRadius: number;
  startDate: Date;
  endDate: Date;
  status: ProjectStatus;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<ProjectFields>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    siteAddress: { type: String, required: true, trim: true, maxlength: 240 },
    location: { type: String, required: true, trim: true, maxlength: 160 },
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    geofenceRadius: {
      type: Number,
      min: 20,
      max: 1000,
      default: 100,
      required: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: "PLANNING",
      required: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

export const Project = model<ProjectFields>("Project", projectSchema);