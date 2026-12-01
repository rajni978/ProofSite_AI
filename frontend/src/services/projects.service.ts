import { apiRequest } from "./api";
import type {
  CreateProjectRequest,
  CreateProjectResponse,
  Project,
  ProjectsResponse,
  UpdateProjectRequest,
  UpdateProjectResponse,
} from "@/types/projects";

export function listProjects(): Promise<ProjectsResponse> {
  return apiRequest<ProjectsResponse>("/api/projects");
}

export function createProject(
  input: CreateProjectRequest,
): Promise<CreateProjectResponse> {
  return apiRequest<CreateProjectResponse>("/api/projects", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getProject(projectId: string): Promise<{ project: Project }> {
  return apiRequest<{ project: Project }>(`/api/projects/${projectId}`);
}

export function updateProject(
  projectId: string,
  input: UpdateProjectRequest,
): Promise<{ project: Project }> {
  return apiRequest<{ project: Project }>(`/api/projects/${projectId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}


export interface Subcontractor {
  id: string;
  fullName: string;
  email: string;
}

export interface SubcontractorsResponse {
  subcontractors: Subcontractor[];
}

export interface ProjectAssignment {
  id: string;
  projectId: string;
  subcontractorId: string;
  assignedBy: string;
  status: "ACTIVE" | "COMPLETED" | "REMOVED";
  assignedAt: string;
  removedAt: string | null;
}

export interface ProjectAssignmentsResponse {
  assignments: ProjectAssignment[];
}

export function listOrganizationSubcontractors(): Promise<SubcontractorsResponse> {
  return apiRequest<SubcontractorsResponse>(
    "/api/projects/subcontractors",
  );
}

export function listProjectAssignments(
  projectId: string,
): Promise<ProjectAssignmentsResponse> {
  return apiRequest<ProjectAssignmentsResponse>(
    `/api/projects/${projectId}/assignments`,
  );
}

export function assignSubcontractor(
  projectId: string,
  subcontractorId: string,
): Promise<{ message: string; assignment: ProjectAssignment }> {
  return apiRequest(
    `/api/projects/${projectId}/assignments`,
    {
      method: "POST",
      body: JSON.stringify({ subcontractorId }),
    },
  );
}

export function removeProjectAssignment(
  projectId: string,
  assignmentId: string,
): Promise<{
  message: string;
  assignmentId: string;
  status: "REMOVED";
}> {
  return apiRequest(
    `/api/projects/${projectId}/assignments/${assignmentId}`,
    { method: "DELETE" },
  );
}