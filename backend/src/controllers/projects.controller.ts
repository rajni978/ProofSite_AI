import type { RequestHandler } from "express";
import { ApiError } from "../utils/api-error";
import { Project } from "../models/project.model";
import { User } from "../models/user.model";
import {
  parseProjectCreationInput,
  parseProjectUpdateInput,
   validateDateRange,
  validateCoordinates,
} from "../middleware/validate-projects";

function getUserId(request: Parameters<RequestHandler>[0]): string {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }
  return request.authUser.userId;
}

async function getUserOrganization(request: Parameters<RequestHandler>[0]): Promise<{
  organizationId: string;
  userId: string;
}> {
  const userId = getUserId(request);
  const user = await User.findById(userId);
  if (!user || user.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }
  if (!user.organizationId) {
    throw new ApiError(403, "Your account is not associated with an organization");
  }
  return { organizationId: user.organizationId.toString(), userId: user.id };
}

function toProjectResponse(project: {
  id: string;
  organizationId: { toString(): string };
  name: string;
  siteAddress: string;
  location: string;
    latitude?: number;
  longitude?: number;
  geofenceRadius: number;
  startDate: Date;
  endDate: Date;
  status: string;
  createdBy: { toString(): string };
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: project.id,
    organizationId: project.organizationId.toString(),
    name: project.name,
    siteAddress: project.siteAddress,
    location: project.location,
        latitude: project.latitude,
    longitude: project.longitude,
    geofenceRadius: project.geofenceRadius ?? 100,
    startDate: project.startDate.toISOString(),
    endDate: project.endDate.toISOString(),
    status: project.status,
    createdBy: project.createdBy.toString(),
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export const createProject: RequestHandler = async (request, response) => {
  const { organizationId, userId } = await getUserOrganization(request);
  const input = parseProjectCreationInput(request.body);

  const project = await Project.create({
    organizationId,
    name: input.name,
    siteAddress: input.siteAddress,
    location: input.location,
        latitude: input.latitude,
    longitude: input.longitude,
    geofenceRadius: input.geofenceRadius,
    startDate: input.startDate,
    endDate: input.endDate,
    status: input.status,
    createdBy: userId,
  });

  response.status(201).json({ project: toProjectResponse(project) });
};

export const listProjects: RequestHandler = async (request, response) => {
  const { organizationId } = await getUserOrganization(request);
  const projects = await Project.find({ organizationId }).sort({ createdAt: -1 });
  response.status(200).json({
    projects: projects.map((project) => toProjectResponse(project)),
  });
};

export const getProject: RequestHandler = async (request, response) => {
  const { organizationId } = await getUserOrganization(request);
  const { projectId } = request.params as { projectId: string };

  const project = await Project.findOne({ _id: projectId, organizationId });
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  response.status(200).json({ project: toProjectResponse(project) });
};

export const updateProject: RequestHandler = async (request, response) => {
  const { organizationId } = await getUserOrganization(request);
  const { projectId } = request.params as { projectId: string };
  const input = parseProjectUpdateInput(request.body);

  const project = await Project.findOne({ _id: projectId, organizationId });
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  const startDate = input.startDate ?? project.startDate;
  const endDate = input.endDate ?? project.endDate;
  validateDateRange(startDate, endDate);

    const latitude = input.latitude ?? project.latitude;
  const longitude = input.longitude ?? project.longitude;

  validateCoordinates(latitude, longitude);

  if (input.name !== undefined) project.name = input.name;
  if (input.siteAddress !== undefined) project.siteAddress = input.siteAddress;
  if (input.location !== undefined) project.location = input.location;
    if (input.latitude !== undefined) project.latitude = input.latitude;
  if (input.longitude !== undefined) project.longitude = input.longitude;
  if (input.geofenceRadius !== undefined) {
    project.geofenceRadius = input.geofenceRadius;
  }
  if (input.startDate !== undefined) project.startDate = input.startDate;
  if (input.endDate !== undefined) project.endDate = input.endDate;
  if (input.status !== undefined) project.status = input.status;

  await project.save();
  response.status(200).json({ project: toProjectResponse(project) });
};