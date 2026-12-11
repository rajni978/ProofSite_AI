"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  createOrganizationInvitation,
  listOrganizationInvitations,
  revokeOrganizationInvitation,
  type CreateInvitationResponse,
  type OrganizationInvitationItem,
  type OrganizationInvitationsResponse,
} from "@/services/organization-invitations.service";
import {
  getOrganizationTeam,
  type OrganizationTeamMember,
  type OrganizationTeamFilters,
  type OrganizationTeamResponse,
} from "@/services/organization-team.service";

export function TeamRolesSection() {
  const [team, setTeam] = useState<OrganizationTeamResponse | null>(null);
  const [invitations, setInvitations] =
    useState<OrganizationInvitationsResponse | null>(null);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [roleFilter, setRoleFilter] =
    useState<OrganizationTeamFilters["role"]>("ALL");
  const [statusFilter, setStatusFilter] =
    useState<OrganizationTeamFilters["status"]>("ALL");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [createdInvitation, setCreatedInvitation] =
    useState<CreateInvitationResponse | null>(null);

  const refreshData = useCallback(async (filters: OrganizationTeamFilters = {}) => {
    setError("");
    try {
      const [teamResult, invitationResult] = await Promise.all([
        getOrganizationTeam(filters),
        listOrganizationInvitations(),
      ]);
      setTeam(teamResult);
      setInvitations(invitationResult);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load team information.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function fetchInitialData() {
      try {
        const [teamResult, invitationResult] = await Promise.all([
          getOrganizationTeam(),
          listOrganizationInvitations(),
        ]);

        if (active) {
          setTeam(teamResult);
          setInvitations(invitationResult);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load team information.",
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
  }, []);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchInput.trim());
    setLoading(true);
    await refreshData({
      search: searchInput.trim(),
      role: roleFilter,
      status: statusFilter,
    });
  }

  async function clearFilters() {
    setSearch("");
    setSearchInput("");
    setRoleFilter("ALL");
    setStatusFilter("ALL");
    setLoading(true);
    await refreshData({ search: "", role: "ALL", status: "ALL" });
  }

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setCreatedInvitation(null);
    setSubmitting(true);

    try {
      const result = await createOrganizationInvitation({
        fullName: fullName.trim(),
        email: email.trim(),
        role: "SUBCONTRACTOR",
      });
      setCreatedInvitation(result);
      setFullName("");
      setEmail("");
      setNotice(result.emailDelivery.sent
        ? "Invitation created and email sent."
        : "Invitation created, but the email could not be sent. Share the invitation link below.");
      await refreshData({ search, role: roleFilter, status: statusFilter });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(invitationId: string) {
    if (!window.confirm("Revoke this pending invitation?")) return;
    setError("");
    setNotice("");
    setRevokingId(invitationId);

    try {
      await revokeOrganizationInvitation(invitationId);
      setNotice("Invitation revoked.");
      await refreshData({ search, role: roleFilter, status: statusFilter });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke invitation.");
    } finally {
      setRevokingId(null);
    }
  }

  async function copyInvitationLink() {
    if (!createdInvitation) return;
    const link = `${window.location.origin}/accept-invitation?token=${createdInvitation.invitation.invitationToken}`;
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Invitation link copied.");
    } catch {
      setError("Could not copy the link. Please copy it from the address field.");
    }
  }

  const pendingInvitations = invitations?.invitations.filter(
    (item) => item.status === "PENDING",
  ) ?? [];

  return (
    <section className="settings-panel team-roles">
      <div className="settings-panel-heading">
        <div>
          <h3>Team &amp; Roles</h3>
          <p>View your organization members and manage team invitations.</p>
        </div>
      </div>

      {error && <p className="team-roles-message team-roles-error">{error}</p>}
      {notice && <p className="team-roles-message team-roles-success">{notice}</p>}

      <div className="team-roles-stats">
        <article className="team-roles-stat">
          <span>Total members</span>
          <strong>{team?.summary.total ?? 0}</strong>
        </article>
        <article className="team-roles-stat">
          <span>Active members</span>
          <strong>{team?.summary.active ?? 0}</strong>
        </article>
        <article className="team-roles-stat">
          <span>Pending invitations</span>
          <strong>{invitations?.summary.pending ?? 0}</strong>
        </article>
      </div>

      <div className="team-roles-section">
        <div className="team-roles-section-heading">
          <div>
            <h4>Organization members</h4>
            <p>Search members by name or email address.</p>
          </div>
          <form className="team-roles-search" onSubmit={handleSearch}>
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search members"
              aria-label="Search members"
            />
            <label className="team-roles-filter">
              <span>Role</span>
              <select
                value={roleFilter}
                onChange={(event) =>
                  setRoleFilter(event.target.value as OrganizationTeamFilters["role"])
                }
                aria-label="Filter members by role"
              >
                <option value="ALL">All roles</option>
                <option value="SUBCONTRACTOR">Subcontractor</option>
                <option value="SUPERVISOR">Supervisor</option>
                <option value="WORKER">Worker</option>
              </select>
            </label>
            <label className="team-roles-filter">
              <span>Status</span>
              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as OrganizationTeamFilters["status"])
                }
                aria-label="Filter members by status"
              >
                <option value="ALL">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="DISABLED">Disabled</option>
              </select>
            </label>
            <button type="submit" disabled={loading}>Apply filters</button>
            <button
              className="team-roles-reset"
              type="button"
              onClick={clearFilters}
              disabled={loading}
            >
              Clear
            </button>
          </form>
        </div>

        {loading ? (
          <p className="team-roles-empty">Loading team members...</p>
        ) : team?.members.length ? (
          <div className="team-roles-table-wrap">
            <table className="team-roles-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Date joined</th>
                </tr>
              </thead>
              <tbody>
                {team.members.map((member: OrganizationTeamMember) => (
                  <tr key={member.id}>
                    <td>{member.fullName}</td>
                    <td>{member.email}</td>
                    <td>{member.role.replaceAll("_", " ")}</td>
                    <td>
                      <span className={`team-roles-status ${member.status.toLowerCase()}`}>
                        {member.status}
                      </span>
                    </td>
                    <td>{new Date(member.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="team-roles-empty">
            {search ? "No members match your search." : "No team members have joined yet."}
          </p>
        )}
      </div>

      <div className="team-roles-section">
        <div className="team-roles-section-heading">
          <div>
            <h4>Invite a subcontractor</h4>
            <p>Send an invitation to add a subcontractor to your organization.</p>
          </div>
        </div>

        <form className="team-roles-invite-form" onSubmit={handleInvite}>
          <label>
            Full name
            <input
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Enter full name"
              required
              maxLength={100}
            />
          </label>
          <label>
            Email address
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              required
            />
          </label>
          <label>
            Assigned role
            <input value="Subcontractor" readOnly />
          </label>
          <button type="submit" disabled={submitting}>
            {submitting ? "Sending..." : "Send invitation"}
          </button>
        </form>

        {createdInvitation && (
          <div className="team-roles-created">
            <strong>Invitation created for {createdInvitation.invitation.email}</strong>
            <p>
              {createdInvitation.emailDelivery.sent
                ? "The invitation email was sent successfully."
                : "Email delivery was unsuccessful. You can share this link directly."}
            </p>
            <button type="button" onClick={copyInvitationLink}>
              Copy invitation link
            </button>
          </div>
        )}
      </div>

      <div className="team-roles-section">
        <div className="team-roles-section-heading">
          <div>
            <h4>Pending invitations</h4>
            <p>Invitations that have not yet been accepted.</p>
          </div>
        </div>

        {pendingInvitations.length ? (
          <div className="team-roles-table-wrap">
            <table className="team-roles-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Expires</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pendingInvitations.map((invitation: OrganizationInvitationItem) => (
                  <tr key={invitation.id}>
                    <td>{invitation.fullName}</td>
                    <td>{invitation.email}</td>
                    <td>{invitation.role}</td>
                    <td>{new Date(invitation.expiresAt).toLocaleDateString()}</td>
                    <td>
                      <button
                        className="team-roles-revoke"
                        type="button"
                        disabled={revokingId === invitation.id}
                        onClick={() => handleRevoke(invitation.id)}
                      >
                        {revokingId === invitation.id ? "Revoking..." : "Revoke"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="team-roles-empty">There are no pending invitations.</p>
        )}
      </div>

      <div className="team-roles-section">
        <div className="team-roles-section-heading">
          <div>
            <h4>Invitation history</h4>
            <p>Review pending, accepted, expired, and revoked invitations.</p>
          </div>
        </div>

        {loading ? (
          <p className="team-roles-empty">Loading invitation history...</p>
        ) : invitations?.invitations.length ? (
          <div className="team-roles-table-wrap">
            <table className="team-roles-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Invited</th>
                  <th>Expires</th>
                  <th>Accepted</th>
                </tr>
              </thead>
              <tbody>
                {invitations.invitations.map((invitation) => (
                  <tr key={invitation.id}>
                    <td>{invitation.fullName}</td>
                    <td>{invitation.email}</td>
                    <td>{invitation.role}</td>
                    <td>
                      <span className={`team-roles-status ${invitation.status.toLowerCase()}`}>
                        {invitation.status}
                      </span>
                    </td>
                    <td>{new Date(invitation.createdAt).toLocaleDateString()}</td>
                    <td>{new Date(invitation.expiresAt).toLocaleDateString()}</td>
                    <td>
                      {invitation.acceptedAt
                        ? new Date(invitation.acceptedAt).toLocaleDateString()
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="team-roles-empty">There is no invitation history yet.</p>
        )}
      </div>
    </section>
  );
}
