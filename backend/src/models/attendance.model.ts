import { model, Schema, Types } from "mongoose";

export const ATTENDANCE_STATUSES = [
  "CHECKED_IN",
  "CHECKED_OUT",
] as const;

export type AttendanceStatus =
  (typeof ATTENDANCE_STATUSES)[number];

export interface AttendanceLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
  distanceFromSite: number;
}

export interface AttendanceFields {
  organizationId: Types.ObjectId;
  projectId: Types.ObjectId;
  workerId: Types.ObjectId;
  subcontractorId: Types.ObjectId;

  workDate: string;

  checkInAt: Date;
  checkInLocation: AttendanceLocation;

  checkOutAt?: Date | null;
  checkOutLocation?: AttendanceLocation | null;

  geofenceRadius: number;
  status: AttendanceStatus;

  createdAt: Date;
  updatedAt: Date;
}

const attendanceLocationSchema = new Schema<AttendanceLocation>(
  {
    latitude: {
      type: Number,
      required: true,
      min: -90,
      max: 90,
    },
    longitude: {
      type: Number,
      required: true,
      min: -180,
      max: 180,
    },
    accuracy: {
      type: Number,
      required: true,
      min: 0,
    },
    distanceFromSite: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const attendanceSchema = new Schema<AttendanceFields>(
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
    workDate: {
      type: String,
      required: true,
    },
    checkInAt: {
      type: Date,
      required: true,
    },
    checkInLocation: {
      type: attendanceLocationSchema,
      required: true,
    },
    checkOutAt: {
      type: Date,
      default: null,
    },
    checkOutLocation: {
      type: attendanceLocationSchema,
      default: null,
    },
    geofenceRadius: {
      type: Number,
      required: true,
      min: 20,
      max: 1000,
    },
    status: {
      type: String,
      enum: ATTENDANCE_STATUSES,
      default: "CHECKED_IN",
      required: true,
    },
  },
  { timestamps: true },
);

attendanceSchema.index(
  { workerId: 1, projectId: 1, workDate: 1 },
  { unique: true },
);

attendanceSchema.index({
  organizationId: 1,
  workDate: 1,
});

attendanceSchema.index({
  subcontractorId: 1,
  workDate: 1,
});

export const Attendance = model<AttendanceFields>(
  "Attendance",
  attendanceSchema,
);
