import { apiRequest } from "./api";

export type SubmissionStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface SubmissionProject {
  _id?: string;
  id?: string;
  name: string;
  siteAddress?: string;
}

export interface SubmissionWorker {
  _id?: string;
  id?: string;
  fullName: string;
  email: string;
}

export interface SubmissionImage {
  url: string;
  format?: string;
  bytes?: number;
}

export interface DailyReport {
  id: string;
  project: SubmissionProject;
  worker: SubmissionWorker;
  description: string;
  workDate: string;
  images: SubmissionImage[];
  status: SubmissionStatus;
  reviewNote: string | null;
  createdAt: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
}

export interface SubmissionSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

export interface SubmissionPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SubmissionsListResponse {
  submissions: DailyReport[];
  summary: SubmissionSummary;
  pagination: SubmissionPagination;
}

export interface SubmissionFilters {
  projectId?: string;
  submittedBy?: string;
  status?: SubmissionStatus;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface SubmissionReviewInput {
  status: "APPROVED" | "REJECTED";
  reviewNote?: string;
}

export interface SubmissionDetailsResponse {
  submission: DailyReport;
}

export async function getSubmissions(
  filters: SubmissionFilters = {},
): Promise<SubmissionsListResponse> {
  const params = new URLSearchParams();

  if (filters.projectId) params.set("projectId", filters.projectId);
  if (filters.submittedBy) params.set("submittedBy", filters.submittedBy);
  if (filters.status) params.set("status", filters.status);
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);

  params.set("page", String(filters.page ?? 1));
  params.set("limit", String(filters.limit ?? 10));

  return apiRequest<SubmissionsListResponse>(
    `/api/submissions?${params.toString()}`,
  );
}

export async function getSubmission(
  submissionId: string,
): Promise<SubmissionDetailsResponse> {
  return apiRequest<SubmissionDetailsResponse>(
    `/api/submissions/${encodeURIComponent(submissionId)}`,
  );
}

export async function reviewSubmission(
  submissionId: string,
  input: SubmissionReviewInput,
): Promise<{ submission: DailyReport }> {
  return apiRequest<{ submission: DailyReport }>(
    `/api/submissions/${encodeURIComponent(submissionId)}/review`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}
