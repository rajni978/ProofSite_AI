
import type { RequestHandler } from "express";
import { randomBytes, createHash } from "crypto";
import { startSession, Types } from "mongoose";

import { User } from "../models/user.model";
import {
  OrganizationInvitation,
  type InvitableRole,
} from "../models/organization-invitation.model";
import { ApiError } from "../utils/api-error";
import { signAuthToken } from "../utils/jwt";
import { sendInvitationEmail } from "../services/email.service";

type AcceptedUser = {
  id: string;
  fullName: string;
  email: string;
  role: InvitableRole;
  status: "ACTIVE";
  organizationId: string;
  subcontractorId: string | null;
  onboardingStatus: "NOT_REQUIRED";
  createdAt: string;
  updatedAt: string;
};

// Admin invites Subcontractors.
// Subcontractors invite Workers.
export const createInvitation: RequestHandler = async (
  request,
  response,
) => {
  const authUser = request.authUser;

  if (!authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const { fullName, email, role } = request.body ?? {};

  // Validate inviter and invitation role.
  let inviter;
  let subcontractorId = null;

  if (authUser.role === "ADMIN") {
    if (role !== "SUBCONTRACTOR") {
      throw new ApiError(
        403,
        "Admins can only invite subcontractors",
      );
    }

    inviter = await User.findOne({
      _id: authUser.userId,
      role: "ADMIN",
      status: "ACTIVE",
    });

    if (!inviter || !inviter.organizationId) {
      throw new ApiError(403, "Admin organization not found");
    }
  } else if (authUser.role === "SUBCONTRACTOR") {
    if (role !== "WORKER") {
      throw new ApiError(
        403,
        "Subcontractors can only invite workers",
      );
    }

    inviter = await User.findOne({
      _id: authUser.userId,
      role: "SUBCONTRACTOR",
      status: "ACTIVE",
    });

    if (!inviter || !inviter.organizationId) {
      throw new ApiError(
        403,
        "Active subcontractor organization not found",
      );
    }

    subcontractorId = inviter._id;
  } else {
    throw new ApiError(
      403,
      "You do not have permission to create invitations",
    );
  }

  // Validate name.
  if (
    typeof fullName !== "string" ||
    fullName.trim().length < 2 ||
    fullName.trim().length > 100
  ) {
    throw new ApiError(400, "A valid full name is required");
  }

  // Validate email.
  if (typeof email !== "string") {
    throw new ApiError(400, "A valid email is required");
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (
    normalizedEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  ) {
    throw new ApiError(400, "A valid email is required");
  }

  // Check whether the user already exists.
  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    throw new ApiError(
      409,
      "An account with this email already exists",
    );
  }

  // Check for an existing pending invitation in this organization.
  const existingInvitation = await OrganizationInvitation.findOne({
    organizationId: inviter.organizationId,
    email: normalizedEmail,
    status: "PENDING",
    expiresAt: { $gt: new Date() },
  });

  if (existingInvitation) {
    throw new ApiError(
      409,
      "A pending invitation already exists for this email",
    );
  }

  // Generate a secure invitation token.
  const rawToken = randomBytes(32).toString("hex");

  const tokenHash = createHash("sha256")
    .update(rawToken)
    .digest("hex");

  // Save invitation.
  const invitation = await OrganizationInvitation.create({
    organizationId: inviter.organizationId,
    fullName: fullName.trim(),
    email: normalizedEmail,
    role: role as InvitableRole,
    invitedBy: inviter._id,
    subcontractorId,
    tokenHash,
    status: "PENDING",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  // Build invitation link.
  const frontendUrl = (
    process.env.FRONTEND_URL ?? "http://localhost:3000"
  ).replace(/\/+$/, "");

  const invitationLink =
    `${frontendUrl}/accept-invitation?token=${encodeURIComponent(rawToken)}`;

  // Send role-specific invitation email.
  const emailDelivery = await sendInvitationEmail({
    fullName: invitation.fullName,
    email: invitation.email,
    role: invitation.role,
    invitationLink,
    expiresAt: invitation.expiresAt,
  });

  response.status(201).json({
    message: "Invitation created successfully",
    invitation: {
      id: invitation.id,
      fullName: invitation.fullName,
      email: invitation.email,
      role: invitation.role,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      invitationToken: rawToken,
    },
    emailDelivery,
  });
};

// Invited Subcontractor or Worker accepts the invitation.
export const acceptInvitation: RequestHandler = async (
  request,
  response,
) => {
  const { token, password } = request.body ?? {};

  // Validate token.
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token)
  ) {
    throw new ApiError(
      400,
      "A valid invitation token is required",
    );
  }

  // Validate password.
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new ApiError(
      400,
      "Password must be at least 8 characters and at most 72 bytes",
    );
  }

  // Hash token to find the stored invitation.
  const tokenHash = createHash("sha256")
    .update(token)
    .digest("hex");

  const session = await startSession();

  let acceptedUser: AcceptedUser | null = null;

  try {
    await session.withTransaction(async () => {
      const invitation = await OrganizationInvitation.findOne({
        tokenHash,
      })
        .select("+tokenHash")
        .session(session);

      if (!invitation) {
        throw new ApiError(
          404,
          "Invitation not found or invalid",
        );
      }

      if (invitation.status !== "PENDING") {
        throw new ApiError(
          409,
          "This invitation has already been used or revoked",
        );
      }

      if (invitation.expiresAt <= new Date()) {
        throw new ApiError(
          410,
          "This invitation has expired",
        );
      }

      // Ensure the email has not already been registered.
      const existingUser = await User.findOne({
        email: invitation.email,
      }).session(session);

      if (existingUser) {
        throw new ApiError(
          409,
          "An account with this email already exists",
        );
      }

      // Workers must have a valid active Subcontractor.
      let workerSubcontractorId = null;

      if (invitation.role === "WORKER") {
        if (!invitation.subcontractorId) {
          throw new ApiError(
            400,
            "This worker invitation has no associated subcontractor",
          );
        }

        const subcontractor = await User.findOne({
          _id: invitation.subcontractorId,
          role: "SUBCONTRACTOR",
          status: "ACTIVE",
          organizationId: invitation.organizationId,
        }).session(session);

        if (!subcontractor) {
          throw new ApiError(
            403,
            "The inviting subcontractor is no longer active",
          );
        }

        workerSubcontractorId = subcontractor._id;
      }

      // Create the invited account.
      const user = new User({
        fullName: invitation.fullName,
        email: invitation.email,
        password,
        role: invitation.role,
        status: "ACTIVE",
        organizationId: invitation.organizationId,
        subcontractorId: workerSubcontractorId,
        onboardingStatus: "NOT_REQUIRED",
      });

      // User model automatically hashes the password.
      await user.save({ session });

      // Mark invitation as accepted.
      const updatedInvitation =
        await OrganizationInvitation.updateOne(
          {
            _id: invitation._id,
            status: "PENDING",
            expiresAt: { $gt: new Date() },
          },
          {
            $set: {
              status: "ACCEPTED",
              acceptedAt: new Date(),
            },
          },
          { session },
        );

      if (updatedInvitation.modifiedCount !== 1) {
        throw new ApiError(
          409,
          "This invitation is no longer available",
        );
      }

      // Prepare the accepted user response.
      acceptedUser = {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: invitation.role,
        status: "ACTIVE",
        organizationId: invitation.organizationId.toString(),
        subcontractorId: workerSubcontractorId
          ? workerSubcontractorId.toString()
          : null,
        onboardingStatus: "NOT_REQUIRED",
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      };
    });
  } finally {
    await session.endSession();
  }
const result = acceptedUser as AcceptedUser | null;

  if (!result) {
    throw new ApiError(
      500,
      "Unable to complete invitation acceptance",
    );
  }

  response.status(201).json({
    message: "Invitation accepted successfully",
    user: result,
    token: signAuthToken(result.id),
  });
};


