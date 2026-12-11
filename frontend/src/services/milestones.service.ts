import { apiRequest } from "./api";
import type {
  CreateMilestoneInput,
  Milestone,
  MilestonesResponse,
} from "@/types/milestones";

export function listMilestones(): Promise<MilestonesResponse> {
  return apiRequest<MilestonesResponse>("/api/milestones");
}

export function createMilestone(
  input: CreateMilestoneInput,
): Promise<{ milestone: Milestone }> {
  return apiRequest("/api/milestones", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateMilestone(
  id: string,
  input: Partial<CreateMilestoneInput>,
): Promise<{ milestone: Milestone }> {
  return apiRequest(`/api/milestones/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteMilestone(
  id: string,
): Promise<{ message: string }> {
  return apiRequest(`/api/milestones/${id}`, {
    method: "DELETE",
  });
}
