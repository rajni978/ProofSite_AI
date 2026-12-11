
import type { RequestHandler } from "express";
import { Types } from "mongoose";

import { ApiError } from "../utils/api-error";
import { User } from "../models/user.model";
import { Project } from "../models/project.model";
import { ProjectAssignment } from "../models/project-assignment.model";
import { Submission, SUBMISSION_STATUSES } from "../models/submission.model";
import type { SubmissionStatus } from "../models/submission.model";
import { uploadToCloudinary } from "../utils/upload-to-cloudinary";
import cloudinary from "../config/cloudinary";
import {
  createAIVerificationRecord,
  runAIVerification,
} from "../services/ai-verification.service";
import { AI_VERIFICATION_TYPES } from "../types/ai-verification";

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

async function getAdminOrganization(request: Parameters<RequestHandler>[0]) {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const admin = await User.findById(request.authUser.userId);

  if (!admin || admin.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (admin.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can access this resource");
  }

  if (!admin.organizationId) {
    throw new ApiError(403, "Your account is not associated with an organization");
  }

  return {
    userId: admin.id,
    organizationId: admin.organizationId,
  };
}

export const listOrganizationSubmissions: RequestHandler = async (
  request,
  response,
) => {
  const { organizationId } = await getAdminOrganization(request);

  const {
    projectId,
    submittedBy,
    status,
    startDate,
    endDate,
    page,
    limit,
  } = request.query as {
    projectId?: string;
    submittedBy?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    page?: string;
    limit?: string;
  };

  if (projectId !== undefined && !Types.ObjectId.isValid(projectId)) {
    throw new ApiError(400, "Invalid project ID");
  }

  if (submittedBy !== undefined && !Types.ObjectId.isValid(submittedBy)) {
    throw new ApiError(400, "Invalid worker ID");
  }

  if (
    status !== undefined &&
    !SUBMISSION_STATUSES.includes(status as SubmissionStatus)
  ) {
    throw new ApiError(
      400,
      `Submission status must be one of: ${SUBMISSION_STATUSES.join(", ")}`,
    );
  }

  let startDateParsed: Date | undefined;
  let endDateParsed: Date | undefined;

  if (startDate !== undefined) {
    startDateParsed = new Date(startDate);
    if (Number.isNaN(startDateParsed.getTime())) {
      throw new ApiError(400, "Invalid start date");
    }
  }

  if (endDate !== undefined) {
    endDateParsed = new Date(endDate);
    if (Number.isNaN(endDateParsed.getTime())) {
      throw new ApiError(400, "Invalid end date");
    }
    endDateParsed = new Date(
      endDateParsed.getFullYear(),
      endDateParsed.getMonth(),
      endDateParsed.getDate(),
      23,
      59,
      59,
      999,
    );
  }

  if (startDateParsed && endDateParsed && endDateParsed < startDateParsed) {
    throw new ApiError(400, "End date must be on or after start date");
  }

  const pageNum = page !== undefined ? parseInt(page, 10) : 1;
  const limitNum = limit !== undefined ? parseInt(limit, 10) : 20;

  if (Number.isNaN(pageNum) || pageNum < 1) {
    throw new ApiError(400, "Invalid page number");
  }
  if (Number.isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
    throw new ApiError(400, "Invalid limit value");
  }

  const filter: Record<string, unknown> = { organizationId };

  if (projectId) {
    filter.projectId = new Types.ObjectId(projectId);
  }
  if (submittedBy) {
    filter.submittedBy = new Types.ObjectId(submittedBy);
  }
  if (status) {
    filter.status = status;
  }
  if (startDateParsed || endDateParsed) {
    const workDateFilter: { $gte?: Date; $lte?: Date } = {};

    if (startDateParsed) {
      workDateFilter.$gte = startDateParsed;
    }
    if (endDateParsed) {
      workDateFilter.$lte = endDateParsed;
    }

    filter.workDate = workDateFilter;
  }

  const [totalCount, pendingCount, approvedCount, rejectedCount] =
    await Promise.all([
      Submission.countDocuments({ organizationId }),
      Submission.countDocuments({
        organizationId,
        status: "PENDING",
      }),
      Submission.countDocuments({
        organizationId,
        status: "APPROVED",
      }),
      Submission.countDocuments({
        organizationId,
        status: "REJECTED",
      }),
    ]);

  const [submissions, total] = await Promise.all([
    Submission.find(filter)
      .populate("projectId", "name siteAddress")
      .populate("submittedBy", "fullName email")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Submission.countDocuments(filter),
  ]);

  response.status(200).json({
    submissions: submissions.map((submission) => ({
      id: submission.id,
      project: submission.projectId,
      worker: submission.submittedBy,
      description: submission.description,
      workDate: submission.workDate.toISOString(),
      images: submission.images.map((image) => ({
        url: image.url,
        format: image.format,
        bytes: image.bytes,
      })),
      status: submission.status,
      reviewNote: submission.reviewNote ?? null,
      createdAt: submission.createdAt.toISOString(),
    })),
    summary: {
      total: totalCount,
      pending: pendingCount,
      approved: approvedCount,
      rejected: rejectedCount,
    },
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
};

export const getSubmissionById: RequestHandler = async (
  request,
  response,
) => {
  const { organizationId } = await getAdminOrganization(request);
  const { submissionId } = request.params as { submissionId: string };

  if (!Types.ObjectId.isValid(submissionId)) {
    throw new ApiError(400, "Invalid submission ID");
  }

  const submission = await Submission.findOne({
    _id: submissionId,
    organizationId,
  })
    .populate("projectId", "name siteAddress")
    .populate("submittedBy", "fullName email");

  if (!submission) {
    throw new ApiError(404, "Submission not found");
  }

  response.status(200).json({
    submission: {
      id: submission.id,
      project: submission.projectId,
      worker: submission.submittedBy,
      description: submission.description,
      workDate: submission.workDate.toISOString(),
      images: submission.images.map((image) => ({
        url: image.url,
        format: image.format,
        bytes: image.bytes,
      })),
      status: submission.status,
      reviewedBy: submission.reviewedBy?.toString() ?? null,
      reviewNote: submission.reviewNote ?? null,
      reviewedAt: submission.reviewedAt?.toISOString() ?? null,
      createdAt: submission.createdAt.toISOString(),
    },
  });
};

export const reviewSubmission: RequestHandler = async (
  request,
  response,
) => {
  const { userId, organizationId } = await getAdminOrganization(request);
  const { submissionId } = request.params as { submissionId: string };
  const { status: reviewStatus, reviewNote } = request.body as {
    status?: string;
    reviewNote?: string;
  };

  if (!Types.ObjectId.isValid(submissionId)) {
    throw new ApiError(400, "Invalid submission ID");
  }

  if (reviewStatus !== "APPROVED" && reviewStatus !== "REJECTED") {
    throw new ApiError(400, "Status must be APPROVED or REJECTED");
  }

  if (
    reviewNote !== undefined &&
    (typeof reviewNote !== "string" ||
      reviewNote.trim().length > 1000)
  ) {
    throw new ApiError(400, "Review note must not exceed 1000 characters");
  }

  const submission = await Submission.findOne({
    _id: submissionId,
    organizationId,
  });

  if (!submission) {
    throw new ApiError(404, "Submission not found");
  }

  if (submission.status !== "PENDING") {
    throw new ApiError(400, "Only pending submissions can be reviewed");
  }

  submission.status = reviewStatus;
  submission.reviewedBy = new Types.ObjectId(userId);
  submission.reviewNote = reviewNote?.trim();
  submission.reviewedAt = new Date();

  await submission.save();

  await submission.populate("projectId", "name siteAddress");
  await submission.populate("submittedBy", "fullName email");

  response.status(200).json({
    message: `Submission ${reviewStatus.toLowerCase()} successfully`,
    submission: {
      id: submission.id,
      project: submission.projectId,
      worker: submission.submittedBy,
      description: submission.description,
      workDate: submission.workDate.toISOString(),
      images: submission.images.map((image) => ({
        url: image.url,
        format: image.format,
        bytes: image.bytes,
      })),
      status: submission.status,
      reviewedBy: submission.reviewedBy?.toString() ?? null,
      reviewNote: submission.reviewNote ?? null,
      reviewedAt: submission.reviewedAt?.toISOString() ?? null,
      createdAt: submission.createdAt.toISOString(),
    },
  });
};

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

  let submission;

  try {
    for (const file of files) {
      const uploaded = await uploadToCloudinary(file.buffer);
      uploadedImages.push(uploaded);
    }

    submission = await Submission.create({
      organizationId,
      projectId,
      submittedBy: userId,
      description: description.trim(),
      workDate: parsedWorkDate,
      images: uploadedImages,
      status: "PENDING",
    });
  } catch (error) {
    await Promise.all(
      uploadedImages.map((image) =>
        cloudinary.uploader.destroy(image.publicId).catch(() => null),
      ),
    );

    throw error;
  }

  // Create both analysis records independently. AI failures must not
  // affect the already-saved submission.
  const analysisRecords = await Promise.allSettled(
    AI_VERIFICATION_TYPES.map((type) =>
      createAIVerificationRecord({
        organizationId,
        submissionId: submission._id,
        projectId: submission.projectId,
        submittedBy: submission.submittedBy,
        type,
      }),
    ),
  );

  const readyAnalyses = analysisRecords.flatMap((result, index) => {
    if (result.status === "rejected") {
      console.error("Could not create AI verification record", {
        submissionId: submission.id,
        type: AI_VERIFICATION_TYPES[index],
        errorType:
          result.reason instanceof Error
            ? result.reason.name
            : "UnknownError",
      });
      return [];
    }

    return [{ analysis: result.value, type: AI_VERIFICATION_TYPES[index] }];
  });

  // Run both analyses without making the submission request wait for Gemini.
  for (const { analysis, type } of readyAnalyses) {
    void runAIVerification({
      analysisId: analysis.id,
      type,
      description: submission.description,
      images: submission.images.map((image) => ({ url: image.url })),
    }).catch((error) => {
      console.error("Could not process AI verification", {
        analysisId: analysis.id,
        type,
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
    });
  }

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
};

export const getMySubmissions: RequestHandler = async (
  request,
  response,
  next,
) => {
  if (request.authUser?.role === "ADMIN") {
    return listOrganizationSubmissions(request, response, next);
  }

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
