
import { redirect } from "next/navigation";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { DashboardIcon } from "@/components/dashboard/DashboardIcon";
import { ProjectsSection } from "@/components/dashboard/ProjectsSection";
import { SubcontractorsSection } from "@/components/dashboard/SubcontractorsSection";
import { WorkersSection } from "@/components/dashboard/WorkersSection";
import { AttendanceSection } from "@/components/dashboard/AttendanceSection";
import { DailyReportsSection } from "@/components/dashboard/DailyReportsSection";
import { AIVerificationSection } from "@/components/dashboard/AIVerificationSection";
import { MilestonesSection } from "@/components/dashboard/MilestonesSection";
import { PaymentsSection } from "@/components/dashboard/PaymentsSection";
import { AnalyticsSection } from "@/components/dashboard/AnalyticsSection";
import { SettingsSection } from "@/components/dashboard/SettingsSection";
import { getNavigationItem } from "@/config/dashboard-navigation";
import { getServerCurrentUser } from "@/lib/auth-proxy";
import { WorkerOverview } from "@/components/dashboard/WorkerOverview";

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
  const isAdminDailyReportsSection =
    user.role === "ADMIN" && section === "daily-reports";
  const isAdminAIVerificationSection =
    user.role === "ADMIN" && section === "ai-verification";

  const isAdminMilestonesSection =
    user.role === "ADMIN" && section === "milestones";

  const isAdminPaymentsSection =
    user.role === "ADMIN" && section === "payments";

  const isAdminAnalyticsSection =
    user.role === "ADMIN" && section === "analytics";

  const isAdminSettingsSection =
    user.role === "ADMIN" && section === "settings";

  const isAdminAttendanceSection =
    user.role === "ADMIN" && section === "attendance";

  const isWorkerAttendanceSection =
    user.role === "WORKER" && section === "my-attendance";
  return (
    <DashboardLayout user={user} title={navigationItem.label}>
      <div className="dashboard-overview">
        {!isAdminAttendanceSection &&
          !isAdminDailyReportsSection &&
          !isAdminAIVerificationSection &&
          !isAdminMilestonesSection &&
          !isAdminPaymentsSection &&
          !isAdminAnalyticsSection &&
          !isAdminSettingsSection && (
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
                    : isAdminDailyReportsSection
                      ? "Review submitted work reports, proof photos, and approval status."
                      : "This area is part of your role-specific workspace."
            }
          />
        )}

        {isAdminSettingsSection ? (
          <SettingsSection />
        ) : isAdminAnalyticsSection ? (
          <AnalyticsSection />
        ) : isAdminPaymentsSection ? (
          <PaymentsSection />
        ) : isAdminMilestonesSection ? (
          <MilestonesSection />
        ) : isAdminAIVerificationSection ? (
          <AIVerificationSection />
        ) : isAdminAttendanceSection ? (
          <AttendanceSection />
        ) : isWorkerAttendanceSection ? (
          <WorkerOverview fullName={user.fullName} />
        ) : isProjectSection ? (
          <ProjectsSection userRole={user.role} />
        ) : isSubcontractorsSection ? (
          <SubcontractorsSection />
        ) : isWorkersSection ? (
          <WorkersSection />
        ) : isAdminDailyReportsSection ? (
          <DailyReportsSection />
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
