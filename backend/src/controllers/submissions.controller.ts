
import type { RequestHandler } from "express";
import { Types } from "mongoose";

import { ApiError } from "../utils/api-error";
import { User } from "../models/user.model";
import { Project } from "../models/project.model";
import { ProjectAssignment } from "../models/project-assignment.model";
import { Submission } from "../models/submission.model";
import { uploadToCloudinary } from "../utils/upload-to-cloudinary";
import cloudinary from "../config/cloudinary";

async function getSubcontractor(request: Parameters<RequestHandler>[0]) {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const user = await User.findById(request.authUser.userId);

  if (!user || user.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (user.role !== "SUBCONTRACTOR") {
    throw new ApiError(403, "Only subcontractors can access this resource");
  }

  if (!user.organizationId) {
    throw new ApiError(403, "Your account is not associated with an organization");
  }

  return {
    userId: user.id,
    organizationId: user.organizationId,
  };
}

export const getAssignedProjects: RequestHandler = async (
  request,
  response,
) => {
  const { userId, organizationId } = await getSubcontractor(request);

  const assignments = await ProjectAssignment.find({
    subcontractorId: userId,
    organizationId,
    status: "ACTIVE",
  }).sort({ assignedAt: -1 });

  const projectIds = assignments.map((assignment) => assignment.projectId);

  const projects = await Project.find({
    _id: { $in: projectIds },
    organizationId,
    status: "ACTIVE",
  }).sort({ createdAt: -1 });

  response.status(200).json({
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      siteAddress: project.siteAddress,
      location: project.location,
      startDate: project.startDate.toISOString(),
      endDate: project.endDate.toISOString(),
      status: project.status,
    })),
  });
};

export const createSubmission: RequestHandler = async (
  request,
  response,
) => {
  const { userId, organizationId } = await getSubcontractor(request);

  const { projectId, description, workDate } = request.body as {
    projectId?: string;
    description?: string;
    workDate?: string;
  };

  if (!projectId || !Types.ObjectId.isValid(projectId)) {
    throw new ApiError(400, "A valid project ID is required");
  }

  if (
    typeof description !== "string" ||
    description.trim().length < 10 ||
    description.trim().length > 2000
  ) {
    throw new ApiError(
      400,
      "Description must contain between 10 and 2000 characters",
    );
  }

  const parsedWorkDate = workDate ? new Date(workDate) : new Date();

  if (Number.isNaN(parsedWorkDate.getTime())) {
    throw new ApiError(400, "A valid work date is required");
  }

  const assignment = await ProjectAssignment.findOne({
    projectId,
    subcontractorId: userId,
    organizationId,
    status: "ACTIVE",
  });

  if (!assignment) {
    throw new ApiError(
      403,
      "You are not actively assigned to this project",
    );
  }

  const project = await Project.findOne({
    _id: projectId,
    organizationId,
    status: "ACTIVE",
  });

  if (!project) {
    throw new ApiError(404, "Active project not found");
  }

  const files = (request.files ?? []) as Express.Multer.File[];

  if (files.length < 1 || files.length > 5) {
    throw new ApiError(400, "Please upload between 1 and 5 images");
  }

  const uploadedImages: {
    url: string;
    publicId: string;
    format: string;
    bytes: number;
  }[] = [];

  try {
    for (const file of files) {
      const uploaded = await uploadToCloudinary(file.buffer);
      uploadedImages.push(uploaded);
    }

    const submission = await Submission.create({
      organizationId,
      projectId,
      submittedBy: userId,
      description: description.trim(),
      workDate: parsedWorkDate,
      images: uploadedImages,
      status: "PENDING",
    });

    response.status(201).json({
      message: "Progress submission created successfully",
      submission: {
        id: submission.id,
        projectId: submission.projectId.toString(),
        description: submission.description,
        workDate: submission.workDate.toISOString(),
        images: submission.images,
        status: submission.status,
        createdAt: submission.createdAt.toISOString(),
      },
    });
  } catch (error) {
    await Promise.all(
      uploadedImages.map((image) =>
        cloudinary.uploader.destroy(image.publicId).catch(() => null),
      ),
    );

    throw error;
  }
};

export const getMySubmissions: RequestHandler = async (
  request,
  response,
) => {
  const { userId, organizationId } = await getSubcontractor(request);

  const submissions = await Submission.find({
    submittedBy: userId,
    organizationId,
  })
    .populate("projectId", "name siteAddress")
    .sort({ createdAt: -1 });

  response.status(200).json({
    submissions: submissions.map((submission) => ({
      id: submission.id,
      project: submission.projectId,
      description: submission.description,
      workDate: submission.workDate.toISOString(),
      images: submission.images,
      status: submission.status,
      reviewNote: submission.reviewNote ?? null,
      createdAt: submission.createdAt.toISOString(),
    })),
  });
};
