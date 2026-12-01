
"use client";

import { useState, type FormEvent, useEffect } from "react";
import { useRouter } from "next/navigation";

import { AuthButton } from "../auth/AuthButton";
import { FormError } from "../auth/FormError";
import { FormInput } from "../auth/FormInput";

import {
  createProject,
  updateProject,
} from "@/services/projects.service";
import { ApiRequestError } from "@/services/api";
import type { Project, ProjectStatus } from "@/types/projects";

// Convert ISO date strings into the format required by HTML date inputs.
function formatDateForInput(date?: string) {
  if (!date) return "";
  return date.slice(0, 10);
}

export interface ProjectFormProps {
  onProjectCreated?: () => void;
  projectId?: string;
  initialData?: Project;
}

export function ProjectForm({
  onProjectCreated,
  projectId,
  initialData,
}: ProjectFormProps) {
  const router = useRouter();

  const isEditMode = !!projectId && !!initialData;

  const [name, setName] = useState(initialData?.name ?? "");
  const [siteAddress, setSiteAddress] = useState(
    initialData?.siteAddress ?? ""
  );
  const [location, setLocation] = useState(
    initialData?.location ?? ""
  );
  const [startDate, setStartDate] = useState(
    formatDateForInput(initialData?.startDate)
  );
  const [endDate, setEndDate] = useState(
    formatDateForInput(initialData?.endDate)
  );
  const [status, setStatus] = useState<ProjectStatus>(
    initialData?.status ?? "PLANNING"
  );

  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setSiteAddress(initialData.siteAddress);
      setLocation(initialData.location);
      setStartDate(formatDateForInput(initialData.startDate));
      setEndDate(formatDateForInput(initialData.endDate));
      setStatus(initialData.status);
    }
  }, [initialData]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setFieldErrors({});

    if (!name.trim()) {
      setError("Enter a project name.");
      return;
    }

    if (!siteAddress.trim()) {
      setError("Enter a site address.");
      return;
    }

    if (!location.trim()) {
      setError("Enter a project location.");
      return;
    }

    if (!startDate) {
      setError("Enter a start date.");
      return;
    }

    if (!endDate) {
      setError("Enter an end date.");
      return;
    }

    if (new Date(endDate) < new Date(startDate)) {
      setError("End date cannot be before the start date.");
      return;
    }

    const input = {
      name: name.trim(),
      siteAddress: siteAddress.trim(),
      location: location.trim(),
      startDate,
      endDate,
      status,
    };

    setLoading(true);

    try {
      if (isEditMode && projectId) {
        await updateProject(projectId, input);

        router.push(`/dashboard/admin/projects/${projectId}`);
        router.refresh();
      } else {
        await createProject(input);

        setName("");
        setSiteAddress("");
        setLocation("");
        setStartDate("");
        setEndDate("");
        setStatus("PLANNING");

        onProjectCreated?.();
      }
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(
          requestError.message ||
            "Project could not be saved. Please try again."
        );
      } else {
        setError("Project could not be saved. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      className="project-form"
      onSubmit={handleSubmit}
      noValidate
    >
      {error && <FormError message={error} />}

      <FormInput
        id="project-name"
        name="name"
        label="Project name"
        placeholder="e.g. Riverside Tower"
        error={fieldErrors.name}
        value={name}
        onChange={(event) => setName(event.target.value)}
        required
        maxLength={160}
      />

      <FormInput
        id="project-site-address"
        name="siteAddress"
        label="Site address"
        placeholder="e.g. 200 River Avenue"
        error={fieldErrors.siteAddress}
        value={siteAddress}
        onChange={(event) => setSiteAddress(event.target.value)}
        required
        maxLength={240}
      />

      <FormInput
        id="project-location"
        name="location"
        label="Location"
        placeholder="e.g. Portland, Oregon"
        error={fieldErrors.location}
        value={location}
        onChange={(event) => setLocation(event.target.value)}
        required
        maxLength={160}
      />

      <FormInput
        id="project-start-date"
        name="startDate"
        label="Start date"
        type="date"
        error={fieldErrors.startDate}
        value={startDate}
        onChange={(event) => setStartDate(event.target.value)}
        required
      />

      <FormInput
        id="project-end-date"
        name="endDate"
        label="End date"
        type="date"
        error={fieldErrors.endDate}
        value={endDate}
        onChange={(event) => setEndDate(event.target.value)}
        required
      />

      <div className="form-field">
        <label htmlFor="project-status">Project status</label>
        <select
          id="project-status"
          name="status"
          value={status}
          onChange={(event) =>
            setStatus(event.target.value as ProjectStatus)
          }
          required
        >
          <option value="PLANNING">Planning</option>
          <option value="ACTIVE">Active</option>
          <option value="ON_HOLD">On hold</option>
          <option value="COMPLETED">Completed</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      <AuthButton
        type="submit"
        loading={loading}
        loadingLabel={
          isEditMode ? "Saving changes..." : "Creating project..."
        }
      >
        {isEditMode ? "Save changes" : "Create project"}
      </AuthButton>
    </form>
  );
}
