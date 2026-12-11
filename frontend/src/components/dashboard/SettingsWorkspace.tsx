import type { ReactNode } from "react";

export function SettingsWorkspace({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="settings-workspace-content">
      <header className="settings-content-heading">
        <div>
          <p className="settings-eyebrow">WORKSPACE SETTINGS</p>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </header>

      <div className="settings-content-body">{children}</div>
    </section>
  );
}
