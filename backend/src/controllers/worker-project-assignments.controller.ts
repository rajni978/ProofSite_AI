
import type { RequestHandler } from "express";
import { Types } from "mongoose";

import { User } from "../models/user.model";
import { Project } from "../models/project.model";
import { ProjectAssignment } from "../models/project-assignment.model";
import { WorkerProjectAssignment } from "../models/worker-project-assignment.model";
import { ApiError } from "../utils/api-error";

async function getSubcontractor(
  request: Parameters<RequestHandler>[0],
) {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const user = await User.findById(request.authUser.userId);

  if (!user || user.status !== "ACTIVE" || user.role !== "SUBCONTRACTOR") {
    throw new ApiError(
      403,
      "Only active subcontractors can manage worker assignments",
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
  };
}

export const assignWorkerToProject: RequestHandler = async (
  request,
  response,
) => {
  const { userId, organizationId } = await getSubcontractor(request);
  const { projectId } = request.params as { projectId: string };
  const { workerId } = request.body as { workerId?: string };

  if (!Types.ObjectId.isValid(projectId)) {
    throw new ApiError(400, "Invalid project ID");
  }

  if (typeof workerId !== "string" || !Types.ObjectId.isValid(workerId)) {
    throw new ApiError(400, "A valid worker ID is required");
  }

  const worker = await User.findOne({
    _id: workerId,
    organizationId,
    subcontractorId: userId,
    role: "WORKER",
    status: "ACTIVE",
  });

  if (!worker) {
    throw new ApiError(404, "Active worker not found in your team");
  }

  const subcontractorAssignment = await ProjectAssignment.findOne({
    projectId,
    subcontractorId: userId,
    organizationId,
    status: "ACTIVE",
  });

  if (!subcontractorAssignment) {
    throw new ApiError(403, "You are not actively assigned to this project");
  }

  const project = await Project.findOne({
    _id: projectId,
    organizationId,
    status: "ACTIVE",
  });

  if (!project) {
    throw new ApiError(404, "Active project not found");
  }

  try {
    const assignment = await WorkerProjectAssignment.create({
      organizationId,
      projectId,
      workerId,
      subcontractorId: userId,
      assignedBy: userId,
      status: "ACTIVE",
    });

    response.status(201).json({
      message: "Worker assigned to project successfully",
      assignment: {
        id: assignment.id,
        projectId: assignment.projectId.toString(),
        workerId: assignment.workerId.toString(),
        status: assignment.status,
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
        "Worker is already actively assigned to this project",
      );
    }

    throw error;
  }
};

export const listWorkerProjectAssignments: RequestHandler = async (
  request,
  response,
) => {
  const { userId, organizationId } = await getSubcontractor(request);
  const { projectId } = request.params as { projectId: string };

  if (!Types.ObjectId.isValid(projectId)) {
    throw new ApiError(400, "Invalid project ID");
  }

  const projectAssignment = await ProjectAssignment.findOne({
    projectId,
    subcontractorId: userId,
    organizationId,
    status: "ACTIVE",
  });

  if (!projectAssignment) {
    throw new ApiError(403, "You are not actively assigned to this project");
  }

  const assignments = await WorkerProjectAssignment.find({
    projectId,
    subcontractorId: userId,
    organizationId,
  }).sort({ assignedAt: -1 });

  response.status(200).json({
    assignments: assignments.map((assignment) => ({
      id: assignment.id,
      projectId: assignment.projectId.toString(),
      workerId: assignment.workerId.toString(),
      subcontractorId: assignment.subcontractorId.toString(),
      status: assignment.status,
      assignedAt: assignment.assignedAt.toISOString(),
      removedAt: assignment.removedAt?.toISOString() ?? null,
    })),
  });
};

export const removeWorkerProjectAssignment: RequestHandler = async (
  request,
  response,
) => {
  const { userId, organizationId } = await getSubcontractor(request);
  const { projectId, assignmentId } = request.params as {
    projectId: string;
    assignmentId: string;
  };

  if (
    !Types.ObjectId.isValid(projectId) ||
    !Types.ObjectId.isValid(assignmentId)
  ) {
    throw new ApiError(400, "Invalid project or assignment ID");
  }

  const assignment = await WorkerProjectAssignment.findOne({
    _id: assignmentId,
    projectId,
    subcontractorId: userId,
    organizationId,
    status: "ACTIVE",
  });

  if (!assignment) {
    throw new ApiError(404, "Active worker assignment not found");
  }

  assignment.status = "REMOVED";
  assignment.removedAt = new Date();
  await assignment.save();

  response.status(200).json({
    message: "Worker removed from project successfully",
    assignmentId: assignment.id,
    status: assignment.status,
  });
};

export const listMyWorkerAssignments: RequestHandler = async (
  request,
  response,
) => {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const worker = await User.findOne({
    _id: request.authUser.userId,
    role: "WORKER",
    status: "ACTIVE",
  });

  if (!worker || !worker.organizationId) {
    throw new ApiError(403, "Active worker account not found");
  }

  const assignments = await WorkerProjectAssignment.find({
    workerId: worker._id,
    organizationId: worker.organizationId,
    status: "ACTIVE",
  }).sort({ assignedAt: -1 });

  const projectIds = assignments.map((assignment) => assignment.projectId);

  const projects = await Project.find({
    _id: { $in: projectIds },
    organizationId: worker.organizationId,
    status: "ACTIVE",
  });

  response.status(200).json({
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      siteAddress: project.siteAddress,
      location: project.location,
      latitude: project.latitude ?? null,
      longitude: project.longitude ?? null,
      geofenceRadius: project.geofenceRadius,
      startDate: project.startDate.toISOString(),
      endDate: project.endDate.toISOString(),
      status: project.status,
    })),
  });
};
