import type { RequestHandler } from "express";

import { User } from "../models/user.model";
import { Project } from "../models/project.model";
import { Attendance } from "../models/attendance.model";
import { Submission } from "../models/submission.model";
import { AIVerification } from "../models/ai-verification.model";
import { Milestone } from "../models/milestone.model";
import { Payment } from "../models/payment.model";
import { ApiError } from "../utils/api-error";
import { getAttendanceWorkDate } from "../utils/attendance-date";

async function getAdminOrganization(
  request: Parameters<RequestHandler>[0],
) {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const admin = await User.findById(request.authUser.userId);

  if (!admin || admin.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (admin.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can access analytics");
  }

  if (!admin.organizationId) {
    throw new ApiError(
      403,
      "Your account is not associated with an organization",
    );
  }

  return admin.organizationId;
}

function getCount(
  rows: Array<{ _id: string; count: number }>,
  key: string,
): number {
  return rows.find((row) => row._id === key)?.count ?? 0;
}

function getAmount(
  rows: Array<{ _id: string; count: number; amount: number }>,
  key: string,
): number {
  return rows.find((row) => row._id === key)?.amount ?? 0;
}

export const getAnalyticsOverview: RequestHandler = async (
  request,
  response,
) => {
  const organizationId = await getAdminOrganization(request);

  const today = getAttendanceWorkDate();

  const sevenDaysAgo = getAttendanceWorkDate(
    new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
  );

  const trendDates = Array.from({ length: 7 }, (_, index) =>
    getAttendanceWorkDate(
      new Date(Date.now() - (6 - index) * 24 * 60 * 60 * 1000),
    ),
  );

  const [
    projectRows,
    userRows,
    todayAttendanceRows,
    attendanceTrendRows,
    submissionRows,
    aiStatusRows,
    aiRiskRows,
    findingRows,
    milestoneRows,
    overdueMilestones,
    paymentRows,
  ] = await Promise.all([
    Project.aggregate<{ _id: string; count: number }>([
      { $match: { organizationId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),

    User.aggregate<{ _id: string; count: number }>([
      {
        $match: {
          organizationId,
          status: "ACTIVE",
          role: { $in: ["SUBCONTRACTOR", "WORKER"] },
        },
      },
      { $group: { _id: "$role", count: { $sum: 1 } } },
    ]),

    Attendance.aggregate<{ _id: string; count: number }>([
      { $match: { organizationId, workDate: today } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),

    Attendance.aggregate<{ _id: string; count: number }>([
      {
        $match: {
          organizationId,
          workDate: { $gte: sevenDaysAgo, $lte: today },
        },
      },
      { $group: { _id: "$workDate", count: { $sum: 1 } } },
    ]),

    Submission.aggregate<{ _id: string; count: number }>([
      { $match: { organizationId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),

    AIVerification.aggregate<{ _id: string; count: number }>([
      { $match: { organizationId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),

    AIVerification.aggregate<{ _id: string; count: number }>([
      { $match: { organizationId, status: "COMPLETED" } },
      {
        $group: {
          _id: { $ifNull: ["$riskLevel", "UNKNOWN"] },
          count: { $sum: 1 },
        },
      },
    ]),

    AIVerification.aggregate<{ _id: string; count: number }>([
      { $match: { organizationId } },
      { $unwind: "$findings" },
      {
        $group: {
          _id: "$findings.reviewStatus",
          count: { $sum: 1 },
        },
      },
    ]),

    Milestone.aggregate<{ _id: string; count: number }>([
      { $match: { organizationId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),

    Milestone.countDocuments({
      organizationId,
      dueDate: { $lt: new Date() },
      status: { $ne: "COMPLETED" },
    }),

    Payment.aggregate<{
      _id: string;
      count: number;
      amount: number;
    }>([
      { $match: { organizationId } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          amount: { $sum: "$amount" },
        },
      },
    ]),
  ]);

  const attendanceTrend = trendDates.map((date) => ({
    date,
    count: getCount(attendanceTrendRows, date),
  }));

  const projectTotal = projectRows.reduce(
    (sum, row) => sum + row.count,
    0,
  );

  const submissionTotal = submissionRows.reduce(
    (sum, row) => sum + row.count,
    0,
  );

  const aiTotal = aiStatusRows.reduce(
    (sum, row) => sum + row.count,
    0,
  );

  const milestoneTotal = milestoneRows.reduce(
    (sum, row) => sum + row.count,
    0,
  );

  const paymentTotal = paymentRows.reduce(
    (sum, row) => sum + row.count,
    0,
  );

  response.status(200).json({
    generatedAt: new Date().toISOString(),

    projects: {
      total: projectTotal,
      active: getCount(projectRows, "ACTIVE"),
      planning: getCount(projectRows, "PLANNING"),
      onHold: getCount(projectRows, "ON_HOLD"),
      completed: getCount(projectRows, "COMPLETED"),
      archived: getCount(projectRows, "ARCHIVED"),
    },

    people: {
      subcontractors: getCount(userRows, "SUBCONTRACTOR"),
      workers: getCount(userRows, "WORKER"),
    },

    attendance: {
      today: {
        total: getCount(todayAttendanceRows, "CHECKED_IN") +
          getCount(todayAttendanceRows, "CHECKED_OUT"),
        checkedIn: getCount(todayAttendanceRows, "CHECKED_IN"),
        checkedOut: getCount(todayAttendanceRows, "CHECKED_OUT"),
      },
      lastSevenDays: attendanceTrend,
    },

    submissions: {
      total: submissionTotal,
      pending: getCount(submissionRows, "PENDING"),
      approved: getCount(submissionRows, "APPROVED"),
      rejected: getCount(submissionRows, "REJECTED"),
    },

    aiVerification: {
      total: aiTotal,
      running: getCount(aiStatusRows, "RUNNING"),
      completed: getCount(aiStatusRows, "COMPLETED"),
      failed: getCount(aiStatusRows, "FAILED"),

      risks: {
        low: getCount(aiRiskRows, "LOW"),
        medium: getCount(aiRiskRows, "MEDIUM"),
        high: getCount(aiRiskRows, "HIGH"),
        unknown: getCount(aiRiskRows, "UNKNOWN"),
      },

      findings: {
        needsReview: getCount(findingRows, "NEEDS_REVIEW"),
        confirmed: getCount(findingRows, "CONFIRMED"),
        incorrect: getCount(findingRows, "INCORRECT"),
        manualInspection: getCount(findingRows, "MANUAL_INSPECTION"),
      },
    },

    milestones: {
      total: milestoneTotal,
      planned: getCount(milestoneRows, "PLANNED"),
      inProgress: getCount(milestoneRows, "IN_PROGRESS"),
      completed: getCount(milestoneRows, "COMPLETED"),
      delayed: getCount(milestoneRows, "DELAYED"),
      overdue: overdueMilestones,
    },

    payments: {
      total: paymentTotal,
      pending: getCount(paymentRows, "PENDING"),
      approved: getCount(paymentRows, "APPROVED"),
      paid: getCount(paymentRows, "PAID"),
      rejected: getCount(paymentRows, "REJECTED"),
      paidAmount: getAmount(paymentRows, "PAID"),
      pendingAmount: getAmount(paymentRows, "PENDING"),
      approvedAmount: getAmount(paymentRows, "APPROVED"),
    },
  });
};
