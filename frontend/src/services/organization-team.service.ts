import { apiRequest } from "./api";

export interface OrganizationTeamMember {
  id: string;
  fullName: string;
  email: string;
  role: "SUBCONTRACTOR" | "SUPERVISOR" | "WORKER";
  status: "ACTIVE" | "DISABLED";
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationTeamResponse {
  members: OrganizationTeamMember[];
  summary: {
    total: number;
    active: number;
    disabled: number;
  };
}

export interface OrganizationTeamFilters {
  search?: string;
  role?: OrganizationTeamMember["role"] | "ALL";
  status?: OrganizationTeamMember["status"] | "ALL";
}

export async function getOrganizationTeam(
  filters: OrganizationTeamFilters = {},
): Promise<OrganizationTeamResponse> {
  const params = new URLSearchParams();
  const search = filters.search?.trim();
  if (search) params.set("q", search);
  if (filters.role && filters.role !== "ALL") params.set("role", filters.role);
  if (filters.status && filters.status !== "ALL") params.set("status", filters.status);
  const query = params.size > 0 ? `?${params.toString()}` : "";

  return apiRequest<OrganizationTeamResponse>(
    `/api/organization/team${query}`,
  );
}
