"use client";

import { useState } from "react";
import { changeAdminPassword } from "@/services/account-settings.service";

export function SecuritySettingsSection() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    if (newPassword === currentPassword) {
      setError("New password must be different from the current password.");
      return;
    }

    setSaving(true);
    try {
      const result = await changeAdminPassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to change password.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="settings-panel">
      <div className="settings-panel-heading">
        <div>
          <h3>Change password</h3>
          <p>Verify your current password before choosing a new one.</p>
        </div>
      </div>

      {error && <div className="settings-message settings-error" role="alert">{error}</div>}
      {success && <div className="settings-message settings-success" role="status">{success}</div>}

      <form onSubmit={handleSubmit}>
        <div className="settings-form-grid">
          <label className="settings-field settings-field-full">
            <span>Current password</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              maxLength={72}
              required
            />
          </label>

          <label className="settings-field">
            <span>New password</span>
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
            />
          </label>

          <label className="settings-field">
            <span>Confirm new password</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
            />
          </label>
        </div>

        <div className="settings-actions" style={{ marginTop: 22 }}>
          <p>Use at least 8 characters. Passwords are never returned by the API.</p>
          <button type="submit" disabled={saving}>
            {saving ? "Changing password..." : "Change password"}
          </button>
        </div>
      </form>
    </section>
  );
}
