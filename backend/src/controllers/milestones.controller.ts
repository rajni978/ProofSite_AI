import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { Milestone, MILESTONE_STATUSES } from "../models/milestone.model";
import { Project } from "../models/project.model";
import { User } from "../models/user.model";
import { ApiError } from "../utils/api-error";

async function getAdminOrganization(request: Parameters<RequestHandler>[0]) {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const user = await User.findById(request.authUser.userId);

  if (!user || user.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (user.role !== "ADMIN") {
    throw new ApiError(403, "Only administrators can manage milestones");
  }

  if (!user.organizationId) {
    throw new ApiError(403, "Your account is not associated with an organization");
  }

  return {
    organizationId: user.organizationId,
    userId: user._id,
  };
}

function serializeMilestone(milestone: InstanceType<typeof Milestone>) {
  return {
    id: milestone.id,
    projectId: milestone.projectId.toString(),
    title: milestone.title,
    description: milestone.description,
    dueDate: milestone.dueDate.toISOString(),
    progress: milestone.progress,
    status: milestone.status,
    createdAt: milestone.createdAt.toISOString(),
    updatedAt: milestone.updatedAt.toISOString(),
  };
}

function validateInput(body: Record<string, unknown>, partial = false) {
  const input: {
    projectId?: string;
    title?: string;
    description?: string;
    dueDate?: Date;
    progress?: number;
    status?: (typeof MILESTONE_STATUSES)[number];
  } = {};

  if (!partial || body.projectId !== undefined) {
    if (typeof body.projectId !== "string" || !Types.ObjectId.isValid(body.projectId)) {
      throw new ApiError(400, "A valid project is required");
    }
    input.projectId = body.projectId;
  }

  if (!partial || body.title !== undefined) {
    if (typeof body.title !== "string" || body.title.trim().length < 3 || body.title.trim().length > 120) {
      throw new ApiError(400, "Title must be between 3 and 120 characters");
    }
    input.title = body.title.trim();
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.trim().length > 1000) {
      throw new ApiError(400, "Description must not exceed 1000 characters");
    }
    input.description = body.description.trim();
  }

  if (!partial || body.dueDate !== undefined) {
    if (typeof body.dueDate !== "string" || Number.isNaN(Date.parse(body.dueDate))) {
      throw new ApiError(400, "A valid due date is required");
    }
    input.dueDate = new Date(body.dueDate);
  }

  if (body.progress !== undefined) {
    const progress = Number(body.progress);
    if (!Number.isFinite(progress) || progress < 0 || progress > 100) {
      throw new ApiError(400, "Progress must be between 0 and 100");
    }
    input.progress = progress;
  }

  if (body.status !== undefined) {
    if (!MILESTONE_STATUSES.includes(body.status as (typeof MILESTONE_STATUSES)[number])) {
      throw new ApiError(400, "Invalid milestone status");
    }
    input.status = body.status as (typeof MILESTONE_STATUSES)[number];
  }

  return input;
}

export const listMilestones: RequestHandler = async (request, response) => {
  const { organizationId } = await getAdminOrganization(request);

  const milestones = await Milestone.find({ organizationId }).sort({
    dueDate: 1,
    createdAt: -1,
  });

  response.status(200).json({
    milestones: milestones.map(serializeMilestone),
  });
};

export const createMilestone: RequestHandler = async (request, response) => {
  const { organizationId, userId } = await getAdminOrganization(request);
  const input = validateInput(request.body as Record<string, unknown>);

  const project = await Project.findOne({
    _id: input.projectId,
    organizationId,
  });

  if (!project) {
    throw new ApiError(404, "Project not found in your organization");
  }

  const milestone = await Milestone.create({
    ...input,
    organizationId,
    createdBy: userId,
  });

  response.status(201).json({
    message: "Milestone created successfully",
    milestone: serializeMilestone(milestone),
  });
};

export const updateMilestone: RequestHandler = async (request, response) => {
  const { organizationId } = await getAdminOrganization(request);
  const { milestoneId } = request.params as { milestoneId: string };

  if (!Types.ObjectId.isValid(milestoneId)) {
    throw new ApiError(400, "Invalid milestone ID");
  }

  const input = validateInput(request.body as Record<string, unknown>, true);

  const milestone = await Milestone.findOne({
    _id: milestoneId,
    organizationId,
  });

  if (!milestone) {
    throw new ApiError(404, "Milestone not found");
  }

  if (input.projectId) {
    const project = await Project.findOne({
      _id: input.projectId,
      organizationId,
    });

    if (!project) {
      throw new ApiError(404, "Project not found in your organization");
    }
    milestone.projectId = new Types.ObjectId(input.projectId);
  }

  if (input.title !== undefined) milestone.title = input.title;
  if (input.description !== undefined) milestone.description = input.description;
  if (input.dueDate !== undefined) milestone.dueDate = input.dueDate;
  if (input.progress !== undefined) milestone.progress = input.progress;
  if (input.status !== undefined) milestone.status = input.status;

  await milestone.save();

  response.status(200).json({
    message: "Milestone updated successfully",
    milestone: serializeMilestone(milestone),
  });
};

export const deleteMilestone: RequestHandler = async (request, response) => {
  const { organizationId } = await getAdminOrganization(request);
  const { milestoneId } = request.params as { milestoneId: string };

  if (!Types.ObjectId.isValid(milestoneId)) {
    throw new ApiError(400, "Invalid milestone ID");
  }

  const milestone = await Milestone.findOneAndDelete({
    _id: milestoneId,
    organizationId,
  });

  if (!milestone) {
    throw new ApiError(404, "Milestone not found");
  }

  response.status(200).json({
    message: "Milestone deleted successfully",
    milestoneId,
  });
};
