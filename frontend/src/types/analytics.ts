export interface AnalyticsOverview {
  generatedAt: string;

  projects: {
    total: number;
    active: number;
    planning: number;
    onHold: number;
    completed: number;
    archived: number;
  };

  people: {
    subcontractors: number;
    workers: number;
  };

  attendance: {
    today: {
      total: number;
      checkedIn: number;
      checkedOut: number;
    };
    lastSevenDays: Array<{
      date: string;
      count: number;
    }>;
  };

  submissions: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  };

  aiVerification: {
    total: number;
    running: number;
    completed: number;
    failed: number;
    risks: {
      low: number;
      medium: number;
      high: number;
      unknown: number;
    };
    findings: {
      needsReview: number;
      confirmed: number;
      incorrect: number;
      manualInspection: number;
    };
  };

  milestones: {
    total: number;
    planned: number;
    inProgress: number;
    completed: number;
    delayed: number;
    overdue: number;
  };

  payments: {
    total: number;
    pending: number;
    approved: number;
    paid: number;
    rejected: number;
    paidAmount: number;
    pendingAmount: number;
    approvedAmount: number;
  };
}
