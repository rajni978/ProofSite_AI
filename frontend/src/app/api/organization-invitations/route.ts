import { cookies } from "next/headers";


import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  authError,
  getApiBaseUrl,
  isSameOriginRequest,
  readJson,
} from "@/lib/auth-proxy";

export async function POST(request: Request) {
  // Verify the request comes from our frontend.
  if (!isSameOriginRequest(request)) {
    return authError(403, "Request origin could not be verified");
  }

  // Read the Admin's HTTP-only session cookie.
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return authError(401, "Authentication is required");
  }

  // Get the backend URL.
  const baseUrl = getApiBaseUrl();

  if (!baseUrl) {
    return authError(503, "Invitation service is not configured");
  }

  const backendUrl = new URL(
    `${baseUrl.pathname}/organization-invitations`,
    baseUrl,
  );

  let body: string;

  try {
    body = await request.text();
  } catch {
    return authError(400, "A valid request body is required");
  }

  let backendResponse: Response;

  try {
    backendResponse = await fetch(backendUrl, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body,
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return authError(502, "Unable to reach the invitation service");
  }

  const payload = await readJson(backendResponse);

  if (payload === null) {
    return authError(502, "Invitation service returned an invalid response");
  }

  return NextResponse.json(payload, {
    status: backendResponse.status,
  });
}

export async function GET(request: Request) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return authError(401, "Authentication is required");
  }

  const baseUrl = getApiBaseUrl();

  if (!baseUrl) {
    return authError(503, "Invitation service is not configured");
  }

  const requestUrl = new URL(request.url);
  const backendUrl = new URL(
    `${baseUrl.pathname.replace(/\/$/, "")}/organization-invitations${requestUrl.search}`,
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
    return authError(502, "Unable to reach the invitation service");
  }

  const payload = await readJson(backendResponse);

  if (payload === null) {
    return authError(502, "Invitation service returned an invalid response");
  }

  return NextResponse.json(payload, {
    status: backendResponse.status,
  });
}
