"use client";

import { useState } from "react";
import { ProjectList } from "./ProjectList";
import { ProjectForm } from "./ProjectForm";

export function ProjectsSection({ userRole }: { userRole: string }) {
  const [showForm, setShowForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  function handleProjectCreated() {
    setShowForm(false);
    setRefreshKey((current) => current + 1);
  }

  return (
    <div className="projects-section">
      {userRole === "ADMIN" && (
        <button
          type="button"
          className="button-primary"
          onClick={() => setShowForm(true)}
        >
          + Create project
        </button>
      )}

      {showForm && (
        <section className="dashboard-panel">
          <ProjectForm onProjectCreated={handleProjectCreated} />
        </section>
      )}

      <section className="dashboard-panel">
        <ProjectList userRole={userRole} refreshKey={refreshKey} />
      </section>
    </div>
  );
}