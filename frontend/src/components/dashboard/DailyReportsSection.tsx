"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { DataTable, type DataTableColumn } from "./DataTable";
import { EmptyState } from "./EmptyState";
import { FilterDropdown } from "./FilterDropdown";
import { LoadingState } from "./LoadingState";
import { SearchInput } from "./SearchInput";
import { StatCard } from "./StatCard";
import {
  getSubmission,
  getSubmissions,
  reviewSubmission,
  type DailyReport,
  type SubmissionStatus,
  type SubmissionSummary,
} from "@/services/submissions.service";
import { listProjects } from "@/services/projects.service";
import type { Project } from "@/types/projects";

const EMPTY_SUMMARY: SubmissionSummary = {
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
};

const PAGE_LIMIT = 10;

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function StatusBadge({ status }: { status: SubmissionStatus }) {
  return (
    <span className={`daily-reports-status daily-reports-status-${status.toLowerCase()}`}>
      <span className="daily-reports-status-dot" />
      {status === "PENDING"
        ? "Pending review"
        : status === "APPROVED"
          ? "Approved"
          : "Rejected"}
    </span>
  );
}

export function DailyReportsSection() {
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [summary, setSummary] = useState<SubmissionSummary>(EMPTY_SUMMARY);
  const [projects, setProjects] = useState<Project[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [projectId, setProjectId] = useState("");
  const [status, setStatus] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedReport, setSelectedReport] = useState<DailyReport | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [reviewing, setReviewing] = useState(false);

  useEffect(() => {
    let active = true;

    listProjects()
      .then((response) => {
        if (active) setProjects(response.projects);
      })
      .catch(() => {
        // Project filtering remains available through the other report data.
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadReports() {
      setLoading(true);
      setError("");

      try {
        const response = await getSubmissions({
          page,
          limit: PAGE_LIMIT,
          projectId: projectId || undefined,
          status: status ? (status as SubmissionStatus) : undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        });

        if (!active) return;

        setReports(response.submissions);
        setSummary(response.summary);
        setTotalPages(Math.max(response.pagination.totalPages, 1));
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load daily reports. Please try again.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadReports();

    return () => {
      active = false;
    };
  }, [page, projectId, status, startDate, endDate, refreshKey]);

  const visibleReports = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return reports;

    return reports.filter((report) => {
      const workerName = report.worker?.fullName ?? "";
      const projectName = report.project?.name ?? "";

      return (
        workerName.toLowerCase().includes(term) ||
        projectName.toLowerCase().includes(term)
      );
    });
  }, [reports, search]);

  const columns: DataTableColumn<DailyReport>[] = [
    {
      key: "worker",
      header: "Worker",
      cell: (report) => (
        <div className="daily-reports-person">
          <strong>{report.worker?.fullName ?? "Unknown worker"}</strong>
          <span>{report.worker?.email ?? "No email available"}</span>
        </div>
      ),
    },
    {
      key: "project",
      header: "Project",
      cell: (report) => report.project?.name ?? "Unknown project",
    },
    {
      key: "date",
      header: "Work date",
      cell: (report) => formatDate(report.workDate),
    },
    {
      key: "description",
      header: "Description",
      cell: (report) => (
        <span className="daily-reports-description">
          {report.description.length > 65
            ? `${report.description.slice(0, 65)}...`
            : report.description}
        </span>
      ),
    },
    {
      key: "photos",
      header: "Photos",
      cell: (report) => `${report.images?.length ?? 0} photos`,
    },
    {
      key: "status",
      header: "Status",
      cell: (report) => <StatusBadge status={report.status} />,
    },
    {
      key: "action",
      header: "Action",
      cell: (report) => (
        <button
          type="button"
          className="daily-reports-view-button"
          onClick={() => void openReport(report.id)}
        >
          View
        </button>
      ),
    },
  ];

  async function openReport(reportId: string) {
    setSelectedReport(null);
    setReviewNote("");
    setDetailsError("");
    setDetailsLoading(true);

    try {
      const response = await getSubmission(reportId);
      setSelectedReport(response.submission);
      setReviewNote(response.submission.reviewNote ?? "");
    } catch (err) {
      setDetailsError(
        err instanceof Error ? err.message : "Unable to load report details.",
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  async function handleReview(nextStatus: "APPROVED" | "REJECTED") {
    if (!selectedReport) return;

    setReviewing(true);
    setDetailsError("");

    try {
      const response = await reviewSubmission(selectedReport.id, {
        status: nextStatus,
        reviewNote: reviewNote.trim() || undefined,
      });

      setSelectedReport(response.submission);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setDetailsError(
        err instanceof Error ? err.message : "Unable to review this report.",
      );
    } finally {
      setReviewing(false);
    }
  }

  function resetFilters() {
    setProjectId("");
    setStatus("");
    setStartDate("");
    setEndDate("");
    setSearch("");
    setPage(1);
  }

  return (
    <section className="daily-reports-section">
      <div className="daily-reports-summary">
        {[
          { label: "Total reports", value: summary.total },
          { label: "Pending review", value: summary.pending },
          { label: "Approved", value: summary.approved },
          { label: "Rejected", value: summary.rejected },
        ].map((item) => (
          <StatCard
            key={item.label}
            stat={{
              label: item.label,
              value: String(item.value),
              icon: "reports",
              tone:
                item.label === "Pending review"
                  ? "warning"
                  : item.label === "Approved"
                    ? "positive"
                    : "neutral",
            }}
          />
        ))}
      </div>

      <div className="daily-reports-panel">
        <div className="daily-reports-toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            label="Search reports on this page"
            placeholder="Search this page by worker or project"
          />

          <FilterDropdown
            label="Filter by project"
            value={projectId}
            onChange={(value) => {
              setProjectId(value);
              setPage(1);
            }}
            options={[
              { value: "", label: "All projects" },
              ...projects.map((project) => ({
                value: project.id,
                label: project.name,
              })),
            ]}
          />

          <FilterDropdown
            label="Filter by status"
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={[
              { value: "", label: "All statuses" },
              { value: "PENDING", label: "Pending review" },
              { value: "APPROVED", label: "Approved" },
              { value: "REJECTED", label: "Rejected" },
            ]}
          />

          <label className="daily-reports-date-filter">
            <span>From</span>
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => {
                setStartDate(event.target.value);
                setPage(1);
              }}
            />
          </label>

          <label className="daily-reports-date-filter">
            <span>To</span>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => {
                setEndDate(event.target.value);
                setPage(1);
              }}
            />
          </label>

          <button
            type="button"
            className="daily-reports-reset-button"
            onClick={resetFilters}
          >
            Reset
          </button>
        </div>

        <div className="daily-reports-table-heading">
          <div>
            <h3>Submitted daily reports</h3>
            <p>Review work updates and submitted proof photos.</p>
          </div>
          <span>{summary.total} reports in organization</span>
        </div>

        {loading ? (
          <LoadingState label="Loading daily reports..." />
        ) : error ? (
          <div className="daily-reports-error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
            >
              Try again
            </button>
          </div>
        ) : visibleReports.length === 0 ? (
          <EmptyState
            title={search ? "No matching reports on this page" : "No daily reports found"}
            description={
              search
                ? "Try another worker or project name, or clear the search."
                : "Reports matching these filters will appear here when submitted."
            }
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={visibleReports}
              getRowKey={(report) => report.id}
              label="Daily reports"
            />

            <div className="daily-reports-pagination">
              <span>
                Page {page} of {totalPages}
              </span>
              <div>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() =>
                    setPage((current) => Math.min(totalPages, current + 1))
                  }
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {detailsLoading && (
        <div className="daily-reports-modal-backdrop">
          <div className="daily-reports-modal">
            <LoadingState label="Loading report details..." />
          </div>
        </div>
      )}

      {detailsError && !selectedReport && (
        <div className="daily-reports-modal-backdrop">
          <div className="daily-reports-modal" role="alert">
            <p>{detailsError}</p>
            <button
              type="button"
              onClick={() => setDetailsError("")}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {selectedReport && (
        <div
          className="daily-reports-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !reviewing) {
              setSelectedReport(null);
            }
          }}
        >
          <section
            className="daily-reports-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="daily-report-modal-title"
          >
            <div className="daily-reports-modal-header">
              <div>
                <p>Daily report details</p>
                <h3 id="daily-report-modal-title">
                  {selectedReport.project?.name ?? "Project report"}
                </h3>
              </div>
              <button
                type="button"
                className="daily-reports-close-button"
                onClick={() => setSelectedReport(null)}
                disabled={reviewing}
                aria-label="Close report details"
              >
                ×
              </button>
            </div>

            <div className="daily-reports-detail-grid">
              <div>
                <span>Submitted by</span>
                <strong>{selectedReport.worker?.fullName ?? "Unknown worker"}</strong>
                <small>{selectedReport.worker?.email ?? ""}</small>
              </div>
              <div>
                <span>Work date</span>
                <strong>{formatDate(selectedReport.workDate)}</strong>
              </div>
              <div>
                <span>Project location</span>
                <strong>{selectedReport.project?.siteAddress ?? "Not available"}</strong>
              </div>
              <div>
                <span>Current status</span>
                <StatusBadge status={selectedReport.status} />
              </div>
            </div>

            <div className="daily-reports-detail-block">
              <h4>Work description</h4>
              <p>{selectedReport.description}</p>
            </div>

            <div className="daily-reports-detail-block">
              <h4>Proof photos ({selectedReport.images?.length ?? 0})</h4>
              {selectedReport.images?.length ? (
                <div className="daily-reports-photos">
                  {selectedReport.images.map((photo, index) => (
                    <a
                      href={photo.url}
                      target="_blank"
                      rel="noreferrer"
                      key={`${photo.url}-${index}`}
                    >
                      <Image
                        src={photo.url}
                        alt={`Proof photo ${index + 1}`}
                        width={600}
                        height={400}
                        unoptimized
                      />
                      <span>Open photo {index + 1}</span>
                    </a>
                  ))}
                </div>
              ) : (
                <p>No proof photos were attached.</p>
              )}
            </div>

            {selectedReport.status === "PENDING" ? (
              <div className="daily-reports-review">
                <label htmlFor="daily-report-review-note">
                  Review note <span>(optional)</span>
                </label>
                <textarea
                  id="daily-report-review-note"
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder="Add feedback for this report..."
                />

                {detailsError && (
                  <p className="daily-reports-inline-error" role="alert">
                    {detailsError}
                  </p>
                )}

                <div className="daily-reports-review-actions">
                  <button
                    type="button"
                    className="daily-reports-reject-button"
                    disabled={reviewing}
                    onClick={() => void handleReview("REJECTED")}
                  >
                    {reviewing ? "Saving..." : "Reject report"}
                  </button>
                  <button
                    type="button"
                    className="daily-reports-approve-button"
                    disabled={reviewing}
                    onClick={() => void handleReview("APPROVED")}
                  >
                    {reviewing ? "Saving..." : "Approve report"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="daily-reports-detail-block">
                <h4>Review note</h4>
                <p>{selectedReport.reviewNote || "No review note added."}</p>
                {selectedReport.reviewedAt && (
                  <small>
                    Reviewed on {formatDate(selectedReport.reviewedAt)}
                  </small>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
