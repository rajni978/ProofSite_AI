import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  authError,
  getApiBaseUrl,
  isSameOriginRequest,
  readJson,
} from "@/lib/auth-proxy";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ invitationId: string }> },
) {
  if (!isSameOriginRequest(request)) {
    return authError(403, "Request origin could not be verified");
  }

  const { invitationId } = await context.params;

  if (!/^[a-f\\d]{24}$/i.test(invitationId)) {
    return authError(400, "Invalid invitation ID");
  }

  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return authError(401, "Authentication is required");

  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return authError(503, "Invitation service is not configured");

  const backendUrl = new URL(
    `${baseUrl.pathname.replace(/\/$/, "")}/organization-invitations/${invitationId}/revoke`,
    baseUrl,
  );

  let backendResponse: Response;

  try {
    backendResponse = await fetch(backendUrl, {
      method: "PATCH",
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

  return NextResponse.json(payload, { status: backendResponse.status });
}
