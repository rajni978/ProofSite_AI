"use client";

import { useEffect, useState } from "react";
import {
  getAdminAccount,
  updateAdminAccount,
} from "@/services/account-settings.service";

export function AdminAccountSection() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadAccount() {
      try {
        const result = await getAdminAccount();

        if (!active) return;

        setFullName(result.account.fullName);
        setEmail(result.account.email);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load account.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAccount();

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const result = await updateAdminAccount({
        fullName,
        email,
        currentPassword,
      });

      setFullName(result.account.fullName);
      setEmail(result.account.email);
      setCurrentPassword("");
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update account.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="settings-panel">
        <p className="settings-loading">Loading admin account...</p>
      </div>
    );
  }

  return (
    <div className="settings-panel">
      <div className="settings-panel-heading">
        <div>
          <h3>Admin account</h3>
          <p>Update your personal name and ProofSite login email.</p>
        </div>
      </div>

      {error && <div className="settings-message settings-error">{error}</div>}
      {success && (
        <div className="settings-message settings-success">{success}</div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="settings-form-grid">
          <label className="settings-field">
            <span>Full name</span>
            <input
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              minLength={2}
              maxLength={100}
              required
            />
          </label>

          <label className="settings-field">
            <span>Login email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              required
            />
          </label>

          <label className="settings-field settings-field-full">
            <span>Current password (required to save)</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              required
              placeholder="Enter your current password"
            />
          </label>
        </div>

        <div className="settings-actions" style={{ marginTop: 22 }}>
          <p>Your current password is used to verify this change.</p>
          <button type="submit" disabled={saving}>
            {saving ? "Updating..." : "Update account"}
          </button>
        </div>
      </form>
    </div>
  );
}
