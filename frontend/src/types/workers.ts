export type WorkerStatus = "ACTIVE" | "DISABLED";

export interface Worker {
  id: string;
  fullName: string;
  email: string;
  status: WorkerStatus;
  createdAt: string;
  updatedAt: string;
}

export interface WorkersSummary {
  total: number;
  active: number;
  disabled: number;
}

export interface WorkersResponse {
  workers: Worker[];
  summary: WorkersSummary;
}

export interface WorkersQuery {
  q?: string;
  status?: WorkerStatus;
}
