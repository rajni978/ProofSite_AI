import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { Payment, PAYMENT_STATUSES } from "../models/payment.model";
import type { PaymentStatus } from "../models/payment.model";
import { Project } from "../models/project.model";
import { User } from "../models/user.model";
import { ApiError } from "../utils/api-error";

async function getAdminOrganization(request: Parameters<RequestHandler>[0]) {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const admin = await User.findById(request.authUser.userId);

  if (!admin || admin.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }
  if (admin.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can access payments");
  }
  if (!admin.organizationId) {
    throw new ApiError(403, "Your account is not associated with an organization");
  }

  return {
    userId: admin._id,
    organizationId: admin.organizationId,
  };
}

function serializePayment(payment: any) {
  return {
    id: payment._id.toString(),
    project: payment.projectId,
    subcontractor: payment.subcontractorId,
    description: payment.description,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    dueDate: payment.dueDate?.toISOString?.() ?? null,
    paidAt: payment.paidAt?.toISOString?.() ?? null,
    note: payment.note ?? "",
    createdAt: payment.createdAt?.toISOString?.() ?? null,
  };
}

export const listPayments: RequestHandler = async (request, response) => {
  const { organizationId } = await getAdminOrganization(request);

  const payments = await Payment.find({ organizationId })
    .populate("projectId", "name")
    .populate("subcontractorId", "fullName email")
    .sort({ createdAt: -1 });

  const [total, pending, approved, paid, rejected] = await Promise.all([
    Payment.countDocuments({ organizationId }),
    Payment.countDocuments({ organizationId, status: "PENDING" }),
    Payment.countDocuments({ organizationId, status: "APPROVED" }),
    Payment.countDocuments({ organizationId, status: "PAID" }),
    Payment.countDocuments({ organizationId, status: "REJECTED" }),
  ]);

  const paidTotal = await Payment.aggregate([
    { $match: { organizationId, status: "PAID" } },
    { $group: { _id: null, amount: { $sum: "$amount" } } },
  ]);

  response.status(200).json({
    payments: payments.map(serializePayment),
    summary: {
      total,
      pending,
      approved,
      paid,
      rejected,
      paidAmount: paidTotal[0]?.amount ?? 0,
    },
  });
};

export const createPayment: RequestHandler = async (request, response) => {
  const { userId, organizationId } = await getAdminOrganization(request);
  const body = request.body as Record<string, unknown>;

  const { projectId, subcontractorId, description, dueDate, note } = body;
  const amount = Number(body.amount);

  if (
    typeof projectId !== "string" ||
    !Types.ObjectId.isValid(projectId)
  ) {
    throw new ApiError(400, "A valid project is required");
  }
  if (
    typeof subcontractorId !== "string" ||
    !Types.ObjectId.isValid(subcontractorId)
  ) {
    throw new ApiError(400, "A valid subcontractor is required");
  }
  if (typeof description !== "string" || description.trim().length < 3) {
    throw new ApiError(400, "Description must contain at least 3 characters");
  }
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    Math.round(amount * 100) !== amount * 100
  ) {
    throw new ApiError(400, "Enter a valid positive amount with up to 2 decimal places");
  }

  const [project, subcontractor] = await Promise.all([
    Project.findOne({ _id: projectId, organizationId }),
    User.findOne({
      _id: subcontractorId,
      organizationId,
      role: "SUBCONTRACTOR",
      status: "ACTIVE",
    }),
  ]);

  if (!project) throw new ApiError(404, "Project not found in your organization");
  if (!subcontractor) {
    throw new ApiError(404, "Active subcontractor not found in your organization");
  }

  let parsedDueDate: Date | undefined;
  if (dueDate !== undefined && dueDate !== "") {
    parsedDueDate = new Date(String(dueDate));
    if (Number.isNaN(parsedDueDate.getTime())) {
      throw new ApiError(400, "Invalid due date");
    }
  }

  if (note !== undefined && typeof note !== "string") {
    throw new ApiError(400, "Invalid payment note");
  }

  const payment = await Payment.create({
    organizationId,
    projectId,
    subcontractorId,
    description: description.trim(),
    amount,
    currency: "INR",
    status: "PENDING",
    ...(parsedDueDate ? { dueDate: parsedDueDate } : {}),
    ...(typeof note === "string" ? { note: note.trim() } : {}),
    createdBy: userId,
  });

  await payment.populate([
    { path: "projectId", select: "name" },
    { path: "subcontractorId", select: "fullName email" },
  ]);

  response.status(201).json({
    message: "Payment record created",
    payment: serializePayment(payment),
  });
};

export const updatePayment: RequestHandler = async (request, response) => {
  const { organizationId } = await getAdminOrganization(request);
  const { paymentId } = request.params as { paymentId: string };

  if (!Types.ObjectId.isValid(paymentId)) {
    throw new ApiError(400, "Invalid payment ID");
  }

  const body = request.body as Record<string, unknown>;
  const payment = await Payment.findOne({ _id: paymentId, organizationId });

  if (!payment) throw new ApiError(404, "Payment record not found");

  if (body.status !== undefined) {
    if (
      typeof body.status !== "string" ||
      !PAYMENT_STATUSES.includes(body.status as PaymentStatus)
    ) {
      throw new ApiError(
        400,
        `Status must be one of: ${PAYMENT_STATUSES.join(", ")}`,
      );
    }

    payment.status = body.status as PaymentStatus;

    if (payment.status === "PAID" && !payment.paidAt) {
      payment.paidAt = new Date();
    }
  }

  if (body.note !== undefined) {
    if (typeof body.note !== "string" || body.note.length > 1000) {
      throw new ApiError(400, "Payment note must be 1000 characters or fewer");
    }
    payment.note = body.note.trim();
  }

  await payment.save();
  await payment.populate([
    { path: "projectId", select: "name" },
    { path: "subcontractorId", select: "fullName email" },
  ]);

  response.status(200).json({
    message: "Payment record updated",
    payment: serializePayment(payment),
  });
};

export const deletePayment: RequestHandler = async (request, response) => {
  const { organizationId } = await getAdminOrganization(request);
  const { paymentId } = request.params as { paymentId: string };

  if (!Types.ObjectId.isValid(paymentId)) {
    throw new ApiError(400, "Invalid payment ID");
  }

  const payment = await Payment.findOneAndDelete({
    _id: paymentId,
    organizationId,
  });

  if (!payment) throw new ApiError(404, "Payment record not found");

  response.status(200).json({ message: "Payment record deleted" });
};
