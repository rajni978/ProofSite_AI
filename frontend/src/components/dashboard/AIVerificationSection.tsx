"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { PageHeader } from "./PageHeader";
import { StatCard } from "./StatCard";
import { Tabs } from "./Tabs";
import { SearchInput } from "./SearchInput";
import { FilterDropdown } from "./FilterDropdown";
import { DataTable, type DataTableColumn } from "./DataTable";
import { LoadingState } from "./LoadingState";
import { EmptyState } from "./EmptyState";
import { DashboardIcon } from "./DashboardIcon";
import { listProjects } from "@/services/projects.service";
import type { Project } from "@/types/projects";
import {
  addAIAdminNote,
  getAIVerificationDetails,
  getAIVerificationStatus,
  getAIVerificationSummary,
  getAIVerifications,
  requestAIReanalysis,
  reviewAIFinding,
  type AIAnalysisStatus,
  type AIFinding,
  type AIFindingReviewStatus,
  type AIRiskLevel,
  type AIVerificationAnalysis,
  type AIVerificationDetails,
  type AIVerificationSubmission,
  type AIVerificationSystemStatus,
  type AIVerificationType,
  type AIVerificationSummary,
} from "@/services/ai-verifications.service";

const PAGE_LIMIT = 10;

const verificationTabs = [
  { value: "PROOF_OF_WORK", label: "Proof-of-Work Verification" },
  { value: "SAFETY", label: "Safety Verification" },
];

const statusOptions = [
  { value: "", label: "All analysis statuses" },
  { value: "NOT_ANALYZED", label: "Not analyzed" },
  { value: "RUNNING", label: "Running" },
  { value: "COMPLETED", label: "Analysis complete" },
  { value: "FAILED", label: "Analysis failed" },
];

const riskLabels: Record<AIRiskLevel, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  UNKNOWN: "Unknown",
};

const findingKindLabels = {
  VISIBLE_OBSERVATION: "Visible observation · AI-generated",
  POSSIBLE_CONCERN: "Possible concern · Admin review required",
  NOT_VERIFIABLE: "Cannot be verified from these photographs",
} as const;

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatConfidence(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value)
    ? `${Math.round(value * 100)}%`
    : "Not available";
}

function AnalysisStatus({ status }: { status: AIAnalysisStatus }) {
  const labels: Record<AIAnalysisStatus, string> = {
    NOT_ANALYZED: "Not analyzed",
    RUNNING: "Analysis running",
    COMPLETED: "Analysis complete · Admin review required",
    FAILED: "Analysis failed",
  };
  return (
    <span className={`ai-status-badge ai-status-${status.toLowerCase()}`}>
      <span aria-hidden="true" />
      {labels[status]}
    </span>
  );
}

function RiskBadge({ risk }: { risk: AIRiskLevel }) {
  return (
    <span className={`ai-risk-badge ai-risk-${risk.toLowerCase()}`}>
      {riskLabels[risk]}
    </span>
  );
}

function getAnalysisStatus(analysis: AIVerificationAnalysis | null): AIAnalysisStatus {
  return analysis?.status ?? "NOT_ANALYZED";
}

function visibleFindings(analysis: AIVerificationAnalysis | null) {
  return analysis?.findings.filter(
    (finding) => finding.kind === "VISIBLE_OBSERVATION",
  ) ?? [];
}

function concernFindings(analysis: AIVerificationAnalysis | null) {
  return analysis?.findings.filter(
    (finding) => finding.kind === "POSSIBLE_CONCERN",
  ) ?? [];
}

function unverifiableFindings(analysis: AIVerificationAnalysis | null) {
  return analysis?.findings.filter(
    (finding) => finding.kind === "NOT_VERIFIABLE",
  ) ?? [];
}

