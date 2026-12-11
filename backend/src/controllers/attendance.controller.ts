
import type { RequestHandler } from "express";
import { Types } from "mongoose";

import { Attendance } from "../models/attendance.model";
import { Project } from "../models/project.model";
import { ProjectAssignment } from "../models/project-assignment.model";
import { User } from "../models/user.model";
import { WorkerProjectAssignment } from "../models/worker-project-assignment.model";
import { ApiError } from "../utils/api-error";
import {
  calculateDistance,
  isWithinGeofence,
} from "../utils/geofence";
import { getAttendanceWorkDate } from "../utils/attendance-date";

interface GPSInput {
  latitude?: number;
  longitude?: number;
  accuracy?: number;
}

const MAX_GPS_ACCURACY_METERS = 50;

async function getActiveWorker(
  request: Parameters<RequestHandler>[0],
) {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const worker = await User.findById(request.authUser.userId);

  if (!worker || worker.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (worker.role !== "WORKER") {
    throw new ApiError(403, "Only workers can mark attendance");
  }

  if (!worker.organizationId || !worker.subcontractorId) {
    throw new ApiError(
      403,
      "Your worker account is not linked to an organization and subcontractor",
    );
  }

  return {
    workerId: worker._id,
    organizationId: worker.organizationId,
    subcontractorId: worker.subcontractorId,
  };
}

function validateGPS(input: GPSInput) {
  const { latitude, longitude, accuracy } = input;

  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    typeof accuracy !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(accuracy)
  ) {
    throw new ApiError(
      400,
      "Valid GPS coordinates and accuracy are required",
    );
  }

  if (latitude < -90 || latitude > 90) {
    throw new ApiError(400, "Invalid GPS latitude");
  }

  if (longitude < -180 || longitude > 180) {
    throw new ApiError(400, "Invalid GPS longitude");
  }

  if (accuracy <= 0 || accuracy > MAX_GPS_ACCURACY_METERS) {
    throw new ApiError(
      400,
      `GPS accuracy must be ${MAX_GPS_ACCURACY_METERS} metres or better`,
    );
  }

  return { latitude, longitude, accuracy };
}

