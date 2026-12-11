import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  authError,
  getApiBaseUrl,
  isSameOriginRequest,
  readJson,
} from "@/lib/auth-proxy";

type Method = "GET" | "POST" | "PATCH" | "DELETE";

function getBackendUrl(milestoneId?: string): string | null {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return null;

  const path = `${baseUrl.pathname}/milestones${
    milestoneId ? `/${encodeURIComponent(milestoneId)}` : ""
  }`;

  return new URL(path, baseUrl).toString();
}

export async function proxyMilestoneRequest(
  request: Request,
  method: Method,
  milestoneId?: string,
): Promise<NextResponse> {
  if (method !== "GET" && !isSameOriginRequest(request)) {
    return authError(403, "Request origin could not be verified");
  }

  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return authError(401, "Authentication is required");

  const backendUrl = getBackendUrl(milestoneId);
  if (!backendUrl) return authError(503, "Milestones service is not configured");

  let body: string | undefined;

  if (method !== "GET" && method !== "DELETE") {
    try {
      body = await request.text();
    } catch {
      return authError(400, "A valid JSON request body is required");
    }
  }

  let response: Response;

  try {
    response = await fetch(backendUrl, {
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
    return authError(502, "Unable to reach the milestones service");
  }

  const payload = await readJson(response);
  if (payload === null) {
    return authError(502, "Milestones service returned an invalid response");
  }

  return NextResponse.json(payload, { status: response.status });
}
