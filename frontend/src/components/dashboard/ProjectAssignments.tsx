"use client";

import { useCallback, useEffect, useState } from "react";
import { FormError } from "@/components/auth/FormError";
import {
  assignSubcontractor,
  listOrganizationSubcontractors,
  listProjectAssignments,
  removeProjectAssignment,
  type ProjectAssignment,
  type Subcontractor,
} from "@/services/projects.service";

export function ProjectAssignments({
  projectId,
}: {
  projectId: string;
}) {
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [assignments, setAssignments] = useState<ProjectAssignment[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setError("");

    try {
      const [usersResponse, assignmentsResponse] = await Promise.all([
        listOrganizationSubcontractors(),
        listProjectAssignments(projectId),
      ]);

      setSubcontractors(usersResponse.subcontractors);
      setAssignments(assignmentsResponse.assignments);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load project assignments.",
      );
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    let active = true;

    async function fetchInitialData() {
      try {
        const [usersResponse, assignmentsResponse] = await Promise.all([
          listOrganizationSubcontractors(),
          listProjectAssignments(projectId),
        ]);

        if (active) {
          setSubcontractors(usersResponse.subcontractors);
          setAssignments(assignmentsResponse.assignments);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load project assignments.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchInitialData();

    return () => {
      active = false;
    };
  }, [projectId]);

  const activeAssignments = assignments.filter(
    (assignment) => assignment.status === "ACTIVE",
  );

  const assignedIds = new Set(
    activeAssignments.map((assignment) => assignment.subcontractorId),
  );

  const availableSubcontractors = subcontractors.filter(
    (user) => !assignedIds.has(user.id),
  );

  async function handleAssign() {
    if (!selectedId) {
      setError("Select a subcontractor first.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await assignSubcontractor(projectId, selectedId);
      setSelectedId("");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not assign subcontractor.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(assignmentId: string) {
    if (
      !window.confirm(
        "Are you sure you want to remove this subcontractor from the project?",
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      await removeProjectAssignment(projectId, assignmentId);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not remove subcontractor.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section className="dashboard-panel">
        <h2 className="section-title">Project Subcontractors</h2>
        <p>Loading subcontractors...</p>
      </section>
    );
  }

  return (
    <section className="dashboard-panel">
      <h2 className="section-title">Project Subcontractors</h2>

      <p>
        Assign active subcontractors from your organization to this project.
      </p>

      {error && <FormError message={error} />}

      <div className="project-assignment-controls">
        <select
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
          disabled={saving || availableSubcontractors.length === 0}
          aria-label="Select subcontractor"
        >
          <option value="">Select a subcontractor</option>

          {availableSubcontractors.map((user) => (
            <option key={user.id} value={user.id}>
              {user.fullName} ({user.email})
            </option>
          ))}
        </select>

        <button
          type="button"
          className="button-primary"
          onClick={handleAssign}
          disabled={saving || !selectedId}
        >
          {saving ? "Please wait..." : "Assign subcontractor"}
        </button>
      </div>

      {availableSubcontractors.length === 0 && (
        <p className="hint">
          There are no unassigned active subcontractors available.
        </p>
      )}

      <div className="project-assignment-list">
        <h3>Assigned subcontractors ({activeAssignments.length})</h3>

        {activeAssignments.length === 0 ? (
          <p className="hint">
            No subcontractors have been assigned yet.
          </p>
        ) : (
          activeAssignments.map((assignment) => {
            const user = subcontractors.find(
              (item) => item.id === assignment.subcontractorId,
            );

            return (
              <div className="detail-row" key={assignment.id}>
                <div>
                  <strong>{user?.fullName ?? "Subcontractor"}</strong>
                  <p>{user?.email ?? assignment.subcontractorId}</p>
                </div>

                <button
                  type="button"
                  className="button-secondary"
                  disabled={saving}
                  onClick={() => handleRemove(assignment.id)}
                >
                  Remove
                </button>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}