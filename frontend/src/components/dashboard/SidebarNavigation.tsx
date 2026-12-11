"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { dashboardNavigation, dashboardPath } from "@/config/dashboard-navigation";
import { DashboardIcon } from "./DashboardIcon";
import type { UserRole } from "@/types/auth";

const settingsGroups = [
  {
    label: "GENERAL",
    items: [
      { id: "organization", label: "Organization", icon: "building-2" },
      { id: "account", label: "Account", icon: "user-round" },
      { id: "team", label: "Team & Roles", icon: "users" },
    ],
  },
  {
    label: "SECURITY",
    items: [
      { id: "security", label: "Security", icon: "lock" },
    ],
  },
];

export function SidebarNavigation({
  role,
  collapsed,
  onNavigate,
}: {
  role: UserRole;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const basePath = `/dashboard/${role.toLowerCase()}`;
  const settingsPath = `${basePath}/settings`;

  const isSettingsActive =
    pathname === settingsPath || pathname.startsWith(`${settingsPath}/`);

  const [settingsExpanded, setSettingsExpanded] = useState(isSettingsActive);

  function handleSettingsClick() {
    if (!isSettingsActive) {
      setSettingsExpanded(true);
      router.push(settingsPath);
      return;
    }

    setSettingsExpanded((current) => !current);
  }

  return (
    <nav className="sidebar-navigation" aria-label={`${role.toLowerCase()} dashboard`}>
      <span className="sidebar-section-label">
        {collapsed ? <span className="sidebar-section-rule" /> : "WORKSPACE"}
      </span>

      {dashboardNavigation[role].map((item) => {
        const href = dashboardPath(role, item.section);

        if (role === "ADMIN" && item.section === "settings") {
          return (
            <div className="sidebar-settings-group" key={item.label}>
              <button
                type="button"
                className={`sidebar-link sidebar-settings-toggle${
                  isSettingsActive ? " is-active" : ""
                }${collapsed ? " is-collapsed" : ""}`}
                onClick={handleSettingsClick}
                aria-expanded={settingsExpanded}
                aria-controls="sidebar-settings-submenu"
                title={collapsed ? item.label : undefined}
              >
                <DashboardIcon name={item.icon} />
                <span className="sidebar-link-label">{item.label}</span>
                {!collapsed && (
                  <svg
                    className={`sidebar-settings-chevron${
                      settingsExpanded ? " is-expanded" : ""
                    }`}
                    viewBox="0 0 20 20"
                    width="16"
                    height="16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="m5 7.5 5 5 5-5"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                {isSettingsActive && <span className="sidebar-active-mark" />}
              </button>

              {!collapsed && settingsExpanded && (
                <div
                  id="sidebar-settings-submenu"
                  className="sidebar-settings-submenu"
                >
                  {settingsGroups.map((group) => (
                    <div className="sidebar-settings-section" key={group.label}>
                      <p className="sidebar-settings-section-label">
                        {group.label}
                      </p>

                      {group.items.map((subItem) => {
                        const subHref =
                          subItem.id === "organization"
                            ? settingsPath
                            : `${settingsPath}/${subItem.id}`;

                        const subActive =
                          subItem.id === "organization"
                            ? pathname === settingsPath ||
                              pathname === `${settingsPath}/organization`
                            : pathname === subHref;

                        return (
                          <Link
                            key={subItem.id}
                            href={subHref}
                            className={`sidebar-settings-link${
                              subActive ? " is-active" : ""
                            }`}
                            aria-current={subActive ? "page" : undefined}
                            onClick={onNavigate}
                          >
                            <span className="sidebar-settings-item-icon">
                              {subItem.icon === "building-2" ? "🏢" :
                               subItem.icon === "user-round" ? "👤" :
                               subItem.icon === "users" ? "👥" :
                               subItem.icon === "lock" ? "🔒" :
                               "⚙️"}
                            </span>
                            <span>{subItem.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        }

        const active =
          item.section === null
            ? pathname === basePath
            : pathname === `${basePath}/${item.section}` ||
              pathname.startsWith(`${basePath}/${item.section}/`);

        return (
          <Link
            key={item.label}
            href={href}
            className={`sidebar-link${active ? " is-active" : ""}${collapsed ? " is-collapsed" : ""}`}
            aria-current={active ? "page" : undefined}
            title={collapsed ? item.label : undefined}
            onClick={onNavigate}
          >
            <DashboardIcon name={item.icon} />
            <span className="sidebar-link-label">{item.label}</span>
            {active && <span className="sidebar-active-mark" />}
          </Link>
        );
      })}
    </nav>
  );
}
