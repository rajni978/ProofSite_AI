import type { RequestHandler } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { User } from "../models/user.model";
import { Project } from "../models/project.model";
import { Submission } from "../models/submission.model";
import {
  AIVerification,
  type AIVerificationFields,
  type AIFindingFields,
} from "../models/ai-verification.model";
import { ApiError } from "../utils/api-error";
import {
  AI_FINDING_REVIEW_STATUSES,
  AI_RISK_LEVELS,
  AI_VERIFICATION_TYPES,
  type AIFindingReviewStatus,
  type AIVerificationType,
} from "../types/ai-verification";
import { getGeminiConfiguration } from "../services/gemini.service";
import {
  createAIVerificationRecord,
  runAIVerification,
} from "../services/ai-verification.service";

const LIST_STATUSES = [
  "NOT_ANALYZED",
  "RUNNING",
  "COMPLETED",
  "FAILED",
] as const;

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

  return { userId: admin.id, organizationId: admin.organizationId };
}

function isVerificationType(value: unknown): value is AIVerificationType {
  return AI_VERIFICATION_TYPES.includes(value as AIVerificationType);
}

function isObjectId(value: string): boolean {
  return Types.ObjectId.isValid(value);
}

function escapedRegex(value: string): RegExp {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

function dateBound(value: string, isEnd: boolean): Date {
  const parsed = new Date(`${value}T${isEnd ? "23:59:59.999" : "00:00:00.000"}Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, "Invalid submission date filter");
  }
  return parsed;
}

function serializeFinding(finding: AIFindingFields & { _id?: Types.ObjectId }) {
  return {
    id: finding._id?.toString() ?? "",
    title: finding.title,
    description: finding.description,
    kind: finding.kind,
    riskLevel: finding.riskLevel,
    confidence: finding.confidence,
    evidence: finding.evidence,
    reviewStatus: finding.reviewStatus,
    reviewNote: finding.reviewNote ?? null,
    reviewedBy: finding.reviewedBy?.toString() ?? null,
    reviewedAt: finding.reviewedAt?.toISOString() ?? null,
  };
}

function serializeAnalysis(
  analysis: HydratedDocument<AIVerificationFields> | null | undefined,
) {
  if (!analysis) return null;

  return {
    id: analysis.id,
    type: analysis.type,
    status: analysis.status,
    summary: analysis.summary ?? null,
    confidence: analysis.confidence ?? null,
    riskLevel: analysis.riskLevel ?? "UNKNOWN",
    findings: analysis.findings.map((finding) =>
      serializeFinding(finding as AIFindingFields & { _id?: Types.ObjectId }),
    ),
    warnings: analysis.warnings,
    failureMessage: analysis.failureMessage ?? null,
    model: analysis.providerModel ?? null,
    analyzedAt: analysis.status === "COMPLETED" ? analysis.updatedAt.toISOString() : null,
    reviewActions: analysis.reviewActions.map((action) => ({
      findingId: action.findingId.toString(),
      action: action.action,
      note: action.note ?? null,
      reviewedBy: action.reviewedBy.toString(),
      createdAt: action.createdAt.toISOString(),
    })),
    adminNotes: analysis.adminNotes.map((note) => ({
      note: note.note,
      createdBy: note.createdBy.toString(),
      createdAt: note.createdAt.toISOString(),
    })),
  };
}

export const getAIVerificationStatus: RequestHandler = async (
  request,
  response,
) => {
  await getAdminOrganization(request);
  const configuration = getGeminiConfiguration();

  response.status(200).json({
    status: configuration.configured
      ? "CONFIGURED_UNVERIFIED"
      : "NOT_CONFIGURED",
    model: configuration.configured ? configuration.model : null,
    checkedAt: new Date().toISOString(),
    message: configuration.configured
      ? "Gemini credentials are configured. Provider availability has not been tested."
      : "Gemini is not configured. AI analysis is unavailable.",
  });
};

export const getAIVerificationSummary: RequestHandler = async (
  request,
  response,
) => {
  const { organizationId } = await getAdminOrganization(request);
  const [submissions, analyses] = await Promise.all([
    Submission.find({ organizationId }).select("_id").lean(),
    AIVerification.find({ organizationId }).sort({ createdAt: -1 }),
  ]);

  const latest = new Map<string, (typeof analyses)[number]>();
  for (const analysis of analyses) {
    const key = `${analysis.submissionId.toString()}:${analysis.type}`;
    if (!latest.has(key)) latest.set(key, analysis);
  }

  const completedSubmissionIds = new Set<string>();
  const fullyAnalyzedSubmissionIds = new Set<string>();
  const analysisTypesBySubmission = new Map<string, Set<string>>();
  const alertSubmissionIds = new Set<string>();
  const reviewSubmissionIds = new Set<string>();

  for (const analysis of latest.values()) {
    const submissionId = analysis.submissionId.toString();
    if (analysis.status === "COMPLETED") {
      completedSubmissionIds.add(submissionId);
      const completedTypes = analysisTypesBySubmission.get(submissionId) ?? new Set();
      completedTypes.add(analysis.type);
      analysisTypesBySubmission.set(submissionId, completedTypes);

      if (
        analysis.type === "SAFETY" &&
        analysis.findings.some(
          (finding) =>
            finding.kind === "POSSIBLE_CONCERN" &&
            finding.reviewStatus !== "INCORRECT",
        )
      ) {
        alertSubmissionIds.add(submissionId);
      }

      if (
        analysis.findings.some(
          (finding) => finding.reviewStatus === "NEEDS_REVIEW",
        )
      ) {
        reviewSubmissionIds.add(submissionId);
      }
    }
  }

  for (const [submissionId, types] of analysisTypesBySubmission) {
    if (types.has("PROOF_OF_WORK") && types.has("SAFETY")) {
      fullyAnalyzedSubmissionIds.add(submissionId);
    }
  }

  response.status(200).json({
    summary: {
      totalAnalyzed: completedSubmissionIds.size,
      pendingAnalysis: Math.max(
        0,
        submissions.length - fullyAnalyzedSubmissionIds.size,
      ),
      safetyAlerts: alertSubmissionIds.size,
      needsAdminReview: reviewSubmissionIds.size,
    },
  });
};

export const listAIVerifications: RequestHandler = async (
  request,
  response,
) => {
  const { organizationId } = await getAdminOrganization(request);
  const {
    type,
    projectId,
    startDate,
    endDate,
    status,
    q,
    page,
    limit,
  } = request.query as Record<string, string | undefined>;

  if (!isVerificationType(type)) {
    throw new ApiError(400, "A valid verification type is required");
  }
  if (projectId !== undefined && !isObjectId(projectId)) {
    throw new ApiError(400, "Invalid project ID");
  }
  if (
    status !== undefined &&
    !LIST_STATUSES.includes(status as (typeof LIST_STATUSES)[number])
  ) {
    throw new ApiError(400, "Invalid AI analysis status");
  }

  const pageNum = page !== undefined ? Number.parseInt(page, 10) : 1;
  const limitNum = limit !== undefined ? Number.parseInt(limit, 10) : 10;
  if (!Number.isInteger(pageNum) || pageNum < 1) {
    throw new ApiError(400, "Invalid page number");
  }
  if (!Number.isInteger(limitNum) || limitNum < 1 || limitNum > 100) {
    throw new ApiError(400, "Invalid limit value");
  }
  if (q !== undefined && q.length > 120) {
    throw new ApiError(400, "Search query is too long");
  }

  const createdAt: { $gte?: Date; $lte?: Date } = {};
  if (startDate) createdAt.$gte = dateBound(startDate, false);
  if (endDate) createdAt.$lte = dateBound(endDate, true);
  if (createdAt.$gte && createdAt.$lte && createdAt.$lte < createdAt.$gte) {
    throw new ApiError(400, "End date must be on or after start date");
  }

  const filter: Record<string, unknown> = { organizationId };
  if (projectId) filter.projectId = new Types.ObjectId(projectId);
  if (Object.keys(createdAt).length > 0) filter.createdAt = createdAt;

  const search = q?.trim();
  if (search) {
    const regex = escapedRegex(search);
    const [matchingProjectIds, matchingWorkerIds] = await Promise.all([
      Project.find({ organizationId, name: regex }).distinct("_id"),
      User.find({
        organizationId,
        $or: [{ fullName: regex }, { email: regex }],
      }).distinct("_id"),
    ]);
    filter.$or = [
      { description: regex },
      { projectId: { $in: matchingProjectIds } },
      { submittedBy: { $in: matchingWorkerIds } },
    ];
  }

  const [total, pageSubmissions] = await Promise.all([
    Submission.countDocuments(filter),
    Submission.find(filter)
      .populate("projectId", "name siteAddress")
      .populate("submittedBy", "fullName email")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  const submissionIds = pageSubmissions.map((submission) => submission._id);
  const analyses = submissionIds.length
    ? await AIVerification.find({
        organizationId,
        type,
        submissionId: { $in: submissionIds },
      }).sort({ createdAt: -1 })
    : [];
  const latestBySubmission = new Map<string, (typeof analyses)[number]>();
  for (const analysis of analyses) {
    const id = analysis.submissionId.toString();
    if (!latestBySubmission.has(id)) latestBySubmission.set(id, analysis);
  }

  const rows = pageSubmissions
    .map((submission) => {
      const analysis = latestBySubmission.get(submission.id);
      return {
        id: submission.id,
        worker: submission.submittedBy,
        project: submission.projectId,
        description: submission.description,
        workDate: submission.workDate.toISOString(),
        submittedAt: submission.createdAt.toISOString(),
        images: submission.images.map((image) => ({ url: image.url })),
        submissionStatus: submission.status,
        analysis: serializeAnalysis(analysis),
        analysisStatus: analysis?.status ?? "NOT_ANALYZED",
      };
    })
    .filter((row) => !status || row.analysisStatus === status);

  response.status(200).json({
    submissions: rows,
    pagination: {
      total: status
        ? rows.length
        : total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil((status ? rows.length : total) / limitNum),
    },
  });
};

export const getAIVerificationDetails: RequestHandler = async (
  request,
  response,
) => {
  const { organizationId } = await getAdminOrganization(request);
  const { submissionId } = request.params as { submissionId: string };
  const { type } = request.query as { type?: string };

  if (!isObjectId(submissionId)) throw new ApiError(400, "Invalid submission ID");
  if (!isVerificationType(type)) {
    throw new ApiError(400, "A valid verification type is required");
  }

  const submission = await Submission.findOne({ _id: submissionId, organizationId })
    .populate("projectId", "name siteAddress")
    .populate("submittedBy", "fullName email");
  if (!submission) throw new ApiError(404, "Submission not found");

  const analysis = await AIVerification.findOne({
    organizationId,
    submissionId,
    type,
  }).sort({ createdAt: -1 });

  response.status(200).json({
    submission: {
      id: submission.id,
      worker: submission.submittedBy,
      project: submission.projectId,
      description: submission.description,
      workDate: submission.workDate.toISOString(),
      submittedAt: submission.createdAt.toISOString(),
      images: submission.images.map((image) => ({
        url: image.url,
        format: image.format,
        bytes: image.bytes,
      })),
      submissionStatus: submission.status,
    },
    analysis: serializeAnalysis(analysis),
  });
};

export const reanalyzeSubmission: RequestHandler = async (
  request,
  response,
) => {
  const { organizationId } = await getAdminOrganization(request);
  const { submissionId } = request.params as { submissionId: string };
  const { type } = request.body as { type?: string };

  if (!isObjectId(submissionId)) {
    throw new ApiError(400, "Invalid submission ID");
  }

  if (!isVerificationType(type)) {
    throw new ApiError(400, "A valid verification type is required");
  }

  const configuration = getGeminiConfiguration();
  if (!configuration.configured) {
    throw new ApiError(503, "AI analysis is not configured");
  }

  const submission = await Submission.findOne({
    _id: submissionId,
    organizationId,
  });

  if (!submission) {
    throw new ApiError(404, "Submission not found");
  }

  const analysis = await createAIVerificationRecord({
    organizationId,
    submissionId: submission._id,
    projectId: submission.projectId,
    submittedBy: submission.submittedBy,
    type,
  });

  const completedAnalysis = await runAIVerification({
    analysisId: analysis.id,
    type,
    description: submission.description,
    images: submission.images.map((image) => ({ url: image.url })),
  });

  if (completedAnalysis.status === "FAILED") {
    throw new ApiError(
      502,
      "AI analysis failed. No verification result was produced; please retry later.",
    );
  }

  response.status(201).json({
    analysis: serializeAnalysis(completedAnalysis),
  });
};

export const reviewAIFinding: RequestHandler = async (
  request,
  response,
) => {
  const { organizationId, userId } = await getAdminOrganization(request);
  const { analysisId, findingId } = request.params as {
    analysisId: string;
    findingId: string;
  };
  const { action, note } = request.body as {
    action?: string;
    note?: string;
  };

  if (!isObjectId(analysisId) || !isObjectId(findingId)) {
    throw new ApiError(400, "Invalid analysis or finding ID");
  }
  if (
    !AI_FINDING_REVIEW_STATUSES.includes(
      action as AIFindingReviewStatus,
    ) ||
    action === "NEEDS_REVIEW"
  ) {
    throw new ApiError(400, "A valid Admin finding review action is required");
  }
  if (note !== undefined && (typeof note !== "string" || note.trim().length > 1000)) {
    throw new ApiError(400, "Review note must not exceed 1000 characters");
  }

  const analysis = await AIVerification.findOne({
    _id: analysisId,
    organizationId,
    status: "COMPLETED",
  });
  if (!analysis) throw new ApiError(404, "Completed AI analysis not found");

  const finding = analysis.findings.find(
    (item) => item._id?.toString() === findingId,
  );
  if (!finding) throw new ApiError(404, "Finding not found");

  const reviewAction = action as Exclude<
    AIFindingReviewStatus,
    "NEEDS_REVIEW"
  >;
  finding.reviewStatus = reviewAction;
  finding.reviewNote = note?.trim();
  finding.reviewedBy = new Types.ObjectId(userId);
  finding.reviewedAt = new Date();
  analysis.reviewActions.push({
    findingId: new Types.ObjectId(findingId),
    action: reviewAction,
    note: note?.trim(),
    reviewedBy: new Types.ObjectId(userId),
    createdAt: new Date(),
  });
  await analysis.save();

  response.status(200).json({ analysis: serializeAnalysis(analysis) });
};

export const addAIAdminNote: RequestHandler = async (request, response) => {
  const { organizationId, userId } = await getAdminOrganization(request);
  const { analysisId } = request.params as { analysisId: string };
  const { note } = request.body as { note?: string };

  if (!isObjectId(analysisId)) throw new ApiError(400, "Invalid analysis ID");
  if (typeof note !== "string" || !note.trim() || note.trim().length > 2000) {
    throw new ApiError(400, "Admin note must contain 1 to 2000 characters");
  }

  const analysis = await AIVerification.findOne({
    _id: analysisId,
    organizationId,
  });
  if (!analysis) throw new ApiError(404, "AI analysis not found");

  analysis.adminNotes.push({
    note: note.trim(),
    createdBy: new Types.ObjectId(userId),
    createdAt: new Date(),
  });
  await analysis.save();

  response.status(201).json({ analysis: serializeAnalysis(analysis) });
};
