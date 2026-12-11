import type { RequestHandler } from "express";
import { User, type UserRole, type UserStatus } from "../models/user.model";
import { ApiError } from "../utils/api-error";

const TEAM_ROLES: UserRole[] = ["SUBCONTRACTOR", "SUPERVISOR", "WORKER"];

export const listOrganizationTeam: RequestHandler = async (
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

  const q = typeof request.query.q === "string" ? request.query.q.trim() : "";
  const rawStatus = typeof request.query.status === "string"
    ? request.query.status.toUpperCase()
    : "";
  const rawRole = typeof request.query.role === "string"
    ? request.query.role.toUpperCase()
    : "";

  if (rawStatus && !["ACTIVE", "DISABLED"].includes(rawStatus)) {
    throw new ApiError(400, "Invalid team member status filter");
  }
  if (rawRole && !TEAM_ROLES.includes(rawRole as UserRole)) {
    throw new ApiError(400, "Invalid team member role filter");
  }

  const status = rawStatus ? rawStatus as UserStatus : undefined;
  const role = rawRole ? rawRole as UserRole : undefined;
  const escapedQuery = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const filter = {
    organizationId: admin.organizationId,
    role: role ?? { $in: TEAM_ROLES },
    ...(status ? { status } : {}),
    ...(q
      ? {
          $or: [
            { fullName: { $regex: escapedQuery, $options: "i" } },
            { email: { $regex: escapedQuery, $options: "i" } },
          ],
        }
      : {}),
  };

  const [members, total, active, disabled] = await Promise.all([
    User.find(filter)
      .select("_id fullName email role status createdAt updatedAt")
      .sort({ createdAt: -1 })
      .exec(),

    User.countDocuments({
      organizationId: admin.organizationId,
      role: { $in: TEAM_ROLES },
    }),

    User.countDocuments({
      organizationId: admin.organizationId,
      role: { $in: TEAM_ROLES },
      status: "ACTIVE",
    }),

    User.countDocuments({
      organizationId: admin.organizationId,
      role: { $in: TEAM_ROLES },
      status: "DISABLED",
    }),
  ]);

  response.status(200).json({
    members: members.map((member) => ({
      id: member._id.toString(),
      fullName: member.fullName,
      email: member.email,
      role: member.role,
      status: member.status,
      createdAt: member.createdAt.toISOString(),
      updatedAt: member.updatedAt.toISOString(),
    })),
    summary: { total, active, disabled },
  });
};
