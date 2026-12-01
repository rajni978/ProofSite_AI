
import type { RequestHandler } from "express";
import { randomBytes, createHash } from "crypto";
import { startSession } from "mongoose";

import { User } from "../models/user.model";
import { OrganizationInvitation } from "../models/organization-invitation.model";
import { ApiError } from "../utils/api-error";
import { signAuthToken } from "../utils/jwt";
import { sendInvitationEmail } from "../services/email.service";

type AcceptedUser = {
  id: string;
  fullName: string;
  email: string;
  role: "SUBCONTRACTOR";
  status: "ACTIVE";
  organizationId: string;
  onboardingStatus: "NOT_REQUIRED";
  createdAt: string;
  updatedAt: string;
};

// ADMIN creates a subcontractor invitation
export const createInvitation: RequestHandler = async (
  request,
  response,
) => {
  const authUser = request.authUser;

  if (!authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const admin = await User.findOne({
    _id: authUser.userId,
    role: "ADMIN",
    status: "ACTIVE",
  });

  if (!admin || !admin.organizationId) {
    throw new ApiError(403, "Admin organization not found");
  }

  const { fullName, email, role } = request.body;

  // Validate name
  if (
    typeof fullName !== "string" ||
    fullName.trim().length < 2 ||
    fullName.trim().length > 100
  ) {
    throw new ApiError(400, "A valid full name is required");
  }

  // Validate email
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

  // Only subcontractor invitations are supported currently
  if (role !== "SUBCONTRACTOR") {
    throw new ApiError(
      400,
      "Only subcontractor invitations are supported currently",
    );
  }

  // Check whether the user already exists
  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    throw new ApiError(
      409,
      "An account with this email already exists",
    );
  }

  // Check for an existing pending invitation
  const existingInvitation = await OrganizationInvitation.findOne({
    organizationId: admin.organizationId,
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

  // Generate a secure invitation token
  const rawToken = randomBytes(32).toString("hex");

  const tokenHash = createHash("sha256")
    .update(rawToken)
    .digest("hex");

  // Save invitation
  const invitation = await OrganizationInvitation.create({
    organizationId: admin.organizationId,
    fullName: fullName.trim(),
    email: normalizedEmail,
    role: "SUBCONTRACTOR",
    invitedBy: admin._id,
    subcontractorId: null,
    tokenHash,
    status: "PENDING",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  // Build the invitation link and send it to the subcontractor.
  const frontendUrl = (
    process.env.FRONTEND_URL ?? "http://localhost:3000"
  ).replace(/\/+$/, "");

  const invitationLink =
    `${frontendUrl}/accept-invitation?token=${encodeURIComponent(rawToken)}`;

  const emailDelivery = await sendInvitationEmail({
    fullName: invitation.fullName,
    email: invitation.email,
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

// Invited subcontractor accepts the invitation
export const acceptInvitation: RequestHandler = async (
  request,
  response,
) => {
  const { token, password } = request.body ?? {};

  // Validate token
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token)
  ) {
    throw new ApiError(
      400,
      "A valid invitation token is required",
    );
  }

  // Validate password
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

  // Hash token to find the stored invitation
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

      // Ensure the email has not already been registered
      const existingUser = await User.findOne({
        email: invitation.email,
      }).session(session);

      if (existingUser) {
        throw new ApiError(
          409,
          "An account with this email already exists",
        );
      }

      // Create the subcontractor account
      const user = new User({
        fullName: invitation.fullName,
        email: invitation.email,
        password,
        role: invitation.role,
        status: "ACTIVE",
        organizationId: invitation.organizationId,
        onboardingStatus: "NOT_REQUIRED",
      });

      // User model automatically hashes the password
      await user.save({ session });

      // Mark invitation as accepted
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

      // Prepare the user response
      acceptedUser = {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: "SUBCONTRACTOR",
        status: "ACTIVE",
        organizationId: invitation.organizationId.toString(),
        onboardingStatus: "NOT_REQUIRED",
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      };
    });
  } finally {
    await session.endSession();
  }

  // Read the transaction result after it completes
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
