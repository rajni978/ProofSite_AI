export type MilestoneStatus =
  | "PLANNED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "DELAYED";

export interface Milestone {
  id: string;
  projectId: string;
  title: string;
  description?: string;
  dueDate: string;
  progress: number;
  status: MilestoneStatus;
  createdAt?: string;
}

export interface MilestonesResponse {
  milestones: Milestone[];
}

export interface CreateMilestoneInput {
  projectId: string;
  title: string;
  description?: string;
  dueDate: string;
  progress?: number;
  status?: MilestoneStatus;
}
