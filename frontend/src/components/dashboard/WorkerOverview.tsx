
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { dashboardPreviewData } from "@/data/dashboard-mock-data";
import type { WorkerTaskPreview } from "@/types/dashboard";
import {
  getMyAttendance,
  type AttendanceRecord,
} from "@/services/attendance.service";
import {
  getMyAssignedProjects,
  type WorkerAssignedProject,
} from "@/services/workers.service";
import { ConfirmationDialog } from "./ConfirmationDialog";
import { DashboardIcon } from "./DashboardIcon";
import { DataTable } from "./DataTable";
import { StatusBadge } from "./StatusBadge";
import { Toast } from "./Toast";

interface DialogContent {
  title: string;
  description: string;
}

function formatTime(value: string | null): string {
  if (!value) return "Not checked out";

  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00+05:30`);

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export function WorkerOverview({ fullName }: { fullName: string }) {
  const firstName = fullName.trim().split(/\s+/)[0] || "there";

  const [projects, setProjects] = useState<WorkerAssignedProject[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [dialog, setDialog] = useState<DialogContent | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadWorkerData() {
      try {
        setIsLoading(true);
        setLoadError(null);

        const [projectData, attendanceData] = await Promise.all([
          getMyAssignedProjects(),
          getMyAttendance(),
        ]);

        if (cancelled) return;

        setProjects(projectData);
        setAttendance(attendanceData);

        if (projectData.length > 0) {
          setSelectedProjectId(projectData[0].id);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load your dashboard data",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadWorkerData();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedProject = projects.find(
    (project) => project.id === selectedProjectId,
  );

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const selectedAttendance = useMemo(
    () =>
      attendance.find(
        (record) =>
          (record.project?.id === selectedProjectId ||
            record.project?._id === selectedProjectId) &&
          record.workDate === today,
      ),
    [attendance, selectedProjectId, today],
  );

  const isCheckedIn = selectedAttendance?.status === "CHECKED_IN";

  const dismissToast = useCallback(() => setToastMessage(null), []);
  const closeDialog = useCallback(() => setDialog(null), []);

  const acknowledgePreview = useCallback(() => {
    setDialog(null);
    setToastMessage("This feature is currently a preview.");
  }, []);

  const attendanceColumns = [
    {
      key: "date",
      header: "Date",
      cell: (entry: AttendanceRecord) => formatDate(entry.workDate),
    },
    {
      key: "project",
      header: "Project",
      cell: (entry: AttendanceRecord) => entry.project?.name ?? "Unknown project",
    },
    {
      key: "in",
      header: "In",
      cell: (entry: AttendanceRecord) => formatTime(entry.checkInAt),
    },
    {
      key: "out",
      header: "Out",
      cell: (entry: AttendanceRecord) => formatTime(entry.checkOutAt),
    },
    {
      key: "status",
      header: "Status",
      cell: (entry: AttendanceRecord) => (
        <StatusBadge
          status={entry.status === "CHECKED_OUT" ? "Verified" : "Pending"}
        />
      ),
    },
  ];

  function showTaskDetails(task: WorkerTaskPreview) {
    setDialog({
      title: "Task details preview",
      description: `${task.title} for ${task.project}, due ${task.due}. This is illustrative task data; task updates are not connected.`,
    });
  }

  return (
    <div className="dashboard-overview worker-overview">
      <div className="overview-welcome worker-welcome">
        <div>
          <p className="preview-label">
            <span />
            Worker workspace
          </p>

          <h2>Good morning, {firstName}</h2>

          <p>
            {selectedProject
              ? `Your current assignment: ${selectedProject.name}`
              : "Your workday at a glance."}
          </p>
        </div>

        <div className="attendance-status-card">
          <span className="attendance-status-icon">
            <DashboardIcon name="attendance" />
          </span>

          <span className="attendance-status-copy">
            <span>Today&apos;s attendance</span>
            <strong>
              {isLoading
                ? "Loading..."
                : isCheckedIn
                  ? `Checked in · ${formatTime(selectedAttendance!.checkInAt)}`
                  : selectedAttendance
                    ? "Checked out"
                    : "Not checked in"}
            </strong>
            <em>
              {selectedProject
                ? selectedProject.name
                : "Select an assigned project"}
            </em>
          </span>

          <StatusBadge
            status={
              isCheckedIn
                ? "Pending"
                : selectedAttendance
                  ? "Verified"
                  : "Incomplete"
            }
          />
        </div>
      </div>

      <section
        className="worker-checkin-card"
        aria-labelledby="worker-checkin-heading"
      >
        <span className="worker-checkin-icon">
          <DashboardIcon name="checkin" />
        </span>

        <div className="worker-checkin-copy">
          <p className="page-eyebrow">Attendance</p>
          <h2 id="worker-checkin-heading">
            {isCheckedIn ? "You're checked in" : "Ready for your site check-in?"}
          </h2>

          <p>
            {selectedProject
              ? `Selected site: ${selectedProject.name}`
              : "Select an assigned project to continue."}
          </p>
        </div>

        <button
          type="button"
          className="button-primary"
          disabled
          title="GPS check-in will be connected in the next step"
        >
          {isCheckedIn ? "Check-out coming next" : "Check-in coming next"}
        </button>
      </section>

      <div className="worker-overview-grid">
        <section
          className="dashboard-panel worker-project-panel"
          aria-labelledby="assigned-project-heading"
        >
          <div className="panel-heading-row">
            <div>
              <h2 id="assigned-project-heading" className="section-title">
                Assigned projects
              </h2>
              <p className="section-caption">
                Your active project assignments
              </p>
            </div>

            <span className="sample-pill">Live</span>
          </div>

          {isLoading ? (
            <p>Loading your assigned projects...</p>
          ) : loadError ? (
            <p role="alert">{loadError}</p>
          ) : projects.length === 0 ? (
            <p>You don&apos;t have any active project assignments yet.</p>
          ) : (
            <>
              <label htmlFor="worker-project-select">
                Select project
              </label>

              <select
                id="worker-project-select"
                value={selectedProjectId}
                onChange={(event) =>
                  setSelectedProjectId(event.target.value)
                }
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>

              {selectedProject && (
                <div className="worker-project-details">
                  <div>
                    <span>Project</span>
                    <strong>{selectedProject.name}</strong>
                  </div>

                  <div>
                    <span>Site address</span>
                    <strong>{selectedProject.siteAddress}</strong>
                  </div>

                  <div>
                    <span>Location</span>
                    <strong>{selectedProject.location}</strong>
                  </div>

                  <div>
                    <span>Geofence radius</span>
                    <strong>{selectedProject.geofenceRadius} metres</strong>
                  </div>

                  <div>
                    <span>GPS attendance</span>
                    <strong>
                      {selectedProject.latitude !== null &&
                      selectedProject.longitude !== null
                        ? "Configured"
                        : "Not configured"}
                    </strong>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        <section
          className="dashboard-panel safety-checklist-panel"
          aria-labelledby="safety-checklist-heading"
        >
          <div className="panel-heading-row">
            <div>
              <h2 id="safety-checklist-heading" className="section-title">
                Safety checklist
              </h2>
              <p className="section-caption">
                Daily site-readiness preview
              </p>
            </div>

            <span className="safety-shield">
              <DashboardIcon name="safety" />
            </span>
          </div>

          <div className="safety-score">
            <strong>
              {dashboardPreviewData.workerSafetyComplete}/
              {dashboardPreviewData.workerSafetyTotal}
            </strong>
            <span>
              items marked complete <em>· sample</em>
            </span>
          </div>

          <div className="progress-track safety-progress">
            <span
              className="progress-fill progress-fill-teal"
              style={{
                width: `${
                  (dashboardPreviewData.workerSafetyComplete /
                    dashboardPreviewData.workerSafetyTotal) *
                  100
                }%`,
              }}
            />
          </div>

          <ul className="safety-checklist">
            {dashboardPreviewData.workerSafetyItems.map((item) => (
              <li key={item.id}>
                <span
                  className={`checklist-check${
                    item.complete ? " is-complete" : ""
                  }`}
                >
                  {item.complete && (
                    <svg
                      viewBox="0 0 16 16"
                      width="12"
                      height="12"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="m3 8 3.2 3.2L13 4.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </span>

                <span>{item.label}</span>
              </li>
            ))}
          </ul>

          <p className="preview-note">
            Checklist preview only. No safety records have been submitted.
          </p>
        </section>
      </div>

      <div className="worker-overview-grid worker-lower-grid">
        <section
          className="dashboard-panel"
          aria-labelledby="attendance-history-heading"
        >
          <div className="panel-heading-row">
            <div>
              <h2 id="attendance-history-heading" className="section-title">
                Recent attendance
              </h2>
              <p className="section-caption">Your actual attendance history</p>
            </div>

            <span className="sample-pill">Live</span>
          </div>

          {isLoading ? (
            <p>Loading attendance history...</p>
          ) : loadError ? (
            <p role="alert">{loadError}</p>
          ) : attendance.length === 0 ? (
            <p>No attendance records found yet.</p>
          ) : (
            <DataTable
              columns={attendanceColumns}
              rows={attendance}
              getRowKey={(entry) => entry.id}
              label="Worker attendance history"
            />
          )}
        </section>

        <section
          className="dashboard-panel"
          aria-labelledby="tasks-heading"
        >
          <div className="panel-heading-row">
            <div>
              <h2 id="tasks-heading" className="section-title">
                Assigned tasks
              </h2>
              <p className="section-caption">Work items · sample preview</p>
            </div>

            <span className="sample-pill">Preview</span>
          </div>

          <div className="worker-task-list">
            {dashboardPreviewData.workerTasks.map((task) => (
              <article className="worker-task" key={task.id}>
                <span className="task-marker" />

                <div className="worker-task-copy">
                  <h3>{task.title}</h3>
                  <p>
                    {task.project} <span>·</span> Due {task.due}
                  </p>
                </div>

                <StatusBadge status={task.status} />

                <button
                  type="button"
                  className="table-action"
                  onClick={() => showTaskDetails(task)}
                  aria-label={`View task details for ${task.title}`}
                >
                  Details
                </button>
              </article>
            ))}
          </div>
        </section>
      </div>

      <p className="dashboard-disclaimer">
        Project assignments and attendance history are connected to live data.
        Safety and task records are still illustrative previews.
      </p>

      <ConfirmationDialog
        open={dialog !== null}
        title={dialog?.title ?? ""}
        description={dialog?.description ?? ""}
        confirmLabel="Understood"
        onConfirm={acknowledgePreview}
        onClose={closeDialog}
      />

      {toastMessage && (
        <Toast message={toastMessage} onDismiss={dismissToast} />
      )}
    </div>
  );
}
