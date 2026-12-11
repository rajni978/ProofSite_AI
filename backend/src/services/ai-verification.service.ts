import { Types } from "mongoose";
import { AIVerification } from "../models/ai-verification.model";
import { analyzeSubmissionImages, getGeminiConfiguration } from "./gemini.service";
import type { AIVerificationType } from "../types/ai-verification";

interface CreateAIVerificationInput {
  organizationId: Types.ObjectId;
  submissionId: Types.ObjectId;
  projectId: Types.ObjectId;
  submittedBy: Types.ObjectId;
  type: AIVerificationType;
}

interface RunAIVerificationInput {
  analysisId: string;
  type: AIVerificationType;
  description: string;
  images: { url: string }[];
}

export async function createAIVerificationRecord(
  input: CreateAIVerificationInput,
) {
  return AIVerification.create({
    ...input,
    status: "RUNNING",
    findings: [],
    warnings: [],
    reviewActions: [],
    adminNotes: [],
  });
}

export async function runAIVerification({
  analysisId,
  type,
  description,
  images,
}: RunAIVerificationInput) {
  const analysis = await AIVerification.findById(analysisId);

  if (!analysis) {
    throw new Error("AI verification record not found");
  }

  try {
    const configuration = getGeminiConfiguration();

    if (!configuration.configured) {
      throw new Error("Gemini is not configured");
    }

    const result = await analyzeSubmissionImages({
      type,
      description,
      images,
    });

    analysis.status = "COMPLETED";
    analysis.summary = result.summary;
    analysis.confidence = result.confidence;
    analysis.riskLevel = result.riskLevel;
    analysis.findings = result.findings.map((finding) => ({
      ...finding,
      reviewStatus: "NEEDS_REVIEW",
    }));
    analysis.warnings = result.warnings;
    analysis.providerModel = configuration.model;

    await analysis.save();
  } catch (error) {
    analysis.status = "FAILED";
    analysis.failureMessage =
      "AI analysis failed; no findings were produced.";

    await analysis.save();

    console.error("AI verification analysis failed", {
      analysisId: analysis.id,
      type,
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
  }

  return analysis;
}
