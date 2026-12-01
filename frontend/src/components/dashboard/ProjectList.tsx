"use client";

import { useEffect, useState } from "react";
import { LoadingState } from "./LoadingState";
import { EmptyState } from "./EmptyState";
import { DataTable } from "./DataTable";
import { StatusBadge } from "./StatusBadge";
import type { Project } from "@/types/projects";
import { listProjects } from "@/services/projects.service";

export interface ProjectListProps {
  userRole?: string;
  refreshKey: number;
}

export function ProjectList({ userRole, refreshKey }: ProjectListProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

useEffect(() => {
  let cancelled = false;

  setLoading(true);
  setError(null);

  async function load() {
    try {
      const response = await listProjects();
      if (!cancelled) setProjects(response.projects);
    } catch (err) {
      if (!cancelled) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load projects. Please try again.",
        );
      }
    } finally {
      if (!cancelled) setLoading(false);
    }
  }

  load();

  return () => {
    cancelled = true;
  };
}, [refreshKey]);

  if (loading) {
    return <LoadingState label="Loading projects" />;
  }
  if (error) {
    return (
      <EmptyState title="Unable to load projects" description={error} />
    );
  }
  if (projects.length === 0) {
    return (
      <EmptyState
        title="No projects yet"
        description="There are no projects in your organization."
      />
    );
  }

  const isAdmin = userRole === "ADMIN";

  const columns = [
    {
      key: "name",
      header: "Project",
      cell: (row: Project) => (
        <div>
          <a
            href={`/dashboard/${userRole?.toLowerCase()}/projects/${row.id}`}
            className="project-name-link"
          >
            <strong>{row.name}</strong>
          </a>
          {isAdmin && (
            <a
              href={`/dashboard/${userRole?.toLowerCase()}/projects/${row.id}/edit`}
              className="project-edit-link"
              title="Edit project"
            >
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z" />
                <path d="M17.81 9.94l3.75-3.75L17.81 9.94z" />
              </svg>
            </a>
          )}
        </div>
      ),
    },
    {
      key: "siteAddress",
      header: "Site address",
      cell: (row: Project) => row.siteAddress,
    },
    {
      key: "location",
      header: "Location",
      cell: (row: Project) => row.location,
    },
    {
      key: "dates",
      header: "Duration",
      cell: (row: Project) => (
        <span>
          {new Date(row.startDate).toLocaleDateString()} →{" "}
          {new Date(row.endDate).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row: Project) => <StatusBadge status={row.status as any} />,
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={projects}
      getRowKey={(row) => row.id}
      label="Projects"
    />
  );
}
