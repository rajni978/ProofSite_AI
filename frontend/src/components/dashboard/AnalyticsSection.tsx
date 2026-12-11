"use client";

import { useCallback, useEffect, useState } from "react";
import { getAnalyticsOverview } from "@/services/analytics.service";
import type { AnalyticsOverview } from "@/types/analytics";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <article className="analytics-metric-card">
      <span className="analytics-metric-label">{label}</span>
      <strong className="analytics-metric-value">{value}</strong>
      <span className="analytics-metric-detail">{detail}</span>
    </article>
  );
}

function ProgressRow({
  label,
  value,
  total,
}: {
  label: string;
  value: number;
  total: number;
}) {
  const percentage =
    total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;

  return (
    <div className="analytics-progress-row">
      <div className="analytics-progress-info">
        <span>{label}</span>
        <strong>
          {value} <small>({percentage}%)</small>
        </strong>
      </div>
      <div
        className="analytics-progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

export function AnalyticsSection() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const result = await getAnalyticsOverview();
      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load organization analytics.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

useEffect(() => {
  let active = true;

  async function fetchInitialAnalytics() {
    try {
      const result = await getAnalyticsOverview();

      if (active) {
        setData(result);
        setError("");
      }
    } catch (err) {
      if (active) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load organization analytics.",
        );
      }
    } finally {
      if (active) {
        setLoading(false);
      }
    }
  }

  void fetchInitialAnalytics();

  return () => {
    active = false;
  };
}, []);

  if (loading) {
    return (
      <section className="dashboard-section-content analytics-section">
        <div className="analytics-state">
          <span className="analytics-loading-indicator" />
          <p>Loading organization analytics...</p>
        </div>
      </section>
    );
  }

  if (error && !data) {
    return (
      <section className="dashboard-section-content analytics-section">
        <div className="analytics-state analytics-error">
          <h2>Analytics could not be loaded</h2>
          <p>{error}</p>
          <button
            type="button"
            className="analytics-refresh-button"
            onClick={() => void loadAnalytics()}
          >
            Try again
          </button>
        </div>
      </section>
    );
  }

  if (!data) return null;

  const maxAttendance = Math.max(
    1,
    ...data.attendance.lastSevenDays.map((day) => day.count),
  );

  return (
    <section className="dashboard-section-content analytics-section">
      <header className="analytics-header">
        <div>
          <span className="analytics-eyebrow">ORGANIZATION INSIGHTS</span>
          <h2>Analytics</h2>
          <p>
            A live overview of your projects, workforce and construction
            activity.
          </p>
        </div>

        <button
          type="button"
          className="analytics-refresh-button"
          disabled={refreshing}
          onClick={() => void loadAnalytics(true)}
        >
          {refreshing ? "Refreshing..." : "Refresh data"}
        </button>
      </header>

      {error && <p className="analytics-inline-error">{error}</p>}

      <div className="analytics-section-heading">
        <div>
          <h2>Organization overview</h2>
          <p>Current records across your organization</p>
        </div>
      </div>

      <div className="analytics-metrics-grid">
        <MetricCard
          label="Total projects"
          value={data.projects.total}
          detail={`${data.projects.active} currently active`}
        />
        <MetricCard
          label="Subcontractors"
          value={data.people.subcontractors}
          detail="Active organization accounts"
        />
        <MetricCard
          label="Workers"
          value={data.people.workers}
          detail="Active organization accounts"
        />
        <MetricCard
          label="Today's attendance"
          value={data.attendance.today.total}
          detail={`${data.attendance.today.checkedIn} checked in · ${data.attendance.today.checkedOut} checked out`}
        />
      </div>

      <div className="analytics-panels-grid">
        <article className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h2>Project status</h2>
              <p>Distribution of project records</p>
            </div>
            <strong>{data.projects.total}</strong>
          </div>

          <ProgressRow
            label="Active"
            value={data.projects.active}
            total={data.projects.total}
          />
          <ProgressRow
            label="Planning"
            value={data.projects.planning}
            total={data.projects.total}
          />
          <ProgressRow
            label="On hold"
            value={data.projects.onHold}
            total={data.projects.total}
          />
          <ProgressRow
            label="Completed"
            value={data.projects.completed}
            total={data.projects.total}
          />
          <ProgressRow
            label="Archived"
            value={data.projects.archived}
            total={data.projects.total}
          />
        </article>

        <article className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h2>Attendance trend</h2>
              <p>Attendance records over the last seven days</p>
            </div>
            <strong>
              {data.attendance.lastSevenDays.reduce(
                (sum, day) => sum + day.count,
                0,
              )}
            </strong>
          </div>

          <div className="analytics-attendance-chart">
            {data.attendance.lastSevenDays.map((day) => (
              <div className="analytics-chart-column" key={day.date}>
                <strong>{day.count}</strong>
                <div className="analytics-chart-track">
                  <span
                    style={{
                      height: `${Math.max(
                        day.count > 0 ? 5 : 0,
                        (day.count / maxAttendance) * 100,
                      )}%`,
                    }}
                  />
                </div>
                <small>{formatDate(day.date)}</small>
              </div>
            ))}
          </div>
        </article>

        <article className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h2>Work submissions</h2>
              <p>Submission review status</p>
            </div>
            <strong>{data.submissions.total}</strong>
          </div>

          <ProgressRow
            label="Pending review"
            value={data.submissions.pending}
            total={data.submissions.total}
          />
          <ProgressRow
            label="Approved"
            value={data.submissions.approved}
            total={data.submissions.total}
          />
          <ProgressRow
            label="Rejected"
            value={data.submissions.rejected}
            total={data.submissions.total}
          />
        </article>

        <article className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h2>AI verification</h2>
              <p>Analysis runs and detected risk levels</p>
            </div>
            <strong>{data.aiVerification.total}</strong>
          </div>

          <div className="analytics-mini-stats">
            <div>
              <strong>{data.aiVerification.completed}</strong>
              <span>Completed</span>
            </div>
            <div>
              <strong>{data.aiVerification.running}</strong>
              <span>Running</span>
            </div>
            <div>
              <strong>{data.aiVerification.failed}</strong>
              <span>Failed</span>
            </div>
          </div>

          <div className="analytics-subheading">Completed analysis risk levels</div>
          <ProgressRow
            label="High risk"
            value={data.aiVerification.risks.high}
            total={data.aiVerification.completed}
          />
          <ProgressRow
            label="Medium risk"
            value={data.aiVerification.risks.medium}
            total={data.aiVerification.completed}
          />
          <ProgressRow
            label="Low risk"
            value={data.aiVerification.risks.low}
            total={data.aiVerification.completed}
          />
          <ProgressRow
            label="Unknown"
            value={data.aiVerification.risks.unknown}
            total={data.aiVerification.completed}
          />

          <div className="analytics-subheading">Finding review</div>
          <div className="analytics-review-list">
            <span>Needs review <strong>{data.aiVerification.findings.needsReview}</strong></span>
            <span>Confirmed <strong>{data.aiVerification.findings.confirmed}</strong></span>
            <span>Incorrect <strong>{data.aiVerification.findings.incorrect}</strong></span>
            <span>Manual inspection <strong>{data.aiVerification.findings.manualInspection}</strong></span>
          </div>
        </article>

        <article className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h2>Milestones</h2>
              <p>Project milestone progress</p>
            </div>
            <strong>{data.milestones.total}</strong>
          </div>

          <ProgressRow
            label="Completed"
            value={data.milestones.completed}
            total={data.milestones.total}
          />
          <ProgressRow
            label="In progress"
            value={data.milestones.inProgress}
            total={data.milestones.total}
          />
          <ProgressRow
            label="Planned"
            value={data.milestones.planned}
            total={data.milestones.total}
          />
          <ProgressRow
            label="Delayed"
            value={data.milestones.delayed}
            total={data.milestones.total}
          />

          <div className="analytics-overdue">
            <span>Overdue milestones</span>
            <strong>{data.milestones.overdue}</strong>
          </div>
        </article>

        <article className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h2>Payment records</h2>
              <p>Manually maintained payment register</p>
            </div>
            <strong>{data.payments.total}</strong>
          </div>

          <div className="analytics-financial-total">
            <span>Total marked as paid</span>
            <strong>{formatCurrency(data.payments.paidAmount)}</strong>
          </div>

          <div className="analytics-review-list">
            <span>Pending <strong>{data.payments.pending}</strong></span>
            <span>Approved <strong>{data.payments.approved}</strong></span>
            <span>Paid <strong>{data.payments.paid}</strong></span>
            <span>Rejected <strong>{data.payments.rejected}</strong></span>
          </div>

          <div className="analytics-payment-breakdown">
            <div>
              <span>Pending amount</span>
              <strong>{formatCurrency(data.payments.pendingAmount)}</strong>
            </div>
            <div>
              <span>Approved amount</span>
              <strong>{formatCurrency(data.payments.approvedAmount)}</strong>
            </div>
          </div>

          <p className="analytics-disclaimer">
            Paid totals reflect records marked as PAID in ProofSite AI. They
            do not represent verified bank transfers.
          </p>
        </article>
      </div>

      <footer className="analytics-footer">
        Data last loaded:{" "}
        {new Date(data.generatedAt).toLocaleString("en-IN")}
      </footer>
    </section>
  );
}
