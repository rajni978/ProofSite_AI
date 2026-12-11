
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  authError,
  getApiBaseUrl,
  isSameOriginRequest,
  readJson,
} from "@/lib/auth-proxy";

type AttendanceMethod = "GET" | "POST";

export async function proxyAttendanceRequest(
  request: Request,
  endpoint: "me" | "list" | "check-in" | "check-out",
  method: AttendanceMethod,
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
    return authError(503, "Attendance service is not configured");
  }

  const requestUrl = new URL(request.url);

  const backendUrl = new URL(
    `${baseUrl.pathname.replace(/\/$/, "")}/attendance${
      endpoint === "list" ? "" : `/${endpoint}`
    }${method === "GET" ? requestUrl.search : ""}`,
    baseUrl,
  );

  let body: string | undefined;

  if (method === "POST") {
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
    return authError(502, "Unable to reach the attendance service");
  }

  const payload = await readJson(backendResponse);

  if (payload === null) {
    return authError(502, "Attendance service returned an invalid response");
  }

  return NextResponse.json(payload, {
    status: backendResponse.status,
  });
}
