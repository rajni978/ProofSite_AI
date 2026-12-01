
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
