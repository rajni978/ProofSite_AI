export const AI_VERIFICATION_TYPES = ["PROOF_OF_WORK", "SAFETY"] as const;
export type AIVerificationType = (typeof AI_VERIFICATION_TYPES)[number];

export const AI_ANALYSIS_STATUSES = [
  "RUNNING",
  "COMPLETED",
  "FAILED",
] as const;
export type AIAnalysisStatus = (typeof AI_ANALYSIS_STATUSES)[number];

export const AI_FINDING_KINDS = [
  "VISIBLE_OBSERVATION",
  "POSSIBLE_CONCERN",
  "NOT_VERIFIABLE",
] as const;
export type AIFindingKind = (typeof AI_FINDING_KINDS)[number];

export const AI_RISK_LEVELS = ["LOW", "MEDIUM", "HIGH", "UNKNOWN"] as const;
export type AIRiskLevel = (typeof AI_RISK_LEVELS)[number];

export const AI_FINDING_REVIEW_STATUSES = [
  "NEEDS_REVIEW",
  "CONFIRMED",
  "INCORRECT",
  "MANUAL_INSPECTION",
] as const;
export type AIFindingReviewStatus =
  (typeof AI_FINDING_REVIEW_STATUSES)[number];

export interface AIEvidence {
  imageIndex: number;
  description: string;
}

export interface AIFindingInput {
  title: string;
  description: string;
  kind: AIFindingKind;
  riskLevel: AIRiskLevel;
  confidence: number;
  evidence: AIEvidence[];
}

export interface AIAnalysisResult {
  summary: string;
  confidence: number;
  riskLevel: AIRiskLevel;
  findings: AIFindingInput[];
  warnings: string[];
}