// WORKER CHECK-IN
export const checkIn: RequestHandler = async (request, response) => {
  const worker = await getActiveWorker(request);

  const { projectId, ...gpsInput } = request.body as {
    projectId?: string;
    latitude?: number;
    longitude?: number;
    accuracy?: number;
  };

  if (
    typeof projectId !== "string" ||
    !Types.ObjectId.isValid(projectId)
  ) {
    throw new ApiError(400, "A valid project ID is required");
  }

  const gps = validateGPS(gpsInput);

  const project = await Project.findOne({
    _id: projectId,
    organizationId: worker.organizationId,
    status: "ACTIVE",
  });

  if (!project) {
    throw new ApiError(404, "Active project not found");
  }

  if (
    typeof project.latitude !== "number" ||
    typeof project.longitude !== "number"
  ) {
    throw new ApiError(
      400,
      "GPS attendance is not configured for this project",
    );
  }

  const workerAssignment = await WorkerProjectAssignment.findOne({
    projectId: project._id,
    workerId: worker.workerId,
    subcontractorId: worker.subcontractorId,
    organizationId: worker.organizationId,
    status: "ACTIVE",
  });

  if (!workerAssignment) {
    throw new ApiError(
      403,
      "You are not actively assigned to this project",
    );
  }

  const subcontractorAssignment = await ProjectAssignment.findOne({
    projectId: project._id,
    subcontractorId: worker.subcontractorId,
    organizationId: worker.organizationId,
    status: "ACTIVE",
  });

  if (!subcontractorAssignment) {
    throw new ApiError(
      403,
      "Your subcontractor is not actively assigned to this project",
    );
  }

  const distance = calculateDistance(
    {
      latitude: gps.latitude,
      longitude: gps.longitude,
    },
    {
      latitude: project.latitude,
      longitude: project.longitude,
    },
  );

  if (!isWithinGeofence(distance, project.geofenceRadius)) {
    throw new ApiError(
      403,
      `You are outside the project geofence. Distance: ${distance} metres`,
    );
  }

  const workDate = getAttendanceWorkDate();

  const existingAttendance = await Attendance.findOne({
    workerId: worker.workerId,
    projectId: project._id,
    workDate,
  });

  if (existingAttendance) {
    throw new ApiError(
      409,
      "Attendance has already been marked for this project today",
    );
  }

  try {
    const attendance = await Attendance.create({
      organizationId: worker.organizationId,
      projectId: project._id,
      workerId: worker.workerId,
      subcontractorId: worker.subcontractorId,
      workDate,
      checkInAt: new Date(),
      checkInLocation: {
        ...gps,
        distanceFromSite: distance,
      },
      geofenceRadius: project.geofenceRadius,
      status: "CHECKED_IN",
    });

    response.status(201).json({
      message: "Attendance check-in successful",
      attendance: {
        id: attendance.id,
        projectId: attendance.projectId.toString(),
        workDate: attendance.workDate,
        checkInAt: attendance.checkInAt.toISOString(),
        checkInLocation: attendance.checkInLocation,
        geofenceRadius: attendance.geofenceRadius,
        status: attendance.status,
      },
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new ApiError(
        409,
        "Attendance has already been marked for this project today",
      );
    }

    throw error;
  }
};

// WORKER CHECK-OUT
export const checkOut: RequestHandler = async (request, response) => {
  const worker = await getActiveWorker(request);

  const { projectId, ...gpsInput } = request.body as {
    projectId?: string;
    latitude?: number;
    longitude?: number;
    accuracy?: number;
  };

  if (
    typeof projectId !== "string" ||
    !Types.ObjectId.isValid(projectId)
  ) {
    throw new ApiError(400, "A valid project ID is required");
  }

  const gps = validateGPS(gpsInput);
  const workDate = getAttendanceWorkDate();

  const existingAttendance = await Attendance.findOne({
    projectId,
    workerId: worker.workerId,
    organizationId: worker.organizationId,
    subcontractorId: worker.subcontractorId,
    workDate,
    status: "CHECKED_IN",
    checkOutAt: null,
  });

  if (!existingAttendance) {
    throw new ApiError(
      404,
      "No active check-in found for this project today",
    );
  }

  // Do not check project assignment again during check-out.
  const project = await Project.findOne({
    _id: existingAttendance.projectId,
    organizationId: worker.organizationId,
  });

  if (
    !project ||
    typeof project.latitude !== "number" ||
    typeof project.longitude !== "number"
  ) {
    throw new ApiError(
      400,
      "Project GPS location is unavailable",
    );
  }

  const distance = calculateDistance(
    {
      latitude: gps.latitude,
      longitude: gps.longitude,
    },
    {
      latitude: project.latitude,
      longitude: project.longitude,
    },
  );

  if (!isWithinGeofence(distance, existingAttendance.geofenceRadius)) {
    throw new ApiError(
      403,
      `You are outside the project geofence. Distance: ${distance} metres`,
    );
  }

  const checkOutAt = new Date();

  // Atomic update prevents two simultaneous check-out requests.
  const attendance = await Attendance.findOneAndUpdate(
    {
      _id: existingAttendance._id,
      workerId: worker.workerId,
      organizationId: worker.organizationId,
      status: "CHECKED_IN",
      checkOutAt: null,
    },
    {
      $set: {
        checkOutAt,
        checkOutLocation: {
          ...gps,
          distanceFromSite: distance,
        },
        status: "CHECKED_OUT",
      },
    },
    {
      new: true,
      runValidators: true,
    },
  );

  if (!attendance) {
    throw new ApiError(
      409,
      "Attendance has already been checked out",
    );
  }

  response.status(200).json({
    message: "Attendance check-out successful",
    attendance: {
      id: attendance.id,
      projectId: attendance.projectId.toString(),
      workDate: attendance.workDate,
      checkInAt: attendance.checkInAt.toISOString(),
      checkOutAt: attendance.checkOutAt?.toISOString(),
      checkOutLocation: attendance.checkOutLocation,
      status: attendance.status,
    },
  });
};


export const getMyAttendance: RequestHandler = async (
  request,
  response,
) => {
  const worker = await getActiveWorker(request);

  const attendanceRecords = await Attendance.find({
    workerId: worker.workerId,
    organizationId: worker.organizationId,
    subcontractorId: worker.subcontractorId,
  })
    .populate("projectId", "name siteAddress")
    .sort({ workDate: -1, checkInAt: -1 })
    .limit(100);

  response.status(200).json({
    attendance: attendanceRecords.map((record) => ({
      id: record.id,
      project: record.projectId,
      workDate: record.workDate,
      checkInAt: record.checkInAt.toISOString(),
      checkInLocation: record.checkInLocation,
      checkOutAt: record.checkOutAt?.toISOString() ?? null,
      checkOutLocation: record.checkOutLocation ?? null,
      geofenceRadius: record.geofenceRadius,
      status: record.status,
    })),
  });
};


async function getAttendanceManager(
  request: Parameters<RequestHandler>[0],
) {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const user = await User.findById(request.authUser.userId);

  if (!user || user.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (user.role !== "ADMIN" && user.role !== "SUBCONTRACTOR") {
    throw new ApiError(
      403,
      "Only admins and subcontractors can view attendance records",
    );
  }

  if (!user.organizationId) {
    throw new ApiError(
      403,
      "Your account is not associated with an organization",
    );
  }

  return {
    userId: user._id,
    organizationId: user.organizationId,
    role: user.role,
  };
}
export const getAttendanceRecords: RequestHandler = async (
  request,
  response,
) => {
  const manager = await getAttendanceManager(request);

  const filter: {
    organizationId: Types.ObjectId;
    subcontractorId?: Types.ObjectId;
    projectId?: string;
    workDate?: string;
  } = {
    organizationId: manager.organizationId,
  };

  if (manager.role === "SUBCONTRACTOR") {
    filter.subcontractorId = manager.userId;
  }

  const { projectId, workDate } = request.query;

  if (projectId !== undefined) {
    if (
      typeof projectId !== "string" ||
      !Types.ObjectId.isValid(projectId)
    ) {
      throw new ApiError(400, "Invalid project ID");
    }

    filter.projectId = projectId;
  }

  if (workDate !== undefined) {
    if (
      typeof workDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(workDate)
    ) {
      throw new ApiError(400, "Work date must use YYYY-MM-DD format");
    }

    filter.workDate = workDate;
  }

  const attendanceRecords = await Attendance.find(filter)
    .populate("projectId", "name siteAddress")
    .populate("workerId", "fullName email")
    .sort({ workDate: -1, checkInAt: -1 })
    .limit(100);

 response.status(200).json({
  attendance: attendanceRecords.map((record) => ({
    id: record._id.toString(),
    project: record.projectId,
    worker: record.workerId,
    workDate: record.workDate,
    checkInAt: record.checkInAt.toISOString(),
    checkInLocation: record.checkInLocation,
    checkOutAt: record.checkOutAt?.toISOString() ?? null,
    checkOutLocation: record.checkOutLocation ?? null,
    geofenceRadius: record.geofenceRadius,
    status: record.status,
  })),
});
};
