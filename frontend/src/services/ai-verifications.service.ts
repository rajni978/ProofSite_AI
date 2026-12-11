import { apiRequest } from "./api";

export type AIVerificationType = "PROOF_OF_WORK" | "SAFETY";
export type AIAnalysisStatus =
  | "NOT_ANALYZED"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED";
export type AIFindingKind =
  | "VISIBLE_OBSERVATION"
  | "POSSIBLE_CONCERN"
  | "NOT_VERIFIABLE";
export type AIRiskLevel = "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
export type AIFindingReviewStatus =
  | "NEEDS_REVIEW"
  | "CONFIRMED"
  | "INCORRECT"
  | "MANUAL_INSPECTION";

export interface AIEvidence {
  imageIndex: number;
  description: string;
}

export interface AIFinding {
  id: string;
  title: string;
  description: string;
  kind: AIFindingKind;
  riskLevel: AIRiskLevel;
  confidence: number;
  evidence: AIEvidence[];
  reviewStatus: AIFindingReviewStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export interface AIAdminNote {
  note: string;
  createdBy: string;
  createdAt: string;
}

export interface AIVerificationAnalysis {
  id: string;
  type: AIVerificationType;
  status: Exclude<AIAnalysisStatus, "NOT_ANALYZED">;
  summary: string | null;
  confidence: number | null;
  riskLevel: AIRiskLevel;
  findings: AIFinding[];
  warnings: string[];
  failureMessage: string | null;
  model: string | null;
  analyzedAt: string | null;
  reviewActions: Array<{
    findingId: string;
    action: Exclude<AIFindingReviewStatus, "NEEDS_REVIEW">;
    note: string | null;
    reviewedBy: string;
    createdAt: string;
  }>;
  adminNotes: AIAdminNote[];
}

export interface AIVerificationSubmission {
  id: string;
  worker: { fullName: string; email: string };
  project: { name: string; siteAddress?: string };
  description: string;
  workDate: string;
  submittedAt: string;
  images: Array<{ url: string; format?: string; bytes?: number }>;
  submissionStatus: "PENDING" | "APPROVED" | "REJECTED";
  analysis: AIVerificationAnalysis | null;
  analysisStatus: AIAnalysisStatus;
}

export interface AIVerificationFilters {
  type: AIVerificationType;
  projectId?: string;
  startDate?: string;
  endDate?: string;
  status?: AIAnalysisStatus;
  q?: string;
  page: number;
  limit: number;
}

export interface AIVerificationListResponse {
  submissions: AIVerificationSubmission[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface AIVerificationSummary {
  totalAnalyzed: number;
  pendingAnalysis: number;
  safetyAlerts: number;
  needsAdminReview: number;
}

export interface AIVerificationDetails {
  submission: Omit<
    AIVerificationSubmission,
    "analysis" | "analysisStatus"
  >;
  analysis: AIVerificationAnalysis | null;
}

export interface AIVerificationSystemStatus {
  status: "NOT_CONFIGURED" | "CONFIGURED_UNVERIFIED";
  model: string | null;
  checkedAt: string;
  message: string;
}

export function getAIVerifications(
  filters: AIVerificationFilters,
): Promise<AIVerificationListResponse> {
  const params = new URLSearchParams({
    type: filters.type,
    page: String(filters.page),
    limit: String(filters.limit),
  });
  if (filters.projectId) params.set("projectId", filters.projectId);
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  if (filters.status) params.set("status", filters.status);
  if (filters.q) params.set("q", filters.q);
  return apiRequest<AIVerificationListResponse>(
    `/api/ai-verifications?${params.toString()}`,
  );
}

export async function getAIVerificationSummary(): Promise<AIVerificationSummary> {
  const response = await apiRequest<{ summary: AIVerificationSummary }>(
    "/api/ai-verifications/summary",
  );
  return response.summary;
}

export function getAIVerificationStatus(): Promise<AIVerificationSystemStatus> {
  return apiRequest<AIVerificationSystemStatus>(
    "/api/ai-verifications/status",
  );
}

export function getAIVerificationDetails(
  submissionId: string,
  type: AIVerificationType,
): Promise<AIVerificationDetails> {
  return apiRequest<AIVerificationDetails>(
    `/api/ai-verifications/${encodeURIComponent(submissionId)}?type=${type}`,
  );
}

export function reviewAIFinding(
  analysisId: string,
  findingId: string,
  action: Exclude<AIFindingReviewStatus, "NEEDS_REVIEW">,
  note?: string,
): Promise<{ analysis: AIVerificationAnalysis }> {
  return apiRequest(
    `/api/ai-verifications/${encodeURIComponent(analysisId)}/findings/${encodeURIComponent(findingId)}/review`,
    {
      method: "PATCH",
      body: JSON.stringify({ action, note }),
    },
  );
}

export function addAIAdminNote(
  analysisId: string,
  note: string,
): Promise<{ analysis: AIVerificationAnalysis }> {
  return apiRequest(
    `/api/ai-verifications/${encodeURIComponent(analysisId)}/notes`,
    {
      method: "POST",
      body: JSON.stringify({ note }),
    },
  );
}

export function requestAIReanalysis(
  submissionId: string,
  type: AIVerificationType,
): Promise<{ analysis: AIVerificationAnalysis }> {
  return apiRequest(
    `/api/ai-verifications/${encodeURIComponent(submissionId)}/reanalyze`,
    {
      method: "POST",
      body: JSON.stringify({ type }),
    },
  );
}
