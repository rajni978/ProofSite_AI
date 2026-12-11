import { redirect, notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { OrganizationSettingsSection } from "@/components/dashboard/OrganizationSettingsSection";
import { AdminAccountSection } from "@/components/dashboard/AdminAccountSection";
import { TeamRolesSection } from "@/components/dashboard/TeamRolesSection";
import { SecuritySettingsSection } from "@/components/dashboard/SecuritySettingsSection";
import { SettingsWorkspace } from "@/components/dashboard/SettingsWorkspace";
import { getServerCurrentUser } from "@/lib/auth-proxy";

const settingPages: Record<
  string,
  { title: string; description: string }
> = {
  organization: {
    title: "Organization",
    description: "Manage your company information and primary contact details.",
  },
  account: {
    title: "Account",
    description: "Manage your personal account details.",
  },
  team: {
    title: "Team & Roles",
    description: "Manage team members, access and role permissions.",
  },
  security: {
    title: "Security",
    description: "Manage your password and account security.",
  },
};

export default async function SettingsDetailPage({
  params,
}: {
  params: Promise<{
    role: string;
    section: string;
    subsection: string;
  }>;
}) {
  const [{ role: requestedRole, section, subsection }, user] =
    await Promise.all([params, getServerCurrentUser()]);

  if (!user) redirect("/login");

  const rolePath = user.role.toLowerCase();

  if (requestedRole !== rolePath || user.role !== "ADMIN") {
    redirect(`/dashboard/${rolePath}`);
  }

  if (user.onboardingStatus !== "COMPLETED") {
    redirect("/onboarding");
  }

  if (section !== "settings") notFound();

  const page = settingPages[subsection];
  if (!page) notFound();

  let content: ReactNode;

  switch (subsection) {
    case "organization":
      content = <OrganizationSettingsSection />;
      break;
    case "account":
      content = <AdminAccountSection />;
      break;
    case "team":
      content = <TeamRolesSection />;
      break;
    case "security":
      content = <SecuritySettingsSection />;
      break;
    default:
      notFound();
  }

  return (
    <DashboardLayout user={user} title="Settings">
      <div className="dashboard-overview">
        <SettingsWorkspace
          title={page.title}
          description={page.description}
        >
          {content}
        </SettingsWorkspace>
      </div>
    </DashboardLayout>
  );
}
