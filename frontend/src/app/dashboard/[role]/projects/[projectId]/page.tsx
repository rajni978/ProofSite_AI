
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerCurrentUser } from "@/lib/auth-proxy";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { ProjectAssignments } from "@/components/dashboard/ProjectAssignments";
import { getProject } from "@/services/projects.service";
import type { Project } from "@/types/projects";

function projectStatusToBadge(status: Project["status"]) {
  switch (status) {
    case "PLANNING":
    case "ACTIVE":
      return "On track";
    case "ON_HOLD":
    case "ARCHIVED":
      return "At risk";
    case "COMPLETED":
      return "Completed";
    default:
      return "On track";
  }
}

export const metadata: Metadata = {
  title: "Project Details",
};

export default async function ProjectDetailsPage({
  params,
}: {
  params: Promise<{ role: string; projectId: string }>;
}) {
  const [{ role: requestedRole, projectId }, user] = await Promise.all([
    params,
    getServerCurrentUser(),
  ]);

  if (!user) redirect("/login");

  const userRolePath = user.role.toLowerCase();
  if (requestedRole !== userRolePath) {
    redirect(`/dashboard/${userRolePath}`);
  }

  let project: Project | null = null;
  let error: string | null = null;

  try {
    const response = await getProject(projectId);
    project = response.project;
  } catch (err) {
    error =
      err instanceof Error ? err.message : "Unable to load project details.";
  }

  if (error || !project) {
    return (
      <DashboardLayout user={user} title="Project Details">
        <section className="dashboard-panel dashboard-error-state">
          <h1>Project not found</h1>
          {error && <p>{error}</p>}
          <p>
            The project you requested could not be loaded. It may not exist or
            you may not have access to it.
          </p>
        </section>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout user={user} title={project.name}>
      <PageHeader
        eyebrow="Project"
        title={project.name}
        description={`Organization: ${project.organizationId}`}
      />

      <div className="dashboard-grid project-details-grid">
        <div className="dashboard-panel project-info-panel">
          <h2 className="section-title">Project Information</h2>
          <dl className="detail-list">
            <div className="detail-row">
              <dt>Name</dt>
              <dd>{project.name}</dd>
            </div>

            <div className="detail-row">
              <dt>Site address</dt>
              <dd>{project.siteAddress}</dd>
            </div>

            <div className="detail-row">
              <dt>Location</dt>
              <dd>{project.location}</dd>
            </div>

            <div className="detail-row">
              <dt>Status</dt>
              <dd>
                <StatusBadge status={projectStatusToBadge(project.status)} />
              </dd>
            </div>

            <div className="detail-row">
              <dt>Start date</dt>
              <dd>{new Date(project.startDate).toLocaleDateString()}</dd>
            </div>

            <div className="detail-row">
              <dt>End date</dt>
              <dd>{new Date(project.endDate).toLocaleDateString()}</dd>
            </div>

            <div className="detail-row">
              <dt>Created by</dt>
              <dd>{project.createdBy}</dd>
            </div>

            <div className="detail-row">
              <dt>Created at</dt>
              <dd>{new Date(project.createdAt).toLocaleDateString()}</dd>
            </div>

            <div className="detail-row">
              <dt>Last updated</dt>
              <dd>{new Date(project.updatedAt).toLocaleDateString()}</dd>
            </div>
          </dl>
        </div>

        <div className="dashboard-panel project-actions-panel">
          <h2 className="section-title">Actions</h2>

          {user.role === "ADMIN" ? (
            <a
              href={`/dashboard/${userRolePath}/projects/${projectId}/edit`}
              className="button-primary"
            >
              Edit project
            </a>
          ) : (
            <p className="hint">
              You do not have permission to edit this project. Contact your
              organization administrator.
            </p>
          )}
        </div>
      </div>

      {user.role === "ADMIN" && (
        <ProjectAssignments projectId={projectId} />
      )}
    </DashboardLayout>
  );
}
