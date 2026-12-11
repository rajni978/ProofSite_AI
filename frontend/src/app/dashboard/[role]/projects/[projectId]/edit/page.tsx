import { redirect } from "next/navigation";
import { getServerCurrentUser } from "@/lib/auth-proxy";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ProjectForm } from "@/components/dashboard/ProjectForm";
import { getServerProject } from "@/lib/projects-proxy";
import type { Project } from "@/types/projects";

export default async function ProjectEditPage({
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

  if (user.role !== "ADMIN") {
    redirect(`/dashboard/${userRolePath}/projects/${projectId}`);
  }

  let project: Project | null = null;
  try {
  const response = await getServerProject(projectId);
  project = response.project;
} catch (error) {
  console.error("EDIT PROJECT FETCH ERROR:", error);
  throw error;
}

  if (!project) {
    redirect(`/dashboard/${userRolePath}/projects`);
  }

  return (
    <DashboardLayout user={user} title="Edit Project">
      <PageHeader
        eyebrow="Project"
        title="Edit project"
        description="Update project details. Changes are saved to your organization."
      />
      <div className="dashboard-panel">
        <ProjectForm
          key={project.id}
          projectId={project.id}
          initialData={project}
        />
      </div>
    </DashboardLayout>
  );
}
