
import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { ProjectAssignment } from "../models/project-assignment.model";
import { Project } from "../models/project.model";
import { User } from "../models/user.model";
import { ApiError } from "../utils/api-error";

async function getAdminOrganization(request: Parameters<RequestHandler>[0]) {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const admin = await User.findById(request.authUser.userId);

  if (!admin || admin.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (admin.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can manage project assignments");
  }

  if (!admin.organizationId) {
    throw new ApiError(403, "Your account is not associated with an organization");
  }

  return {
    userId: admin.id,
    organizationId: admin.organizationId,
  };
}

export const assignSubcontractor: RequestHandler = async (
  request,
  response,
) => {
  const { userId, organizationId } =
    await getAdminOrganization(request);

  const { projectId } = request.params as { projectId: string };
  const { subcontractorId } = request.body as {
    subcontractorId?: string;
  };

  if (!Types.ObjectId.isValid(projectId)) {
    throw new ApiError(400, "Invalid project ID");
  }

  if (
    typeof subcontractorId !== "string" ||
    !Types.ObjectId.isValid(subcontractorId)
  ) {
    throw new ApiError(400, "A valid subcontractor ID is required");
  }

  const project = await Project.findOne({
    _id: projectId,
    organizationId,
  });

  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  const subcontractor = await User.findOne({
    _id: subcontractorId,
    organizationId,
    role: "SUBCONTRACTOR",
    status: "ACTIVE",
  });

  if (!subcontractor) {
    throw new ApiError(
      404,
      "Active subcontractor not found in your organization",
    );
  }

  try {
    const assignment = await ProjectAssignment.create({
      organizationId,
      projectId: project.id,
      subcontractorId: subcontractor.id,
      assignedBy: userId,
      status: "ACTIVE",
    });

    response.status(201).json({
      message: "Subcontractor assigned successfully",
      assignment: {
        id: assignment.id,
        projectId: assignment.projectId.toString(),
        subcontractorId: assignment.subcontractorId.toString(),
        assignedBy: assignment.assignedBy.toString(),
        status: assignment.status,
        assignedAt: assignment.assignedAt.toISOString(),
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
        "This subcontractor is already actively assigned to this project",
      );
    }

    throw error;
  }
};

export const listProjectAssignments: RequestHandler = async (
  request,
  response,
) => {
  const { organizationId } = await getAdminOrganization(request);
  const { projectId } = request.params as { projectId: string };

  if (!Types.ObjectId.isValid(projectId)) {
    throw new ApiError(400, "Invalid project ID");
  }

  const project = await Project.findOne({
    _id: projectId,
    organizationId,
  });

  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  const assignments = await ProjectAssignment.find({
    projectId,
    organizationId,
  }).sort({ assignedAt: -1 });

  response.status(200).json({
    assignments: assignments.map((assignment) => ({
      id: assignment.id,
      projectId: assignment.projectId.toString(),
      subcontractorId: assignment.subcontractorId.toString(),
      assignedBy: assignment.assignedBy.toString(),
      status: assignment.status,
      assignedAt: assignment.assignedAt.toISOString(),
      removedAt: assignment.removedAt?.toISOString() ?? null,
    })),
  });
};

export const removeProjectAssignment: RequestHandler = async (
  request,
  response,
) => {
  const { organizationId } = await getAdminOrganization(request);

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

  const assignment = await ProjectAssignment.findOne({
    _id: assignmentId,
    projectId,
    organizationId,
    status: "ACTIVE",
  });

  if (!assignment) {
    throw new ApiError(404, "Active project assignment not found");
  }

  assignment.status = "REMOVED";
  assignment.removedAt = new Date();

  await assignment.save();

  response.status(200).json({
    message: "Subcontractor assignment removed successfully",
    assignmentId: assignment.id,
    status: assignment.status,
  });
};


export const listOrganizationSubcontractors: RequestHandler = async (
  request,
  response,
) => {
  const { organizationId } = await getAdminOrganization(request);

  const subcontractors = await User.find({
    organizationId,
    role: "SUBCONTRACTOR",
    status: "ACTIVE",
  })
    .select("_id fullName email")
    .sort({ fullName: 1 });

  response.status(200).json({
    subcontractors: subcontractors.map((user) => ({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
    })),
  });
};