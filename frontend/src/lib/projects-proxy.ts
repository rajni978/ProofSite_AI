import type { Project } from "@/types/projects";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  authError,
  getApiBaseUrl,
  getBackendProjectsUrl,
  isSameOriginRequest,
  readJson,
} from "@/lib/auth-proxy";

type ProjectsEndpoint = "list" | "create";
type ProjectsMethod = "GET" | "POST";

export async function proxyProjectsRequest(
  request: Request,
  endpoint: ProjectsEndpoint,
  method: ProjectsMethod,
): Promise<NextResponse> {
  if (method !== "GET" && !isSameOriginRequest(request)) {
    return authError(403, "Request origin could not be verified");
  }

  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return authError(401, "Authentication is required");

  const backendUrl = getBackendProjectsUrl(endpoint);
  if (!backendUrl) return authError(503, "Projects service is not configured");

  let body: string | undefined;
  if (method !== "GET") {
    try {
      body = await request.text();
    } catch {
      return authError(400, "A valid JSON request body is required");
    }
  }

  let backendResponse: Response;
  try {
    backendResponse = await fetch(backendUrl, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/json",
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body } : {}),
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return authError(502, "Unable to reach the projects service");
  }

  const payload = await readJson(backendResponse);
  if (payload === null) {
    return authError(502, "Projects service returned an invalid response");
  }

  return NextResponse.json(payload, { status: backendResponse.status });
}

export function getBackendProjectUrl(projectId: string): string | null {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return null;
  return new URL(`${baseUrl.pathname}/projects/${encodeURIComponent(projectId)}`, baseUrl).toString();
}

type ProjectMethod = "GET" | "PATCH";

export async function proxyProjectRequest(
  request: Request,
  projectId: string,
  method: ProjectMethod,
): Promise<NextResponse> {
  if (method !== "GET" && !isSameOriginRequest(request)) {
    return authError(403, "Request origin could not be verified");
  }

  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return authError(401, "Authentication is required");

  const backendUrl = getBackendProjectUrl(projectId);
  if (!backendUrl) return authError(503, "Projects service is not configured");

  let body: string | undefined;
  if (method !== "GET") {
    try {
      body = await request.text();
    } catch {
      return authError(400, "A valid JSON request body is required");
    }
  }

  let backendResponse: Response;
  try {
    backendResponse = await fetch(backendUrl, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/json",
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body } : {}),
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return authError(502, "Unable to reach the projects service");
  }

  const payload = await readJson(backendResponse);
  if (payload === null) {
    return authError(502, "Projects service returned an invalid response");
  }

  return NextResponse.json(payload, { status: backendResponse.status });
}

export async function getServerProject(
  projectId: string,
): Promise<{ project: Project }> {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    throw new Error("Authentication is required");
  }

  const backendUrl = getBackendProjectUrl(projectId);

  if (!backendUrl) {
    throw new Error("Projects service is not configured");
  }

  const response = await fetch(backendUrl, {
    method: "GET",
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/json",
    },
    cache: "no-store",
  });

  const payload = await readJson(response);

  if (!response.ok || payload === null) {
    throw new Error(`Unable to fetch project. Status: ${response.status}`);
  }

  return payload as { project: Project };
}

type ProjectAssignmentMethod = "GET" | "POST" | "DELETE";

async function proxyProjectRelatedRequest(
  request: Request | undefined,
  backendUrl: string | null,
  method: ProjectAssignmentMethod,
): Promise<NextResponse> {
  if (!backendUrl) {
    return authError(503, "Projects service is not configured");
  }

  if (
    method !== "GET" &&
    (!request || !isSameOriginRequest(request))
  ) {
    return authError(403, "Request origin could not be verified");
  }

  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return authError(401, "Authentication is required");
  }

  let body: string | undefined;

  if (method === "POST" && request) {
    try {
      body = await request.text();
    } catch {
      return authError(400, "A valid JSON request body is required");
    }
  }

  let backendResponse: Response;

  try {
    backendResponse = await fetch(backendUrl, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/json",
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body } : {}),
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return authError(502, "Unable to reach the projects service");
  }

  const payload = await readJson(backendResponse);

  if (payload === null) {
    return authError(502, "Projects service returned an invalid response");
  }

  return NextResponse.json(payload, {
    status: backendResponse.status,
  });
}

export function proxyProjectAssignmentsRequest(
  request: Request,
  projectId: string,
  method: ProjectAssignmentMethod,
  assignmentId?: string,
): Promise<NextResponse> {
  const projectUrl = getBackendProjectUrl(projectId);

  const backendUrl = projectUrl
    ? `${projectUrl}/assignments${
        assignmentId ? `/${encodeURIComponent(assignmentId)}` : ""
      }`
    : null;

  return proxyProjectRelatedRequest(request, backendUrl, method);
}

export function proxySubcontractorsRequest(): Promise<NextResponse> {
  return proxyProjectRelatedRequest(
    undefined,
    getBackendProjectUrl("subcontractors"),
    "GET",
  );
}