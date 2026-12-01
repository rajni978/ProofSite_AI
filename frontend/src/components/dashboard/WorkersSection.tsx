
"use client";

import { useEffect, useState } from "react";
import { DataTable } from "./DataTable";
import { FormInput } from "@/components/auth/FormInput";
import { getWorkers } from "@/services/workers.service";
import type {
  Worker,
  WorkerStatus,
  WorkersSummary,
} from "@/types/workers";

const EMPTY_SUMMARY: WorkersSummary = {
  total: 0,
  active: 0,
  disabled: 0,
};

export function WorkersSection() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [summary, setSummary] = useState<WorkersSummary>(EMPTY_SUMMARY);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | WorkerStatus
  >("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadWorkers() {
      setLoading(true);
      setError("");

      try {
        const response = await getWorkers({
          q: search.trim() || undefined,
          status:
            statusFilter === "ALL" ? undefined : statusFilter,
        });

        if (!cancelled) {
          setWorkers(response.workers);
          setSummary(response.summary);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load workers. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadWorkers();

    return () => {
      cancelled = true;
    };
  }, [search, statusFilter]);

  const columns = [
    {
      key: "fullName",
      header: "Worker",
      cell: (worker: Worker) => (
        <strong>{worker.fullName}</strong>
      ),
    },
    {
      key: "email",
      header: "Email",
      cell: (worker: Worker) => worker.email,
    },
    {
      key: "status",
      header: "Status",
      cell: (worker: Worker) => (
        <span className={`workers-status-badge workers-status-${worker.status.toLowerCase()}`}>
          <span className="status-dot" />
          {worker.status === "ACTIVE" ? "Active" : "Disabled"}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Joined",
      cell: (worker: Worker) =>
        new Date(worker.createdAt).toLocaleDateString(),
    },
  ];

  return (
    <div className="workers-section">
      <div className="workers-summary-grid">
        <section className="dashboard-panel workers-stat-card workers-stat-total">
          <div className="workers-stat-top"><span className="workers-stat-icon">W</span><span className="workers-stat-label">TEAM SIZE</span></div>
          <p className="section-caption">Total workers</p>
          <h2 className="workers-stat-number">{summary.total}</h2>
          <span className="workers-stat-footnote">Registered in your organization</span>
        </section>

        <section className="dashboard-panel workers-stat-card workers-stat-active">
          <div className="workers-stat-top"><span className="workers-stat-icon">✓</span><span className="workers-stat-label">AVAILABLE ACCOUNTS</span></div>
          <p className="section-caption">Active workers</p>
          <h2 className="workers-stat-number">{summary.active}</h2>
          <span className="workers-stat-footnote">Accounts currently active</span>
        </section>

        <section className="dashboard-panel workers-stat-card workers-stat-disabled">
          <div className="workers-stat-top"><span className="workers-stat-icon">!</span><span className="workers-stat-label">RESTRICTED ACCOUNTS</span></div>
          <p className="section-caption">Disabled workers</p>
          <h2 className="workers-stat-number">{summary.disabled}</h2>
          <span className="workers-stat-footnote">Accounts currently disabled</span>
        </section>
      </div>

      <section className="dashboard-panel workers-directory-panel">
        <div className="panel-heading-row workers-directory-heading">
          <div>
            <div><p className="workers-directory-eyebrow">PEOPLE & ACCESS</p><h2 className="section-title">Worker directory</h2>
            <p className="section-caption">
              View and search the people connected to your organization.
            </p></div>
          </div>
        </div>

        <div className="workers-filters">
          <FormInput
            label="Search workers"
            name="workerSearch"
            type="search"
            placeholder="Search by name or email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <label className="workers-status-filter">
            <span>Account status</span>
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as "ALL" | WorkerStatus,
                )
              }
            >
              <option value="ALL">All workers</option>
              <option value="ACTIVE">Active</option>
              <option value="DISABLED">Disabled</option>
            </select>
          </label>
        </div>

        {error && (
          <p className="dashboard-error-state" role="alert">
            {error}
          </p>
        )}

        {loading ? (
          <p className="section-caption" role="status">
            Loading workers...
          </p>
        ) : error ? null : workers.length > 0 ? (
          <DataTable
            columns={columns}
            rows={workers}
            getRowKey={(worker) => worker.id}
            label="Organization workers"
          />
        ) : (
          <p className="section-caption">
            {search || statusFilter !== "ALL"
              ? "No workers match your search or selected filter."
              : "No workers have been added to your organization yet."}
          </p>
        )}
      </section>
    </div>
  );
}
