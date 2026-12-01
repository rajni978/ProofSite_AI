import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  authError,
  getApiBaseUrl,
  readJson,
} from "@/lib/auth-proxy";

export async function proxyWorkersRequest(
  request: Request,
): Promise<NextResponse> {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return authError(401, "Authentication is required");
  }

  const baseUrl = getApiBaseUrl();

  if (!baseUrl) {
    return authError(503, "Workers service is not configured");
  }

  const requestUrl = new URL(request.url);
  const backendUrl = new URL(
    `${baseUrl.pathname.replace(/\/$/, "")}/workers${requestUrl.search}`,
    baseUrl,
  );

  let backendResponse: Response;

  try {
    backendResponse = await fetch(backendUrl, {
      method: "GET",
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/json",
      },
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return authError(502, "Unable to reach the workers service");
  }

  const payload = await readJson(backendResponse);

  if (payload === null) {
    return authError(502, "Workers service returned an invalid response");
  }

  return NextResponse.json(payload, {
    status: backendResponse.status,
  });
}
