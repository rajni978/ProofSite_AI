import { apiRequest } from "./api";
import type {
  WorkersQuery,
  WorkersResponse,
} from "@/types/workers";

export interface WorkerAssignedProject {
  id: string;
  name: string;
  siteAddress: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  geofenceRadius: number;
  startDate: string;
  endDate: string;
  status: string;
}

interface WorkerAssignedProjectsResponse {
  projects: WorkerAssignedProject[];
}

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

export async function getMyAssignedProjects(): Promise<WorkerAssignedProject[]> {
  const response = await apiRequest<WorkerAssignedProjectsResponse>(
    "/api/workers/me/projects",
    {
      method: "GET",
    },
  );

  return response.projects;
}