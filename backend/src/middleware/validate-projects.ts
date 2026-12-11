
import { ApiError } from "../utils/api-error";
import { PROJECT_STATUSES, type ProjectStatus } from "../models/project.model";

function getObjectBody(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ApiError(400, "Request body must be a JSON object");
  }
  return value as Record<string, unknown>;
}

function requiredText(
  value: unknown,
  label: string,
  minimum: number,
  maximum: number,
): string {
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} is required`);
  }
  const text = value.trim();
  if (text.length < minimum || text.length > maximum) {
    throw new ApiError(400, `${label} must be between ${minimum} and ${maximum} characters`);
  }
  return text;
}

function parseDate(value: unknown, label: string): Date {
  const text = requiredText(value, label, 10, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new ApiError(400, `${label} must use YYYY-MM-DD format`);
  }
  const parsed = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) {
    throw new ApiError(400, `${label} must be a valid calendar date`);
  }
  return parsed;
}

function optionalNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ApiError(400, `${label} must be a valid number`);
  }
  return value;
}

function parseGeofenceRadius(value: unknown): number {
  const radius = optionalNumber(value, "Geofence radius");
  if (radius < 20 || radius > 1000) {
    throw new ApiError(400, "Geofence radius must be between 20 and 1000 metres");
  }
  return radius;
}

export function validateCoordinates(
  latitude: number | undefined,
  longitude: number | undefined,
): void {
  if ((latitude === undefined) !== (longitude === undefined)) {
    throw new ApiError(400, "Both latitude and longitude must be provided together");
  }

  if (latitude !== undefined && (latitude < -90 || latitude > 90)) {
    throw new ApiError(400, "Latitude must be between -90 and 90");
  }

  if (longitude !== undefined && (longitude < -180 || longitude > 180)) {
    throw new ApiError(400, "Longitude must be between -180 and 180");
  }
}

export function validateDateRange(startDate: Date, endDate: Date): void {
  if (endDate < startDate) {
    throw new ApiError(400, "Project end date must be on or after the start date");
  }
}

export interface ProjectCreationInput {
  name: string;
  siteAddress: string;
  location: string;
  latitude?: number;
  longitude?: number;
  geofenceRadius: number;
  startDate: Date;
  endDate: Date;
  status?: ProjectStatus;
}

export interface ProjectUpdateInput {
  name?: string;
  siteAddress?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  geofenceRadius?: number;
  startDate?: Date;
  endDate?: Date;
  status?: ProjectStatus;
}

export function parseProjectCreationInput(value: unknown): ProjectCreationInput {
  const body = getObjectBody(value);

  const name = requiredText(body.name, "Project name", 2, 160);
  const siteAddress = requiredText(body.siteAddress, "Site address", 5, 240);
  const location = requiredText(body.location, "Project location", 2, 160);
  const startDate = parseDate(body.startDate, "Project start date");
  const endDate = parseDate(body.endDate, "Project end date");

  const latitude =
    body.latitude === undefined ? undefined : optionalNumber(body.latitude, "Latitude");
  const longitude =
    body.longitude === undefined ? undefined : optionalNumber(body.longitude, "Longitude");

  validateCoordinates(latitude, longitude);

  const geofenceRadius =
    body.geofenceRadius === undefined ? 100 : parseGeofenceRadius(body.geofenceRadius);

  validateDateRange(startDate, endDate);

  let status: ProjectStatus = "PLANNING";
  if (body.status !== undefined) {
    if (typeof body.status !== "string") {
      throw new ApiError(400, "Project status is required");
    }
    if (!PROJECT_STATUSES.includes(body.status as ProjectStatus)) {
      throw new ApiError(400, `Project status must be one of: ${PROJECT_STATUSES.join(", ")}`);
    }
    status = body.status as ProjectStatus;
  }

  return {
    name,
    siteAddress,
    location,
    latitude,
    longitude,
    geofenceRadius,
    startDate,
    endDate,
    status,
  };
}

export function parseProjectUpdateInput(value: unknown): ProjectUpdateInput {
  const body = getObjectBody(value);

  const input: ProjectUpdateInput = {};

  if (body.name !== undefined) {
    input.name = requiredText(body.name, "Project name", 2, 160);
  }
  if (body.siteAddress !== undefined) {
    input.siteAddress = requiredText(body.siteAddress, "Site address", 5, 240);
  }
  if (body.location !== undefined) {
    input.location = requiredText(body.location, "Project location", 2, 160);
  }

  if (body.latitude !== undefined) {
    input.latitude = optionalNumber(body.latitude, "Latitude");
  }
  if (body.longitude !== undefined) {
    input.longitude = optionalNumber(body.longitude, "Longitude");
  }
  if (body.geofenceRadius !== undefined) {
    input.geofenceRadius = parseGeofenceRadius(body.geofenceRadius);
  }

  let startDate: Date | undefined;
  let endDate: Date | undefined;
  if (body.startDate !== undefined) {
    startDate = parseDate(body.startDate, "Project start date");
    input.startDate = startDate;
  }
  if (body.endDate !== undefined) {
    endDate = parseDate(body.endDate, "Project end date");
    input.endDate = endDate;
  }

  if (body.status !== undefined) {
    if (typeof body.status !== "string") {
      throw new ApiError(400, "Project status is required");
    }
    if (!PROJECT_STATUSES.includes(body.status as ProjectStatus)) {
      throw new ApiError(400, `Project status must be one of: ${PROJECT_STATUSES.join(", ")}`);
    }
    input.status = body.status as ProjectStatus;
  }

  return input;
}

export { PROJECT_STATUSES };
