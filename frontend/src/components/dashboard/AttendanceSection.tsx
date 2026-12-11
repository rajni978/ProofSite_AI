"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getAttendanceRecords,
  type AttendanceRecord,
} from "@/services/attendance.service";
import { listProjects } from "@/services/projects.service";
import type { Project } from "@/types/projects";
import { DataTable } from "./DataTable";
import { EmptyState } from "./EmptyState";

const PAGE_SIZE = 10;

type StatusFilter = "ALL" | "CHECKED_IN" | "CHECKED_OUT";

function getLocalDate() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000)
    .toISOString()
    .slice(0, 10);
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Invalid date"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function formatTimestamp(value: string | null) {
  if (!value) return "Not checked out";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid timestamp";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTime(value: string | null) {
  if (!value) return "--";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getDuration(record: AttendanceRecord) {
  if (!record.checkOutAt) return "In Progress";

  const start = new Date(record.checkInAt).getTime();
  const end = new Date(record.checkOutAt).getTime();

  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return "Unavailable";
  }

  const totalMinutes = Math.floor((end - start) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours}h ${minutes}m`;
}

function getGpsStatus(record: AttendanceRecord) {
  const distance = record.checkInLocation?.distanceFromSite;

  if (typeof distance !== "number") return "Unavailable";

  return distance <= record.geofenceRadius
    ? "Within Geofence"
    : "Outside Geofence";
}

function GpsBadge({ record }: { record: AttendanceRecord }) {
  const status = getGpsStatus(record);

  return (
    <span
      className={`attendance-gps-badge ${
        status === "Within Geofence"
          ? "attendance-gps-valid"
          : status === "Outside Geofence"
            ? "attendance-gps-invalid"
            : "attendance-gps-unknown"
      }`}
    >
      <span className="status-dot" />
      {status}
    </span>
  );
}

function AttendanceStatus({ status }: { status: AttendanceRecord["status"] }) {
  return (
    <span
      className={`attendance-status attendance-status-${status.toLowerCase()}`}
    >
      <span className="status-dot" />
      {status === "CHECKED_IN" ? "Checked In" : "Checked Out"}
    </span>
  );
}

function LocationDetails({
  title,
  location,
}: {
  title: string;
  location: AttendanceRecord["checkInLocation"] | null;
}) {
  return (
    <div className="attendance-detail-card">
      <h4>{title}</h4>

      {location ? (
        <dl className="attendance-detail-list">
          <div>
            <dt>Latitude</dt>
            <dd>{location.latitude}</dd>
          </div>
          <div>
            <dt>Longitude</dt>
            <dd>{location.longitude}</dd>
          </div>
          <div>
            <dt>GPS accuracy</dt>
            <dd>{location.accuracy} metres</dd>
          </div>
          <div>
            <dt>Distance from site</dt>
            <dd>
              {typeof location.distanceFromSite === "number"
                ? `${location.distanceFromSite} metres`
                : "Not available"}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="section-caption">No location data available.</p>
      )}
    </div>
  );
}

function AttendanceDetails({
  record,
  onClose,
}: {
  record: AttendanceRecord;
  onClose: () => void;
}) {
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  return (
    <div
      className="attendance-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="attendance-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="attendance-modal-title"
      >
        <div className="attendance-modal-header">
          <div>
            <p className="attendance-eyebrow">ATTENDANCE RECORD</p>
            <h2 id="attendance-modal-title">Attendance details</h2>
            <p className="section-caption">
              Complete check-in and location information.
            </p>
          </div>

          <button
            type="button"
            className="attendance-close-button"
            onClick={onClose}
            aria-label="Close attendance details"
          >
            ×
          </button>
        </div>

        <div className="attendance-detail-grid">
          <div className="attendance-detail-card">
            <h4>Worker information</h4>
            <dl className="attendance-detail-list">
              <div>
                <dt>Full name</dt>
                <dd>{record.worker?.fullName ?? "Not available"}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{record.worker?.email ?? "Not available"}</dd>
              </div>
            </dl>
          </div>

          <div className="attendance-detail-card">
            <h4>Project information</h4>
            <dl className="attendance-detail-list">
              <div>
                <dt>Project</dt>
                <dd>{record.project?.name ?? "Unknown project"}</dd>
              </div>
              <div>
                <dt>Site address</dt>
                <dd>{record.project?.siteAddress ?? "Not available"}</dd>
              </div>
              <div>
                <dt>Work date</dt>
                <dd>{formatDate(record.workDate)}</dd>
              </div>
              <div>
                <dt>Geofence radius</dt>
                <dd>{record.geofenceRadius} metres</dd>
              </div>
            </dl>
          </div>

          <div className="attendance-detail-card">
            <h4>Check-in and check-out</h4>
            <dl className="attendance-detail-list">
              <div>
                <dt>Check-in</dt>
                <dd>{formatTimestamp(record.checkInAt)}</dd>
              </div>
              <div>
                <dt>Check-out</dt>
                <dd>{formatTimestamp(record.checkOutAt)}</dd>
              </div>
              <div>
                <dt>Total duration</dt>
                <dd>{getDuration(record)}</dd>
              </div>
              <div>
                <dt>Attendance status</dt>
                <dd>
                  <AttendanceStatus status={record.status} />
                </dd>
              </div>
            </dl>
          </div>

          <div className="attendance-detail-card">
            <h4>GPS assessment</h4>
            <p>
              <GpsBadge record={record} />
            </p>
            <p className="section-caption">
              Geofence status is calculated from the recorded check-in
              distance and configured project radius. It is not an independent
              GPS authenticity verification.
            </p>
          </div>

          <LocationDetails
            title="Check-in location"
            location={record.checkInLocation}
          />

          <LocationDetails
            title="Check-out location"
            location={record.checkOutLocation}
          />
        </div>

        <div className="attendance-modal-footer">
          <button
            type="button"
            className="button-primary"
            onClick={onClose}
          >
            Close details
          </button>
        </div>
      </section>
    </div>
  );
}

export function AttendanceSection() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedDate, setSelectedDate] = useState(getLocalDate);
  const [projectFilter, setProjectFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [search, setSearch] = useState("");
  const [selectedRecord, setSelectedRecord] =
    useState<AttendanceRecord | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [projectError, setProjectError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadProjects() {
      try {
        const response = await listProjects();

        if (!cancelled) {
          setProjects(response.projects);
          setProjectError("");
        }
      } catch (err) {
        if (!cancelled) {
          setProjectError(
            err instanceof Error
              ? err.message
              : "Unable to load projects.",
          );
        }
      }
    }

    loadProjects();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadAttendance() {
      setLoading(true);
      setError("");

      try {
        const response = await getAttendanceRecords({
          projectId: projectFilter || undefined,
          workDate: selectedDate || undefined,
        });

        if (!cancelled) {
          setRecords(response);
        }
      } catch (err) {
        if (!cancelled) {
          setRecords([]);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load attendance records.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadAttendance();

    return () => {
      cancelled = true;
    };
  }, [projectFilter, selectedDate, refreshKey]);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records.filter((record) => {
      const matchesStatus =
        statusFilter === "ALL" || record.status === statusFilter;

      const matchesSearch =
        !query ||
        record.worker?.fullName?.toLowerCase().includes(query) ||
        record.worker?.email?.toLowerCase().includes(query);

      return matchesStatus && matchesSearch;
    });
  }, [records, search, statusFilter]);

  const summary = useMemo(
    () => ({
      total: records.length,
      checkedIn: records.filter((record) => record.status === "CHECKED_IN")
        .length,
      checkedOut: records.filter((record) => record.status === "CHECKED_OUT")
        .length,
      incomplete: records.filter((record) => !record.checkOutAt).length,
    }),
    [records],
  );

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));

  const paginatedRecords = filteredRecords.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const columns = [
    {
      key: "worker",
      header: "Worker",
      cell: (record: AttendanceRecord) => (
        <div className="attendance-worker-cell">
          <strong>{record.worker?.fullName ?? "Unknown worker"}</strong>
          <span>{record.worker?.email ?? "Email unavailable"}</span>
        </div>
      ),
    },
    {
      key: "project",
      header: "Project",
      cell: (record: AttendanceRecord) =>
        record.project?.name ?? "Unknown project",
    },
    {
      key: "workDate",
      header: "Work date",
      cell: (record: AttendanceRecord) => formatDate(record.workDate),
    },
    {
      key: "checkIn",
      header: "Check-in",
      cell: (record: AttendanceRecord) => formatTime(record.checkInAt),
    },
    {
      key: "checkOut",
      header: "Check-out",
      cell: (record: AttendanceRecord) => formatTime(record.checkOutAt),
    },
    {
      key: "duration",
      header: "Duration",
      cell: (record: AttendanceRecord) => getDuration(record),
    },
    {
      key: "status",
      header: "Status",
      cell: (record: AttendanceRecord) => (
        <AttendanceStatus status={record.status} />
      ),
    },
    {
      key: "gps",
      header: "GPS",
      cell: (record: AttendanceRecord) => <GpsBadge record={record} />,
    },
    {
      key: "details",
      header: "Details",
      cell: (record: AttendanceRecord) => (
        <button
          type="button"
          className="attendance-view-button"
          onClick={() => setSelectedRecord(record)}
        >
          View details
        </button>
      ),
    },
  ];

  return (
    <div className="attendance-section">
      <div className="attendance-section-heading">
        <div>
          <p className="attendance-eyebrow">WORKFORCE MONITORING</p>
          <h2>Attendance Management</h2>
          <p className="section-caption">
            Monitor worker check-ins, working hours and site locations.
          </p>
        </div>
      </div>

      <div className="attendance-summary-grid">
        <article className="attendance-stat-card">
          <span className="attendance-stat-label">TOTAL RECORDS</span>
          <strong>{summary.total}</strong>
          <span>Records in selected scope</span>
        </article>

        <article className="attendance-stat-card">
          <span className="attendance-stat-label">CURRENTLY CHECKED IN</span>
          <strong>{summary.checkedIn}</strong>
          <span>Active attendance records</span>
        </article>

        <article className="attendance-stat-card">
          <span className="attendance-stat-label">CHECKED OUT</span>
          <strong>{summary.checkedOut}</strong>
          <span>Completed check-outs</span>
        </article>

        <article className="attendance-stat-card">
          <span className="attendance-stat-label">INCOMPLETE RECORDS</span>
          <strong>{summary.incomplete}</strong>
          <span>Records without check-out</span>
        </article>
      </div>

      <section className="dashboard-panel attendance-directory">
        <div className="attendance-directory-heading">
          <div>
            <h3>Attendance records</h3>
            <p className="section-caption">
              Filter and inspect organization attendance records.
            </p>
          </div>

          <button
            type="button"
            className="attendance-reset-button"
            onClick={() => {
              setSelectedDate(getLocalDate());
              setProjectFilter("");
              setStatusFilter("ALL");
              setSearch("");
              setCurrentPage(1);
            }}
          >
            Reset filters
          </button>
        </div>

        <div className="attendance-filters">
          <label>
            <span>Project</span>
            <select
              value={projectFilter}
              onChange={(event) => {
                setProjectFilter(event.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Work date</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => {
                setSelectedDate(event.target.value);
                setCurrentPage(1);
              }}
            />
          </label>

          <label>
            <span>Attendance status</span>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as StatusFilter);
                setCurrentPage(1);
              }}
            >
              <option value="ALL">All Statuses</option>
              <option value="CHECKED_IN">Checked In</option>
              <option value="CHECKED_OUT">Checked Out</option>
            </select>
          </label>

          <label>
            <span>Search worker</span>
            <input
              type="search"
              placeholder="Name or email..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
              }}
            />
          </label>
        </div>

        {projectError && (
          <p className="dashboard-error-state" role="alert">
            Project filter unavailable: {projectError}
          </p>
        )}

        {error && (
          <div className="attendance-error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="attendance-reset-button"
              onClick={() => {
                setRefreshKey((value) => value + 1);
              }}
            >
              Change filters to retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="attendance-loading" role="status">
            <span className="attendance-spinner" />
            Loading attendance records...
          </div>
        ) : error ? null : filteredRecords.length === 0 ? (
          <EmptyState
            title="No attendance records found"
            description={
              records.length > 0
                ? "No records match your worker search or status filter."
                : "There are no attendance records for the selected date and project."
            }
          />
        ) : (
          <>
            <div className="attendance-results-count">
              Showing {paginatedRecords.length} of {filteredRecords.length}{" "}
              records
            </div>

            <DataTable
              columns={columns}
              rows={paginatedRecords}
              getRowKey={(record) => record.id}
              label="Admin attendance records"
            />

            <div className="attendance-pagination">
              <span>
                Page {currentPage} of {totalPages}
              </span>

              <div>
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() =>
                    setCurrentPage((page) => Math.max(1, page - 1))
                  }
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() =>
                    setCurrentPage((page) => Math.min(totalPages, page + 1))
                  }
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {selectedRecord && (
        <AttendanceDetails
          record={selectedRecord}
          onClose={() => setSelectedRecord(null)}
        />
      )}
    </div>
  );
}
