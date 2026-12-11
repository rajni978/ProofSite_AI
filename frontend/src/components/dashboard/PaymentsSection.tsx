"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listOrganizationSubcontractors,
  listProjects,
} from "@/services/projects.service";
import {
  createPayment,
  deletePayment,
  listPayments,
  updatePayment,
} from "@/services/payments.service";
import type { Project } from "@/types/projects";
import type { Subcontractor } from "@/services/projects.service";
import type { Payment, PaymentStatus } from "@/types/payments";

const STATUSES: PaymentStatus[] = [
  "PENDING",
  "APPROVED",
  "PAID",
  "REJECTED",
];

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function getProjectName(project: Payment["project"]) {
  return typeof project === "string" ? "Project" : project.name;
}

function getSubcontractorName(subcontractor: Payment["subcontractor"]) {
  return typeof subcontractor === "string"
    ? "Subcontractor"
    : subcontractor.fullName;
}

export function PaymentsSection() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [projectId, setProjectId] = useState("");
  const [subcontractorId, setSubcontractorId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [paymentData, projectData, subcontractorData] = await Promise.all([
        listPayments(),
        listProjects(),
        listOrganizationSubcontractors(),
      ]);

      setPayments(paymentData.payments ?? []);
      setProjects(projectData.projects ?? []);
      setSubcontractors(subcontractorData.subcontractors ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load payment records.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function fetchInitialData() {
      try {
        const [paymentData, projectData, subcontractorData] = await Promise.all([
          listPayments(),
          listProjects(),
          listOrganizationSubcontractors(),
        ]);

        if (active) {
          setPayments(paymentData.payments ?? []);
          setProjects(projectData.projects ?? []);
          setSubcontractors(subcontractorData.subcontractors ?? []);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load payment records.",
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

  const summary = useMemo(() => ({
    total: payments.length,
    pending: payments.filter((p) => p.status === "PENDING").length,
    approved: payments.filter((p) => p.status === "APPROVED").length,
    paid: payments.filter((p) => p.status === "PAID").length,
    paidAmount: payments
      .filter((p) => p.status === "PAID")
      .reduce((sum, p) => sum + p.amount, 0),
  }), [payments]);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const numericAmount = Number(amount);

    if (!projectId || !subcontractorId || !description.trim()) {
      setError("Please complete all required fields.");
      return;
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }

    setSaving(true);

    try {
      await createPayment({
        projectId,
        subcontractorId,
        description: description.trim(),
        amount: numericAmount,
        ...(dueDate ? { dueDate } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });

      setProjectId("");
      setSubcontractorId("");
      setDescription("");
      setAmount("");
      setDueDate("");
      setNote("");
      setSuccess("Payment record created successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create payment record.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(payment: Payment, status: PaymentStatus) {
    setError("");
    setSuccess("");

    try {
      await updatePayment(payment.id, { status });
      setSuccess("Payment status updated.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update payment.",
      );
    }
  }

  async function handleDelete(payment: Payment) {
    if (!window.confirm(
      `Delete the payment record for ${formatCurrency(payment.amount)}? This cannot be undone.`,
    )) return;

    setError("");
    setSuccess("");

    try {
      await deletePayment(payment.id);
      setSuccess("Payment record deleted.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete payment.",
      );
    }
  }

  return (
    <div className="dashboard-section-content payments-section">
      <header className="payments-page-header">
        <div>
          <span className="payments-eyebrow">FINANCIAL MANAGEMENT</span>
          <h2>Payments</h2>
          <p>Track subcontractor payments and manage financial records across your projects.</p>
        </div>
        <div className="payments-header-icon" aria-hidden="true">₹</div>
      </header>

      <div className="stats-grid payments-stats-grid">
        <div className="stat-card payment-stat-card">
          <span>Total records</span>
          <strong>{summary.total}</strong>
        </div>
        <div className="stat-card payment-stat-card">
          <span>Pending</span>
          <strong>{summary.pending}</strong>
        </div>
        <div className="stat-card payment-stat-card">
          <span>Approved</span>
          <strong>{summary.approved}</strong>
        </div>
        <div className="stat-card payment-stat-card">
          <span>Total marked paid</span>
          <strong>{formatCurrency(summary.paidAmount)}</strong>
        </div>
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}
      {success && <p role="status">{success}</p>}

      <section className="dashboard-panel payments-panel">
        <div className="dashboard-panel-header">
          <div>
            <h2>Record a payment</h2>
            <p>
              Create a payment record for a project and subcontractor.
              New records start as pending.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="payments-form">
          <label>
            Project *
            <select
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              required
            >
              <option value="">Select a project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Subcontractor *
            <select
              value={subcontractorId}
              onChange={(event) => setSubcontractorId(event.target.value)}
              required
            >
              <option value="">Select a subcontractor</option>
              {subcontractors.map((subcontractor) => (
                <option key={subcontractor.id} value={subcontractor.id}>
                  {subcontractor.fullName} ({subcontractor.email})
                </option>
              ))}
            </select>
          </label>

          <label>
            Description *
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="e.g. Electrical installation work"
              required
              maxLength={500}
            />
          </label>

          <label>
            Amount (INR) *
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="e.g. 25000"
              required
            />
          </label>

          <label>
            Due date
            <input
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </label>

          <label>
            Note
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Optional payment note"
              maxLength={1000}
            />
          </label>

          <button
            className="payment-submit-button"
            type="submit"
            disabled={saving || projects.length === 0 || subcontractors.length === 0}
          >
            {saving ? "Saving..." : "Create payment record"}
          </button>
        </form>

        {!loading && projects.length === 0 && (
          <p className="preview-data-note">
            Create a project before recording payments.
          </p>
        )}
        {!loading && subcontractors.length === 0 && (
          <p className="preview-data-note">
            Add an active subcontractor before recording payments.
          </p>
        )}
      </section>

      <section className="dashboard-panel payments-panel">
        <div className="dashboard-panel-header">
          <div>
            <h2>Payment records</h2>
            <p>Review and update payment records for your organization.</p>
          </div>
          <button
            type="button"
            className="payments-refresh-button"
            onClick={() => void loadData()}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p>Loading payment records...</p>
        ) : payments.length === 0 ? (
          <p>No payment records yet. Create your first record above.</p>
        ) : (
          <div className="payment-list">
            {payments.map((payment) => (
              <article className="payment-card" key={payment.id}>
                <div className="payment-card-top">
                  <div>
                    <h3>{payment.description}</h3>
                    <p>{getProjectName(payment.project)}</p>
                    <p>{getSubcontractorName(payment.subcontractor)}</p>
                  </div>
                  <strong className="payment-amount">{formatCurrency(payment.amount)}</strong>
                </div>

                <p className="payment-meta">
                  {payment.dueDate
                    ? `Due: ${new Date(payment.dueDate).toLocaleDateString()}`
                    : "No due date set"}
                  {payment.paidAt
                    ? ` · Marked paid: ${new Date(payment.paidAt).toLocaleDateString()}`
                    : ""}
                </p>

                {payment.note && <p className="payment-note">{payment.note}</p>}

                <div className="payment-actions">
                  <label className="payment-status-label">
                    Payment status
                    <select
                      className="payment-status-select"
                      value={payment.status}
                      onChange={(event) =>
                        void handleStatusChange(
                          payment,
                          event.target.value as PaymentStatus,
                        )
                      }
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status.replace("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    className="payment-delete-button"
                    onClick={() => void handleDelete(payment)}
                  >
                    Delete record
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="preview-data-note">
        Payment records are managed manually. ProofSite AI does not transfer
        funds or initiate bank payments.
      </p>
    </div>
  );
}
