
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthButton } from "./AuthButton";
import { FormError } from "./FormError";
import { PasswordInput } from "./PasswordInput";
import { ApiRequestError } from "@/services/api";
import { acceptOrganizationInvitation } from "@/services/organization-invitations.service";

export function AcceptInvitationForm({ token }: { token: string }) {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const validToken = /^[a-f0-9]{64}$/i.test(token);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!validToken) {
      setError(
        "This invitation link is invalid. Please ask your project administrator for a new invitation.",
      );
      return;
    }

    if (
      password.length < 8 ||
      new TextEncoder().encode(password).length > 72
    ) {
      setError(
        "Password must be at least 8 characters and no more than 72 bytes.",
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const result = await acceptOrganizationInvitation({
        token,
        password,
      });

      const dashboardPath =
        result.user.role === "WORKER"
          ? "/dashboard/worker"
          : "/dashboard/subcontractor";

      router.replace(dashboardPath);
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof ApiRequestError
          ? requestError.message
          : "Your invitation could not be accepted. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (!validToken) {
    return (
      <FormError message="This invitation link is missing or invalid. Please contact your project administrator for a new invitation." />
    );
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <PasswordInput
        id="invitation-password"
        name="password"
        label="Create password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
      />

      <PasswordInput
        id="invitation-confirm-password"
        name="confirmPassword"
        label="Confirm password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        autoComplete="new-password"
      />

      {error && <FormError message={error} />}

      <AuthButton loading={loading} loadingLabel="Accepting invitation...">
        Accept invitation
        <svg
          viewBox="0 0 20 20"
          width="17"
          height="17"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 10h11m-4-4 4 4-4 4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </AuthButton>
    </form>
  );
}
