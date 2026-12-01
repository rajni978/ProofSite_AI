import { apiRequest } from "./api";
import type {
  WorkersQuery,
  WorkersResponse,
} from "@/types/workers";

export async function getWorkers(
  query: WorkersQuery = {},
): Promise<WorkersResponse> {
  const params = new URLSearchParams();

  if (query.q?.trim()) {
    params.set("q", query.q.trim());
  }

  if (query.status) {
    params.set("status", query.status);
  }

  const queryString = params.toString();
  const endpoint = queryString
    ? `/api/workers?${queryString}`
    : "/api/workers";

  return apiRequest<WorkersResponse>(endpoint, {
    method: "GET",
  });
}