"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { listProjects } from "@/services/projects.service";
import {
  createMilestone,
  deleteMilestone,
  listMilestones,
  updateMilestone,
} from "@/services/milestones.service";
import type { Project } from "@/types/projects";
import type {
  Milestone,
  MilestoneStatus,
} from "@/types/milestones";

const STATUSES: MilestoneStatus[] = [
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "DELAYED",
];

export function MilestonesSection() {
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [milestoneData, projectData] = await Promise.all([
        listMilestones(),
        listProjects(),
      ]);
      setMilestones(milestoneData.milestones ?? []);
      setProjects(projectData.projects ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load milestones.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function fetchInitialData() {
      try {
        const [milestoneData, projectData] = await Promise.all([
          listMilestones(),
          listProjects(),
        ]);

        if (active) {
          setMilestones(milestoneData.milestones ?? []);
          setProjects(projectData.projects ?? []);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load milestones.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchInitialData();

    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => ({
    total: milestones.length,
    completed: milestones.filter((m) => m.status === "COMPLETED").length,
    active: milestones.filter((m) => m.status === "IN_PROGRESS").length,
    delayed: milestones.filter((m) => m.status === "DELAYED").length,
  }), [milestones]);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId || !title.trim() || !dueDate) {
      setError("Please select a project and complete the required fields.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await createMilestone({
        projectId,
        title: title.trim(),
        description: description.trim(),
        dueDate,
        progress: 0,
        status: "PLANNED",
      });
      setTitle("");
      setDescription("");
      setDueDate("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create milestone.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(
    milestone: Milestone,
    changes: { status?: MilestoneStatus; progress?: number },
  ) {
    setError("");
    try {
      await updateMilestone(milestone.id, changes);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update milestone.");
    }
  }

  async function handleDelete(milestone: Milestone) {
    if (!window.confirm(`Delete "${milestone.title}"? This cannot be undone.`)) return;

    setError("");
    try {
      await deleteMilestone(milestone.id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete milestone.");
    }
  }

  function projectName(id: string) {
    return projects.find((project) => project.id === id)?.name ?? "Project";
  }

  return (
    <div className="dashboard-section-content milestones-section">
      <div className="stats-grid milestones-stats-grid">
        <div className="stat-card milestone-stat-card"><span>Total milestones</span><strong>{counts.total}</strong></div>
        <div className="stat-card milestone-stat-card"><span>In progress</span><strong>{counts.active}</strong></div>
        <div className="stat-card milestone-stat-card"><span>Completed</span><strong>{counts.completed}</strong></div>
        <div className="stat-card milestone-stat-card"><span>Delayed</span><strong>{counts.delayed}</strong></div>
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}

      <section className="dashboard-panel milestones-panel">
        <div className="dashboard-panel-header milestones-panel-header">
          <div>
            <h2>Create milestone</h2>
            <p>Add a project milestone and its target completion date.</p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="milestone-form milestones-form">
          <label>
            Project *
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} required>
              <option value="">Select a project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </label>

          <label>
            Milestone title *
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Foundation completed" required />
          </label>

          <label>
            Due date *
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
          </label>

          <label className="milestone-description milestones-description">
            Description
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Add milestone details..." />
          </label>

          <button className="milestone-submit-button" type="submit" disabled={saving || projects.length === 0}>
            {saving ? "Creating..." : "Create milestone"}
          </button>
        </form>
        {projects.length === 0 && !loading && (
          <p className="preview-data-note">Create a project before adding milestones.</p>
        )}
      </section>

      <section className="dashboard-panel milestones-panel">
        <div className="dashboard-panel-header milestones-panel-header">
          <div>
            <h2>Project milestones</h2>
            <p>Track delivery progress and update milestone status.</p>
          </div>
          <button type="button" className="secondary-button milestones-refresh-button" onClick={() => void loadData()}>
            Refresh
          </button>
        </div>

        {loading ? (
          <p>Loading milestones...</p>
        ) : milestones.length === 0 ? (
          <p>No milestones yet. Create your first milestone above.</p>
        ) : (
          <div className="milestone-list milestones-grid">
            {milestones.map((milestone) => (
              <article className="milestone-card milestones-item" key={milestone.id}>
                <div className="milestone-card-top milestones-item-header">
                  <div>
                    <h3>{milestone.title}</h3>
                    <p>{projectName(milestone.projectId)}</p>
                  </div>
                  <button type="button" className="text-danger milestones-delete-button" onClick={() => void handleDelete(milestone)}>
                    Delete
                  </button>
                </div>

                {milestone.description && <p>{milestone.description}</p>}
                <p className="preview-data-note">
                  Due: {new Date(milestone.dueDate).toLocaleDateString()}
                </p>

                <div className="milestone-progress milestones-progress">
                  <div><span>Progress</span><strong>{milestone.progress}%</strong></div>
                  <progress value={milestone.progress} max={100} />
                </div>

                <div className="milestone-actions milestones-actions">
                  <label>
                    Status
                    <select
                      value={milestone.status}
                      onChange={(e) => void handleUpdate(milestone, { status: e.target.value as MilestoneStatus })}
                    >
                      {STATUSES.map((status) => <option key={status} value={status}>{status.replace("_", " ")}</option>)}
                    </select>
                  </label>
                  <label>
                    Progress
                    <select
                      value={milestone.progress}
                      onChange={(e) => void handleUpdate(milestone, { progress: Number(e.target.value) })}
                    >
                      {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((value) => (
                        <option key={value} value={value}>{value}%</option>
                      ))}
                    </select>
                  </label>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
