import { OrganizationSettingsSection } from "./OrganizationSettingsSection";
import { SettingsWorkspace } from "./SettingsWorkspace";

export function SettingsSection() {
  return (
    <SettingsWorkspace
      title="Organization"
      description="Manage your company information and primary contact details."
    >
      <OrganizationSettingsSection />
    </SettingsWorkspace>
  );
}