export function AIVerificationSection() {
  const [type, setType] = useState<AIVerificationType>("PROOF_OF_WORK");
  const [summary, setSummary] = useState<AIVerificationSummary | null>(null);
  const [systemStatus, setSystemStatus] =
    useState<AIVerificationSystemStatus | null>(null);
  const [systemStatusError, setSystemStatusError] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsError, setProjectsError] = useState("");
  const [submissions, setSubmissions] = useState<AIVerificationSubmission[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [projectId, setProjectId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedSubmission, setSelectedSubmission] =
    useState<AIVerificationSubmission | null>(null);
  const [details, setDetails] = useState<AIVerificationDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [modalWorking, setModalWorking] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    getAIVerificationStatus()
      .then((result) => {
        if (active) {
          setSystemStatus(result);
          setSystemStatusError("");
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setSystemStatus(null);
        setSystemStatusError(
          error instanceof Error
            ? error.message
            : "AI system status could not be confirmed.",
        );
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);


  useEffect(() => {
  const hasRunningAnalysis = submissions.some(
    (submission) => submission.analysisStatus === "RUNNING",
  );

  if (!hasRunningAnalysis) return;

  const timer = window.setInterval(() => {
    setRefreshKey((current) => current + 1);
  }, 5000);

  return () => window.clearInterval(timer);
}, [submissions]);

  useEffect(() => {
    let active = true;
    getAIVerificationSummary()
      .then((result) => {
        if (active) {
          setSummary(result);
          setSummaryError("");
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setSummary(null);
        setSummaryError(
          error instanceof Error
            ? error.message
            : "AI verification summary could not be loaded.",
        );
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;
    listProjects()
      .then((result) => {
        if (active) {
          setProjects(result.projects);
          setProjectsError("");
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setProjectsError(
          error instanceof Error
            ? error.message
            : "Project filters could not be loaded.",
        );
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    getAIVerifications({
      type,
      projectId: projectId || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      status: statusFilter
        ? (statusFilter as AIAnalysisStatus)
        : undefined,
      q: debouncedSearch || undefined,
      page,
      limit: PAGE_LIMIT,
    })
      .then((result) => {
        if (!active) return;
        setListError("");
        setSubmissions(result.submissions);
        setTotal(result.pagination.total);
        setTotalPages(Math.max(result.pagination.totalPages, 1));
      })
      .catch((error: unknown) => {
        if (!active) return;
        setSubmissions([]);
        setTotal(0);
        setTotalPages(1);
        setListError(
          error instanceof Error
            ? error.message
            : "AI verification records could not be loaded.",
        );
      })
      .finally(() => {
        if (active) setListLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    type,
    projectId,
    startDate,
    endDate,
    statusFilter,
    debouncedSearch,
    page,
    refreshKey,
  ]);

  const projectOptions = useMemo(
    () => [
      { value: "", label: projectsError ? "Project filter unavailable" : "All projects" },
      ...projects.map((project) => ({ value: project.id, label: project.name })),
    ],
    [projects, projectsError],
  );

  const overviewCards = [
    {
      label: "Total Analyzed",
      value: summary ? String(summary.totalAnalyzed) : "—",
      icon: "verification" as const,
      tone: "neutral" as const,
    },
    {
      label: "Pending Analysis",
      value: summary ? String(summary.pendingAnalysis) : "—",
      icon: "reports" as const,
      tone: "warning" as const,
    },
    {
      label: "Safety Alerts",
      value: summary ? String(summary.safetyAlerts) : "—",
      icon: "safety" as const,
      tone: summary?.safetyAlerts ? "warning" as const : "neutral" as const,
    },
    {
      label: "Needs Admin Review",
      value: summary ? String(summary.needsAdminReview) : "—",
      icon: "attendance" as const,
      tone: summary?.needsAdminReview ? "warning" as const : "neutral" as const,
    },
  ];

  const columns: DataTableColumn<AIVerificationSubmission>[] =
    type === "PROOF_OF_WORK"
      ? [
          {
            key: "worker",
            header: "Worker Name",
            cell: (row) => (
              <div className="ai-table-person">
                <strong>{row.worker?.fullName ?? "Unknown worker"}</strong>
                <span>{row.worker?.email ?? "Email unavailable"}</span>
              </div>
            ),
          },
          {
            key: "project",
            header: "Project Name",
            cell: (row) => row.project?.name ?? "Unknown project",
          },
          {
            key: "submitted",
            header: "Submission Date",
            cell: (row) => formatDate(row.submittedAt),
          },
          {
            key: "description",
            header: "Work Description",
            cell: (row) => (
              <span className="ai-table-description">{row.description}</span>
            ),
          },
          {
            key: "result",
            header: "AI Verification Result",
            cell: (row) => (
              <div className="ai-table-result">
                <AnalysisStatus status={row.analysisStatus} />
                {row.analysis?.summary && (
                  <span>{row.analysis.summary}</span>
                )}
              </div>
            ),
          },
          {
            key: "confidence",
            header: "Confidence Level",
            cell: (row) => formatConfidence(row.analysis?.confidence),
          },
          {
            key: "risk",
            header: "Risk Level",
            cell: (row) => (
              <RiskBadge risk={row.analysis?.riskLevel ?? "UNKNOWN"} />
            ),
          },
          {
            key: "action",
            header: "Action",
            cell: (row) => (
              <button
                type="button"
                className="ai-view-button"
                onClick={() => void openDetails(row)}
              >
                View Details
              </button>
            ),
          },
        ]
      : [
          {
            key: "worker",
            header: "Worker Name",
            cell: (row) => (
              <div className="ai-table-person">
                <strong>{row.worker?.fullName ?? "Unknown worker"}</strong>
                <span>{row.worker?.email ?? "Email unavailable"}</span>
              </div>
            ),
          },
          {
            key: "project",
            header: "Project Name",
            cell: (row) => row.project?.name ?? "Unknown project",
          },
          {
            key: "submitted",
            header: "Submission Date",
            cell: (row) => formatDate(row.submittedAt),
          },
          {
            key: "checks",
            header: "Safety Checks",
            cell: (row) => {
              const visible = visibleFindings(row.analysis);
              const unverifiable = unverifiableFindings(row.analysis);
              if (!row.analysis) return <AnalysisStatus status={row.analysisStatus} />;
              return (
                <div className="ai-table-result">
                  {visible.length ? (
                    <span>{visible.length} visible observation(s)</span>
                  ) : (
                    <span>No visible observation recorded</span>
                  )}
                  {unverifiable.length > 0 && (
                    <span>{unverifiable.length} item(s) cannot be verified</span>
                  )}
                </div>
              );
            },
          },
          {
            key: "issues",
            header: "Detected Issues",
            cell: (row) => {
              const concerns = concernFindings(row.analysis);
              if (!row.analysis) return "Not analyzed";
              return concerns.length ? (
                <div className="ai-table-issues">
                  {concerns.slice(0, 2).map((finding) => (
                    <span key={finding.id}>{finding.title}</span>
                  ))}
                  {concerns.length > 2 && (
                    <span>+{concerns.length - 2} more findings</span>
                  )}
                </div>
              ) : (
                <span className="ai-no-concerns">
                  No possible concerns detected in these images; this is not a
                  safety clearance.
                </span>
              );
            },
          },
          {
            key: "risk",
            header: "Risk Level",
            cell: (row) => (
              <RiskBadge risk={row.analysis?.riskLevel ?? "UNKNOWN"} />
            ),
          },
          {
            key: "confidence",
            header: "Confidence Level",
            cell: (row) => formatConfidence(row.analysis?.confidence),
          },
          {
            key: "action",
            header: "Action",
            cell: (row) => (
              <button
                type="button"
                className="ai-view-button"
                onClick={() => void openDetails(row)}
              >
                View Details
              </button>
            ),
          },
        ];

  async function openDetails(row: AIVerificationSubmission) {
    setSelectedSubmission(row);
    setDetails(null);
    setDetailsError("");
    setNoteDraft("");
    setDetailsLoading(true);
    try {
      const result = await getAIVerificationDetails(row.id, type);
      setDetails(result);
    } catch (error) {
      setDetailsError(
        error instanceof Error
          ? error.message
          : "Verification details could not be loaded.",
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  function closeDetails() {
    if (modalWorking) return;
    setSelectedSubmission(null);
    setDetails(null);
    setDetailsError("");
  }

  async function handleFindingReview(
    finding: AIFinding,
    action: Exclude<AIFindingReviewStatus, "NEEDS_REVIEW">,
  ) {
    if (!details?.analysis) return;
    setModalWorking(true);
    setDetailsError("");
    try {
      const result = await reviewAIFinding(
        details.analysis.id,
        finding.id,
        action,
      );
      setDetails({ ...details, analysis: result.analysis });
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setDetailsError(
        error instanceof Error ? error.message : "Finding review could not be saved.",
      );
    } finally {
      setModalWorking(false);
    }
  }

  async function handleAddNote() {
    if (!details?.analysis || !noteDraft.trim()) return;
    setModalWorking(true);
    setDetailsError("");
    try {
      const result = await addAIAdminNote(details.analysis.id, noteDraft.trim());
      setDetails({ ...details, analysis: result.analysis });
      setNoteDraft("");
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setDetailsError(
        error instanceof Error ? error.message : "Admin note could not be saved.",
      );
    } finally {
      setModalWorking(false);
    }
  }

  async function handleReanalysis() {
    if (!selectedSubmission) return;
    setModalWorking(true);
    setDetailsError("");
    try {
      await requestAIReanalysis(selectedSubmission.id, type);
      const refreshed = await getAIVerificationDetails(selectedSubmission.id, type);
      setDetails(refreshed);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setDetailsError(
        error instanceof Error
          ? error.message
          : "Re-analysis could not be completed.",
      );
    } finally {
      setModalWorking(false);
    }
  }

  function resetFilters() {
    setProjectId("");
    setStartDate("");
    setEndDate("");
    setStatusFilter("");
    setSearch("");
    setPage(1);
  }

  const selectedAnalysis = details?.analysis ?? null;
  const detailStatus = getAnalysisStatus(selectedAnalysis);

  return (
    <section className="ai-verification-section">
      <PageHeader
        eyebrow="ADMIN WORKSPACE"
        title="AI Verification Center"
        description="Monitor AI-powered work verification, review safety findings, and identify submissions requiring Admin attention."
      />

      <section className="ai-system-status" aria-live="polite">
        <span className="ai-system-status-icon">
          <DashboardIcon name="verification" />
        </span>
        <div>
          <strong>AI system status</strong>
          <p>
            {systemStatus
              ? systemStatus.message
              : systemStatusError || "Checking backend-confirmed AI configuration…"}
          </p>
        </div>
        <span
          className={`ai-system-pill ${
            systemStatus?.status === "CONFIGURED_UNVERIFIED"
              ? "is-configured"
              : systemStatus?.status === "NOT_CONFIGURED" || systemStatusError
                ? "is-unavailable"
                : "is-checking"
          }`}
        >
          {systemStatus?.status === "CONFIGURED_UNVERIFIED"
            ? "Configured · not health-checked"
            : systemStatus?.status === "NOT_CONFIGURED"
              ? "Not configured"
              : systemStatusError
                ? "Status unavailable"
                : "Checking"}
        </span>
      </section>

      {summaryError && (
        <div className="ai-inline-error" role="alert">
          Summary unavailable: {summaryError}
        </div>
      )}
      <section className="ai-summary-grid" aria-label="AI verification summary">
        {overviewCards.map((card) => (
          <StatCard
            key={card.label}
            stat={{
              label: card.label,
              value: summaryLoading ? "—" : card.value,
              icon: card.icon,
              tone: card.tone,
            }}
          />
        ))}
      </section>

      <section className="ai-verification-panel">
        <Tabs
          tabs={verificationTabs}
          value={type}
          onChange={(value) => {
            setType(value as AIVerificationType);
            setPage(1);
          }}
          label="Verification type"
          idPrefix="ai-verification-tab"
        />
        <div
          id="ai-verification-tab-panel"
          role="tabpanel"
          aria-labelledby={`ai-verification-tab-${type.toLowerCase().replaceAll("_", "-")}`}
          className="ai-verification-tab-panel"
        >
          <div className="ai-verification-toolbar">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              label="Search verification submissions"
              placeholder="Search worker, project, or description"
            />
            <FilterDropdown
              label="Filter by project"
              value={projectId}
              onChange={(value) => {
                setProjectId(value);
                setPage(1);
              }}
              options={projectOptions}
            />
            <FilterDropdown
              label="Filter by AI analysis status"
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value);
                setPage(1);
              }}
              options={statusOptions}
            />
            <label className="ai-date-filter">
              <span>Submitted from</span>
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
            <label className="ai-date-filter">
              <span>Submitted to</span>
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
              className="ai-reset-button"
              onClick={resetFilters}
            >
              Reset
            </button>
          </div>
          {projectsError && (
            <p className="ai-projects-warning" role="status">
              {projectsError} The project filter may be incomplete.
            </p>
          )}

          <div className="ai-table-heading">
            <div>
              <h3>
                {type === "PROOF_OF_WORK"
                  ? "Proof-of-work submissions"
                  : "Safety verification submissions"}
              </h3>
              <p>
                {type === "PROOF_OF_WORK"
                  ? "AI can assess only visible photographic evidence; it cannot verify hidden or unobservable work."
                  : "Image-based observations are limited. No finding can establish that a site is safe."}
              </p>
            </div>
            {!listLoading && !listError && <span>{total} submissions</span>}
          </div>

          {listLoading ? (
            <LoadingState label="Loading AI verification records…" />
          ) : listError ? (
            <div className="ai-inline-error" role="alert">
              <p>{listError}</p>
              <button
                type="button"
                className="ai-reset-button"
                onClick={() => setRefreshKey((current) => current + 1)}
              >
                Try again
              </button>
            </div>
          ) : submissions.length === 0 ? (
            <EmptyState
              title={
                debouncedSearch || projectId || startDate || endDate || statusFilter
                  ? "No submissions match these filters"
                  : "No submissions found"
              }
              description="Submissions matching the selected filters will appear here. AI results are shown only when the backend has stored an analysis."
              icon={<DashboardIcon name="verification" />}
            />
          ) : (
            <>
              <DataTable
                columns={columns}
                rows={submissions}
                getRowKey={(row) => row.id}
                label={
                  type === "PROOF_OF_WORK"
                    ? "Proof-of-work verification submissions"
                    : "Safety verification submissions"
                }
              />
              <div className="ai-pagination">
                <span>
                  Page {page} of {totalPages} · {total} submissions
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
      </section>

      {selectedSubmission && (
        <div
          className="ai-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDetails();
          }}
        >
          <section
            className="ai-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-details-title"
          >
            <header className="ai-details-header">
              <div>
                <p>AI verification details · advisory only</p>
                <h2 id="ai-details-title">
                  {details?.submission.project?.name ??
                    selectedSubmission.project?.name ??
                    "Submission details"}
                </h2>
              </div>
              <button
                type="button"
                className="ai-modal-close"
                onClick={closeDetails}
                disabled={modalWorking}
                aria-label="Close verification details"
              >
                ×
              </button>
            </header>

            {detailsLoading ? (
              <LoadingState label="Loading submission and analysis details…" />
            ) : detailsError && !details ? (
              <div className="ai-inline-error" role="alert">{detailsError}</div>
            ) : details ? (
              <>
                <div className="ai-detail-context">
                  <div>
                    <span>Worker</span>
                    <strong>{details.submission.worker?.fullName ?? "Unknown worker"}</strong>
                    <small>{details.submission.worker?.email ?? "Email unavailable"}</small>
                  </div>
                  <div>
                    <span>Project</span>
                    <strong>{details.submission.project?.name ?? "Unknown project"}</strong>
                    <small>{details.submission.project?.siteAddress ?? "Site address unavailable"}</small>
                  </div>
                  <div>
                    <span>Submission date</span>
                    <strong>{formatDate(details.submission.submittedAt)}</strong>
                  </div>
                  <div>
                    <span>Daily Report status · separate from AI</span>
                    <strong>{details.submission.submissionStatus}</strong>
                  </div>
                </div>

                <section className="ai-detail-block">
                  <h3>Reported work</h3>
                  <p>{details.submission.description}</p>
                </section>

                <section className="ai-detail-block">
                  <h3>Original uploaded photographs</h3>
                  {details.submission.images.length ? (
                    <div className="ai-photo-grid">
                      {details.submission.images.map((image, index) => (
                        <a
                          href={image.url}
                          target="_blank"
                          rel="noreferrer"
                          key={`${image.url}-${index}`}
                        >
                          <Image
                            src={image.url}
                            alt={`Original submission photograph ${index + 1}`}
                            width={600}
                            height={400}
                            unoptimized
                          />
                          <span>Open original · Photo {index + 1}</span>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p>No photographs were attached to this submission.</p>
                  )}
                </section>

                <section className="ai-detail-block">
                  <div className="ai-detail-heading">
                    <div>
                      <h3>AI findings</h3>
                      <p>
                        {type === "SAFETY"
                          ? "Visible observations, possible concerns, and unverified items are intentionally kept distinct."
                          : "Findings describe visible support only; they do not verify hidden or unobservable work."}
                      </p>
                    </div>
                    <AnalysisStatus status={detailStatus} />
                  </div>

                  {selectedAnalysis ? (
                    <>
                      <div className="ai-analysis-meta">
                        <div>
                          <span>Confidence</span>
                          <strong>{formatConfidence(selectedAnalysis.confidence)}</strong>
                        </div>
                        <div>
                          <span>Risk level</span>
                          <RiskBadge risk={selectedAnalysis.riskLevel} />
                        </div>
                        <div>
                          <span>Model</span>
                          <strong>{selectedAnalysis.model ?? "Unavailable"}</strong>
                        </div>
                      </div>
                      {selectedAnalysis.summary && (
                        <p className="ai-analysis-summary">{selectedAnalysis.summary}</p>
                      )}
                      {selectedAnalysis.findings.length ? (
                        <div className="ai-findings-list">
                          {selectedAnalysis.findings.map((finding) => (
                            <FindingCard
                              key={finding.id}
                              finding={finding}
                              images={details.submission.images}
                              disabled={modalWorking}
                              onReview={(action) =>
                                void handleFindingReview(finding, action)
                              }
                            />
                          ))}
                        </div>
                      ) : (
                        <p className="ai-no-findings">
                          No findings were returned. This is not confirmation that
                          work is complete or that a site is safe.
                        </p>
                      )}
                      {selectedAnalysis.warnings.length > 0 && (
                        <div className="ai-limitations">
                          <h4>Warnings and limitations</h4>
                          <ul>
                            {selectedAnalysis.warnings.map((warning, index) => (
                              <li key={`${warning}-${index}`}>{warning}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="ai-notes">
                        <h4>Admin review notes</h4>
                        {selectedAnalysis.adminNotes.length > 0 ? (
                          <ul className="ai-note-list">
                            {selectedAnalysis.adminNotes.map((note, index) => (
                              <li key={`${note.createdAt}-${index}`}>
                                <p>{note.note}</p>
                                <time>{formatDate(note.createdAt)}</time>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>No Admin notes have been added to this analysis.</p>
                        )}
                        <label htmlFor="ai-admin-note">Add a review note</label>
                        <textarea
                          id="ai-admin-note"
                          value={noteDraft}
                          onChange={(event) => setNoteDraft(event.target.value)}
                          maxLength={2000}
                          rows={3}
                          placeholder="Record context or follow-up for this AI analysis…"
                        />
                        <button
                          type="button"
                          className="ai-primary-button"
                          disabled={modalWorking || !noteDraft.trim()}
                          onClick={() => void handleAddNote()}
                        >
                          {modalWorking ? "Saving…" : "Add note"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="ai-not-configured-state">
                      <p>
                        {detailStatus === "NOT_ANALYZED"
                          ? "No AI analysis exists for this submission and verification type."
                          : "No findings are available for this analysis."}
                      </p>
                      {detailStatus === "FAILED" && (
                        <p>
                          {selectedSubmission.analysis?.failureMessage ??
                            "The previous analysis did not produce findings."}
                        </p>
                      )}
                    </div>
                  )}

                  {detailsError && (
                    <p className="ai-inline-error" role="alert">{detailsError}</p>
                  )}

                  {selectedAnalysis?.failureMessage && (
                    <p className="ai-inline-error" role="status">
                      {selectedAnalysis.failureMessage}
                    </p>
                  )}

                  <div className="ai-details-actions">
                    <button
                      type="button"
                      className="ai-secondary-button"
                      disabled={
                        modalWorking ||
                        systemStatus?.status !== "CONFIGURED_UNVERIFIED"
                      }
                      onClick={() => void handleReanalysis()}
                    >
                      {modalWorking ? "Working…" : "Request re-analysis"}
                    </button>
                    {systemStatus?.status === "NOT_CONFIGURED" && (
                      <span>
                        Gemini is not configured. Re-analysis is unavailable.
                      </span>
                    )}
                  </div>
                </section>
              </>
            ) : null}
          </section>
        </div>
      )}
    </section>
  );
}

function FindingCard({
  finding,
  images,
  disabled,
  onReview,
}: {
  finding: AIFinding;
  images: AIVerificationDetails["submission"]["images"];
  disabled: boolean;
  onReview: (
    action: Exclude<AIFindingReviewStatus, "NEEDS_REVIEW">,
  ) => void;
}) {
  return (
    <article className={`ai-finding-card ai-finding-${finding.kind.toLowerCase()}`}>
      <div className="ai-finding-heading">
        <div>
          <span className={`ai-finding-kind ai-kind-${finding.kind.toLowerCase()}`}>
            {findingKindLabels[finding.kind]}
          </span>
          <h4>{finding.title}</h4>
        </div>
        <RiskBadge risk={finding.riskLevel} />
      </div>
      <p>{finding.description}</p>
      <div className="ai-finding-meta">
        <span>Finding confidence: {formatConfidence(finding.confidence)}</span>
        <span>
          Admin review: {finding.reviewStatus.replaceAll("_", " ").toLowerCase()}
        </span>
      </div>
      {finding.evidence.length > 0 && (
        <div className="ai-evidence-list">
          <strong>Supporting image evidence</strong>
          {finding.evidence.map((evidence, index) => {
            const image = images[evidence.imageIndex];
            return (
              <div key={`${evidence.imageIndex}-${index}`}>
                {image && (
                  <a
                    href={image.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open original photograph ${evidence.imageIndex + 1}`}
                  >
                    Photo {evidence.imageIndex + 1}
                  </a>
                )}
                <span>{evidence.description}</span>
              </div>
            );
          })}
        </div>
      )}
      {finding.reviewNote && (
        <p className="ai-finding-review-note">Admin note: {finding.reviewNote}</p>
      )}
      <div className="ai-finding-actions">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onReview("CONFIRMED")}
        >
          Confirm finding
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onReview("INCORRECT")}
        >
          Mark incorrect
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onReview("MANUAL_INSPECTION")}
        >
          Request manual inspection
        </button>
      </div>
    </article>
  );
}
