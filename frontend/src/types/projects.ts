export type ProjectStatus =
  | "PLANNING"
  | "ACTIVE"
  | "ON_HOLD"
  | "COMPLETED"
  | "ARCHIVED";

export interface Project {
  id: string;
  organizationId: string;
  name: string;
  siteAddress: string;
  location: string;
  latitude?: number;
  longitude?: number;
  geofenceRadius: number;
  startDate: string;
  endDate: string;
  status: ProjectStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectRequest {
  name: string;
  siteAddress: string;
  location: string;
  latitude?: number;
  longitude?: number;
  geofenceRadius?: number;
  startDate: string;
  endDate: string;
  status?: ProjectStatus;
}

export interface ProjectsResponse {
  projects: Project[];
}

export interface CreateProjectResponse {
  project: Project;
}

export interface UpdateProjectRequest {
  name?: string;
  siteAddress?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  geofenceRadius?: number;
  startDate?: string;
  endDate?: string;
  status?: ProjectStatus;
}

export interface UpdateProjectResponse {
  project: Project;
}