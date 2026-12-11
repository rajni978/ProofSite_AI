
export interface AttendanceLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
  distanceFromSite?: number;
}

export interface AttendanceProject {
  _id?: string;
  id?: string;
  name: string;
  siteAddress?: string;
}

export interface AttendanceWorker {
  _id?: string;
  id?: string;
  fullName: string;
  email: string;
}

export interface AttendanceRecord {
  id: string;
  project: AttendanceProject;
  worker?: AttendanceWorker;
  workDate: string;
  checkInAt: string;
  checkInLocation: AttendanceLocation;
  checkOutAt: string | null;
  checkOutLocation: AttendanceLocation | null;
  geofenceRadius: number;
  status: "CHECKED_IN" | "CHECKED_OUT";
}

interface AttendanceResponse {
  attendance: AttendanceRecord[];
}

interface AttendanceActionResponse {
  message?: string;
  attendance?: AttendanceRecord;
}

async function attendanceRequest<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      accept: "application/json",
      ...(options?.body ? { "content-type": "application/json" } : {}),
      ...options?.headers,
    },
  });

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to process attendance request",
    );
  }

  return payload as T;
}

export async function getMyAttendance(): Promise<AttendanceRecord[]> {
  const response = await attendanceRequest<AttendanceResponse>(
    "/api/attendance/me",
  );

  return response.attendance;
}

export async function getAttendanceRecords(
  filters?: { projectId?: string; workDate?: string },
): Promise<AttendanceRecord[]> {
  const params = new URLSearchParams();

  if (filters?.projectId) params.set("projectId", filters.projectId);
  if (filters?.workDate) params.set("workDate", filters.workDate);

  const query = params.toString();

  const response = await attendanceRequest<AttendanceResponse>(
    `/api/attendance${query ? `?${query}` : ""}`,
  );

  return response.attendance;
}

export async function checkIn(
  projectId: string,
  location: AttendanceLocation,
): Promise<AttendanceActionResponse> {
  return attendanceRequest<AttendanceActionResponse>("/api/attendance", {
    method: "POST",
    body: JSON.stringify({ projectId, ...location }),
  });
}

export async function checkOut(
  projectId: string,
  location: AttendanceLocation,
): Promise<AttendanceActionResponse> {
  return attendanceRequest<AttendanceActionResponse>(
    "/api/attendance/check-out",
    {
      method: "POST",
      body: JSON.stringify({ projectId, ...location }),
    },
  );
}
