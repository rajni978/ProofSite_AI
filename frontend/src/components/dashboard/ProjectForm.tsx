
"use client";

import { useState, type FormEvent } from "react";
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
  const [location, setLocation] = useState(initialData?.location ?? "");

  const [latitude, setLatitude] = useState(
    initialData?.latitude?.toString() ?? ""
  );
  const [longitude, setLongitude] = useState(
    initialData?.longitude?.toString() ?? ""
  );
  const [geofenceRadius, setGeofenceRadius] = useState(
    initialData?.geofenceRadius?.toString() ?? "100"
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
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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

    // GPS coordinates must be entered together.
    const hasLatitude = latitude.trim() !== "";
    const hasLongitude = longitude.trim() !== "";

    if (hasLatitude !== hasLongitude) {
      setError("Enter both latitude and longitude, or leave both empty.");
      return;
    }

    // Validate GPS coordinate ranges.
    if (hasLatitude && hasLongitude) {
      const lat = Number(latitude);
      const lng = Number(longitude);

      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        setError("Latitude must be between -90 and 90.");
        return;
      }

      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        setError("Longitude must be between -180 and 180.");
        return;
      }
    }

    // Validate geofence radius.
    const radius = Number(geofenceRadius);

    if (!Number.isFinite(radius) || radius < 20 || radius > 1000) {
      setError("Geofence radius must be between 20 and 1000 metres.");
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
      latitude: hasLatitude ? Number(latitude) : undefined,
      longitude: hasLongitude ? Number(longitude) : undefined,
      geofenceRadius: radius,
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
        setLatitude("");
        setLongitude("");
        setGeofenceRadius("100");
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
    <form className="project-form" onSubmit={handleSubmit} noValidate>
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
        id="project-latitude"
        name="latitude"
        label="Latitude"
        type="number"
        placeholder="e.g. 30.7046"
        value={latitude}
        onChange={(event) => setLatitude(event.target.value)}
        step="any"
      />

      <FormInput
        id="project-longitude"
        name="longitude"
        label="Longitude"
        type="number"
        placeholder="e.g. 76.7179"
        value={longitude}
        onChange={(event) => setLongitude(event.target.value)}
        step="any"
      />

      <FormInput
        id="project-geofence-radius"
        name="geofenceRadius"
        label="Attendance radius (metres)"
        type="number"
        value={geofenceRadius}
        onChange={(event) => setGeofenceRadius(event.target.value)}
        min={20}
        max={1000}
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
          onChange={(event) => setStatus(event.target.value as ProjectStatus)}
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
        loadingLabel={isEditMode ? "Saving changes..." : "Creating project..."}
      >
        {isEditMode ? "Save changes" : "Create project"}
      </AuthButton>
    </form>
  );
}