export const listOrganizationInvitations: RequestHandler = async (
  request,
  response,
) => {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const admin = await User.findOne({
    _id: request.authUser.userId,
    role: "ADMIN",
    status: "ACTIVE",
  }).select("_id organizationId");

  if (!admin?.organizationId) {
    throw new ApiError(403, "Admin organization not found");
  }

  const invitations = await OrganizationInvitation.find({
    organizationId: admin.organizationId,
  })
    .select("_id fullName email role status expiresAt acceptedAt createdAt")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const now = new Date();

  const formattedInvitations = invitations.map((invitation) => {
    const effectiveStatus =
      invitation.status === "PENDING" && invitation.expiresAt <= now
        ? "EXPIRED"
        : invitation.status;

    return {
      id: invitation._id.toString(),
      fullName: invitation.fullName,
      email: invitation.email,
      role: invitation.role,
      status: effectiveStatus,
      expiresAt: invitation.expiresAt.toISOString(),
      acceptedAt: invitation.acceptedAt?.toISOString() ?? null,
      createdAt: invitation.createdAt.toISOString(),
    };
  });

  response.status(200).json({
    invitations: formattedInvitations,
    summary: {
      total: formattedInvitations.length,
      pending: formattedInvitations.filter((item) => item.status === "PENDING").length,
      accepted: formattedInvitations.filter((item) => item.status === "ACCEPTED").length,
      expired: formattedInvitations.filter((item) => item.status === "EXPIRED").length,
      revoked: formattedInvitations.filter((item) => item.status === "REVOKED").length,
    },
  });
};

export const revokeOrganizationInvitation: RequestHandler = async (
  request,
  response,
) => {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const rawInvitationId = request.params.invitationId;
  const invitationId = Array.isArray(rawInvitationId)
    ? rawInvitationId[0]
    : rawInvitationId;

  if (!Types.ObjectId.isValid(invitationId)) {
    throw new ApiError(400, "Invalid invitation ID");
  }

  const admin = await User.findOne({
    _id: request.authUser.userId,
    role: "ADMIN",
    status: "ACTIVE",
  }).select("_id organizationId");

  if (!admin?.organizationId) {
    throw new ApiError(403, "Admin organization not found");
  }

  const invitation = await OrganizationInvitation.findOne({
    _id: invitationId,
    organizationId: admin.organizationId,
  });

  if (!invitation) {
    throw new ApiError(404, "Invitation not found");
  }

  if (invitation.status !== "PENDING") {
    throw new ApiError(409, "Only pending invitations can be revoked");
  }

  if (invitation.expiresAt <= new Date()) {
    throw new ApiError(409, "This invitation has already expired");
  }

  invitation.status = "REVOKED";
  await invitation.save();

  response.status(200).json({
    message: "Invitation revoked successfully",
    invitation: {
      id: invitation.id,
      status: invitation.status,
    },
  });
};
