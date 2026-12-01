
import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { User } from "../models/user.model";
import { ApiError } from "../utils/api-error";

async function getWorkerScope(
  request: Parameters<RequestHandler>[0],
): Promise<{
  organizationId: Types.ObjectId;
  subcontractorId?: Types.ObjectId;
}> {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const currentUser = await User.findById(request.authUser.userId);

  if (!currentUser || currentUser.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (currentUser.role !== "ADMIN" && currentUser.role !== "SUBCONTRACTOR") {
    throw new ApiError(403, "You do not have permission to access workers");
  }

  if (!currentUser.organizationId) {
    throw new ApiError(
      403,
      "Your account is not associated with an organization",
    );
  }

  return {
    organizationId: currentUser.organizationId,
    ...(currentUser.role === "SUBCONTRACTOR"
      ? { subcontractorId: currentUser._id }
      : {}),
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const listWorkers: RequestHandler = async (request, response) => {
  const scope = await getWorkerScope(request);

  const q =
    typeof request.query.q === "string"
      ? request.query.q.trim()
      : "";

  const requestedStatus =
    typeof request.query.status === "string"
      ? request.query.status.toUpperCase()
      : "";

  if (
    requestedStatus &&
    !["ACTIVE", "DISABLED"].includes(requestedStatus)
  ) {
    throw new ApiError(400, "Invalid worker status filter");
  }

  const baseFilter = {
    organizationId: scope.organizationId,
    role: "WORKER" as const,
    ...(scope.subcontractorId
      ? { subcontractorId: scope.subcontractorId }
      : {}),
  };

  const workerFilter = {
    ...baseFilter,
    ...(requestedStatus
      ? { status: requestedStatus as "ACTIVE" | "DISABLED" }
      : {}),
    ...(q
      ? {
          $or: [
            { fullName: new RegExp(escapeRegex(q), "i") },
            { email: new RegExp(escapeRegex(q), "i") },
          ],
        }
      : {}),
  };

  const [workers, total, active, disabled] = await Promise.all([
    User.find(workerFilter)
      .select("_id fullName email status createdAt updatedAt")
      .sort({ createdAt: -1 }),

    User.countDocuments(baseFilter),
    User.countDocuments({ ...baseFilter, status: "ACTIVE" }),
    User.countDocuments({ ...baseFilter, status: "DISABLED" }),
  ]);

  response.status(200).json({
    workers: workers.map((worker) => ({
      id: worker.id,
      fullName: worker.fullName,
      email: worker.email,
      status: worker.status,
      createdAt: worker.createdAt.toISOString(),
      updatedAt: worker.updatedAt.toISOString(),
    })),
    summary: {
      total,
      active,
      disabled,
    },
  });
};
