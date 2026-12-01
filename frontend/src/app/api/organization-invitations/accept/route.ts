
import { NextResponse } from "next/server";
import {
  authError,
  getApiBaseUrl,
  isSameOriginRequest,
  parseAuthUser,
  readJson,
  setAuthCookie,
} from "@/lib/auth-proxy";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return authError(403, "Request origin could not be verified");
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return authError(400, "A valid JSON request body is required");
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("token" in body) ||
    !("password" in body) ||
    typeof body.token !== "string" ||
    typeof body.password !== "string"
  ) {
    return authError(400, "Invitation token and password are required");
  }

  const baseUrl = getApiBaseUrl();

  if (!baseUrl) {
    return authError(503, "Invitation service is not configured");
  }

  const backendUrl = new URL(
    `${baseUrl.pathname}/organization-invitations/accept`,
    baseUrl,
  );

  let backendResponse: Response;

  try {
    backendResponse = await fetch(backendUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        token: body.token,
        password: body.password,
      }),
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return authError(502, "Unable to reach the invitation service");
  }

  const payload = await readJson(backendResponse);

  if (!backendResponse.ok) {
    if (payload === null) {
      return authError(502, "Invitation service returned an invalid response");
    }

    return NextResponse.json(payload, {
      status: backendResponse.status,
    });
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("user" in payload) ||
    !("token" in payload)
  ) {
    return authError(502, "Invitation service returned an invalid response");
  }

  const user = parseAuthUser(payload.user);
  const token = payload.token;

  if (
    !user ||
    (user.role !== "SUBCONTRACTOR" && user.role !== "WORKER") ||
    user.status !== "ACTIVE" ||
    typeof user.organizationId !== "string" ||
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 4096
  ) {
    return authError(
      502,
      "Invitation service returned an invalid account response",
    );
  }

  // Workers must be linked to a Subcontractor.
  if (user.role === "WORKER" && !user.subcontractorId) {
    return authError(
      502,
      "Worker account is missing its subcontractor relationship",
    );
  }

  // Subcontractors should not have a parent subcontractor.
  if (user.role === "SUBCONTRACTOR" && user.subcontractorId !== null) {
    return authError(
      502,
      "Invalid subcontractor account relationship",
    );
  }

  const response = NextResponse.json(
    {
      message: "Invitation accepted successfully",
      user,
    },
    { status: backendResponse.status },
  );

  setAuthCookie(response, token);

  return response;
}
