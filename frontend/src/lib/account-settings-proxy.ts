import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  authError,
  getApiBaseUrl,
  isSameOriginRequest,
  readJson,
} from "@/lib/auth-proxy";

export async function proxyAccountSettingsRequest(
  request: Request,
  endpoint: "account" | "password" = "account",
): Promise<NextResponse> {
  if (request.method !== "GET" && !isSameOriginRequest(request)) {
    return authError(403, "Request origin could not be verified");
  }

  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;

  if (!token) return authError(401, "Authentication is required");

  const baseUrl = getApiBaseUrl();

  if (!baseUrl) {
    return authError(503, "Account settings service is not configured");
  }

  const backendUrl = new URL(
    `${baseUrl.pathname}/settings/${endpoint}`,
    baseUrl,
  ).toString();

  let response: Response;

  try {
    response = await fetch(backendUrl, {
      method: request.method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/json",
        ...(request.method !== "GET"
          ? { "content-type": "application/json" }
          : {}),
      },
      ...(request.method !== "GET" ? { body: await request.text() } : {}),
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return authError(502, "Unable to reach the account settings service");
  }

  const payload = await readJson(response);

  if (payload === null) {
    return authError(502, "Account settings service returned an invalid response");
  }

  return NextResponse.json(payload, { status: response.status });
}
