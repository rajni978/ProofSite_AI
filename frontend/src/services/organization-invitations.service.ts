
import { apiRequest } from "./api";

export type InvitationRole = "SUBCONTRACTOR" | "WORKER";

export interface CreateInvitationInput {
  fullName: string;
  email: string;
  role: InvitationRole;
}

export interface CreateInvitationResponse {
  message: string;
  emailDelivery: {
    sent: boolean;
    reason?: string;
  };
  invitation: {
    id: string;
    fullName: string;
    email: string;
    role: InvitationRole;
    status: "PENDING";
    expiresAt: string;
    invitationToken: string;
  };
}

export async function createOrganizationInvitation(
  input: CreateInvitationInput,
): Promise<CreateInvitationResponse> {
  return apiRequest<CreateInvitationResponse>(
    "/api/organization-invitations",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export interface AcceptInvitationInput {
  token: string;
  password: string;
}

export interface AcceptInvitationResponse {
  message: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    role: InvitationRole;
    status: "ACTIVE";
    organizationId: string;
    subcontractorId: string | null;
    onboardingStatus:
      | "NOT_REQUIRED"
      | "NOT_STARTED"
      | "IN_PROGRESS"
      | "COMPLETED";
    createdAt: string;
    updatedAt: string;
  };
  token: string;
}

export async function acceptOrganizationInvitation(
  input: AcceptInvitationInput,
): Promise<AcceptInvitationResponse> {
  return apiRequest<AcceptInvitationResponse>(
    "/api/organization-invitations/accept",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export type InvitationStatus = "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";

export interface OrganizationInvitationItem {
  id: string;
  fullName: string;
  email: string;
  role: InvitationRole;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
}

export interface OrganizationInvitationsResponse {
  invitations: OrganizationInvitationItem[];
  summary: {
    total: number;
    pending: number;
    accepted: number;
    expired: number;
    revoked: number;
  };
}

export async function listOrganizationInvitations(): Promise<OrganizationInvitationsResponse> {
  return apiRequest<OrganizationInvitationsResponse>(
    "/api/organization-invitations",
  );
}

export async function revokeOrganizationInvitation(
  invitationId: string,
): Promise<{ message: string; invitation: { id: string; status: "REVOKED" } }> {
  return apiRequest(
    `/api/organization-invitations/${encodeURIComponent(invitationId)}/revoke`,
    { method: "PATCH" },
  );
}
