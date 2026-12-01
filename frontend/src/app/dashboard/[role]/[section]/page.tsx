
import { redirect } from "next/navigation";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { DashboardIcon } from "@/components/dashboard/DashboardIcon";
import { ProjectsSection } from "@/components/dashboard/ProjectsSection";
import { SubcontractorsSection } from "@/components/dashboard/SubcontractorsSection";
import { WorkersSection } from "@/components/dashboard/WorkersSection";
import { getNavigationItem } from "@/config/dashboard-navigation";
import { getServerCurrentUser } from "@/lib/auth-proxy";

const PROJECT_SECTIONS = new Set(["projects", "my-projects", "assigned-projects"]);

export default async function DashboardSectionPage({
  params,
}: {
  params: Promise<{ role: string; section: string }>;
}) {
  const [{ role: requestedRole, section }, user] = await Promise.all([
    params,
    getServerCurrentUser(),
  ]);

  if (!user) redirect("/login");

  const rolePath = user.role.toLowerCase();

  if (requestedRole !== rolePath) {
    redirect(`/dashboard/${rolePath}`);
  }

  if (user.role === "ADMIN" && user.onboardingStatus !== "COMPLETED") {
    redirect("/onboarding");
  }

  const navigationItem = getNavigationItem(user.role, section);

  if (!navigationItem || !navigationItem.section) {
    redirect(`/dashboard/${rolePath}`);
  }

  const isProjectSection = PROJECT_SECTIONS.has(section);
  const isSubcontractorsSection =
    user.role === "ADMIN" && section === "subcontractors";
  const isWorkersSection =
    user.role === "ADMIN" && section === "workers";

  return (
    <DashboardLayout user={user} title={navigationItem.label}>
      <div className="dashboard-overview">
        <PageHeader
          eyebrow="Workspace"
          title={navigationItem.label}
          description={
            isProjectSection
              ? "Manage construction projects for your organization."
              : isSubcontractorsSection
                ? "Invite and manage subcontractors in your organization."
                : isWorkersSection
                  ? "View and manage workers in your organization."
                  : "This area is part of your role-specific workspace."
          }
        />

        {isProjectSection ? (
          <ProjectsSection userRole={user.role} />
        ) : isSubcontractorsSection ? (
          <SubcontractorsSection />
        ) : isWorkersSection ? (
          <WorkersSection />
        ) : (
          <section className="dashboard-panel placeholder-panel">
            <EmptyState
              title="This workspace is getting ready"
              description="This section is a navigation preview. No project records or workflow actions are connected yet."
              icon={<DashboardIcon name={navigationItem.icon} />}
            />
            <p className="preview-data-note">
              Your account role is checked on the server for this route.
              Backend permissions remain authoritative for future data and
              actions.
            </p>
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
