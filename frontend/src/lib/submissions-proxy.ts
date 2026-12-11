import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  authError,
  getApiBaseUrl,
  isSameOriginRequest,
  readJson,
} from "@/lib/auth-proxy";

type SubmissionsMethod = "GET" | "PATCH";

type SubmissionsEndpoint = "list" | "detail" | "review";

export async function proxySubmissionsRequest(
  request: Request,
  endpoint: SubmissionsEndpoint,
  method: SubmissionsMethod,
  submissionId?: string,
): Promise<NextResponse> {
  if (method !== "GET" && !isSameOriginRequest(request)) {
    return authError(403, "Request origin could not be verified");
  }

  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return authError(401, "Authentication is required");
  }

  const baseUrl = getApiBaseUrl();

  if (!baseUrl) {
    return authError(503, "Submissions service is not configured");
  }

  let path = `${baseUrl.pathname}/submissions`;

  if (endpoint === "detail" || endpoint === "review") {
    if (!submissionId) {
      return authError(400, "Submission ID is required");
    }

    path += `/${encodeURIComponent(submissionId)}`;
  }

  if (endpoint === "review") {
    path += "/review";
  }

  const backendUrl = new URL(path, baseUrl);

  if (method === "GET" && endpoint === "list") {
    const queryString = new URL(request.url).search;
    backendUrl.search = queryString;
  }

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
        ...(body !== undefined
          ? { "content-type": "application/json" }
          : {}),
      },
      ...(body !== undefined ? { body } : {}),
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return authError(502, "Unable to reach the submissions service");
  }

  const payload = await readJson(backendResponse);

  if (payload === null) {
    return authError(502, "Submissions service returned an invalid response");
  }

  return NextResponse.json(payload, {
    status: backendResponse.status,
  });
}
