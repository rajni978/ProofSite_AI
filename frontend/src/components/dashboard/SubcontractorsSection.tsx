"use client";

import { useState, type FormEvent } from "react";
import { FormInput } from "@/components/auth/FormInput";
import { FormError } from "@/components/auth/FormError";
import { AuthButton } from "@/components/auth/AuthButton";
import { createOrganizationInvitation } from "@/services/organization-invitations.service";
import type { CreateInvitationResponse } from "@/services/organization-invitations.service";

export function SubcontractorsSection() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [emailSent, setEmailSent] = useState(false);
const [emailReason, setEmailReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [invitation, setInvitation] =
    useState<CreateInvitationResponse["invitation"] | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setInvitation(null);
    setCopied(false);
    setLoading(true);

    try {
      const response = await createOrganizationInvitation({
        fullName: fullName.trim(),
        email: email.trim(),
        role: "SUBCONTRACTOR",
      });

      setInvitation(response.invitation);
      setEmailSent(response.emailDelivery.sent);
      setEmailReason(response.emailDelivery.reason ?? "");
      setFullName("");
      setEmail("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create the invitation. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  const invitationLink = invitation
    ? `${window.location.origin}/accept-invitation?token=${encodeURIComponent(
        invitation.invitationToken,
      )}`
    : "";

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(invitationLink);
      setCopied(true);
    } catch {
      setError("Could not copy the link. Please copy it manually.");
    }
  }

  return (
    <div className="subcontractors-section">
      <section className="dashboard-panel">
        <h2>Invite a subcontractor</h2>
        <p>
          Add a subcontractor to your organization by sending them an
          invitation link.
        </p>

        <form onSubmit={handleSubmit}>
          <FormInput
            label="Full name"
            name="fullName"
            type="text"
            placeholder="Enter subcontractor's full name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            required
            minLength={2}
            maxLength={100}
          />

          <FormInput
            label="Email address"
            name="email"
            type="email"
            placeholder="Enter subcontractor's email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          {error && <FormError message={error} />}

          <AuthButton loading={loading} loadingLabel="Creating and sending invitation...">
            Create invitation
          </AuthButton>
        </form>
      </section>

      {invitation && (
        <section className="dashboard-panel">
          <h2>{emailSent ? "Invitation email sent" : "Invitation created, but email was not sent"}</h2>

          <p>
            {emailSent
              ? "An invitation email has been sent to "
              : "An invitation was created for "}
            <strong>{invitation.fullName}</strong> ({invitation.email}).
            {!emailSent && (
              <>
                {" "}You can still share the invitation link manually.
                {emailReason && <> {emailReason}</>}
              </>
            )}
          </p>

          <FormInput
            label="Invitation link"
            name="invitationLink"
            type="url"
            value={invitationLink}
            readOnly
          />

          <button
            type="button"
            className="button-primary"
            onClick={handleCopyLink}
          >
            {copied ? "Link copied" : "Copy invitation link"}
          </button>

          <p className="field-hint">
            This invitation expires on{" "}
            {new Date(invitation.expiresAt).toLocaleString()}.
            Share this link securely with the intended subcontractor.
          </p>
        </section>
      )}
    </div>
  );
}
