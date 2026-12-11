import mongoose from "mongoose";
import { Organization } from "../models/organization.model";
import { Project } from "../models/project.model";

export const E2E_DATABASE_NAME = "proofsite_ai_e2e";

type MongoConnectOptions = Parameters<typeof mongoose.connect>[1];

function normalizeE2EHost(value: string): string {
  const candidate = value.trim();
  if (!candidate || candidate.includes("*")) {
    throw new Error("E2E MongoDB host allowlist entries must be exact hostnames");
  }

  let parsedHost: URL;
  try {
    parsedHost = new URL(`mongodb://${candidate}/`);
  } catch {
    throw new Error("E2E MongoDB host allowlist contains an invalid hostname");
  }

  if (
    !parsedHost.hostname ||
    parsedHost.port ||
    parsedHost.username ||
    parsedHost.password ||
    parsedHost.pathname !== "/" ||
    parsedHost.search ||
    parsedHost.hash
  ) {
    throw new Error("E2E MongoDB host allowlist entries must be exact hostnames");
  }

  return parsedHost.hostname.toLowerCase().replace(/\.$/, "");
}

function getAllowedE2EHosts(allowedHosts: string | undefined): Set<string> {
  if (!allowedHosts?.trim()) {
    throw new Error("E2E_MONGODB_ALLOWED_HOSTS must be explicitly configured");
  }

  const hosts = allowedHosts.split(",").map(normalizeE2EHost);
  if (new Set(hosts).size !== hosts.length) {
    throw new Error("E2E_MONGODB_ALLOWED_HOSTS must not contain duplicate hosts");
  }
  return new Set(hosts);
}

export function assertE2EDatabaseUri(
  uri: string,
  e2eTestMode = process.env.E2E_TEST_MODE === "true",
  allowedHosts = process.env.E2E_MONGODB_ALLOWED_HOSTS,
): void {
  if (!e2eTestMode) {
    throw new Error("E2E database access requires E2E_TEST_MODE=true");
  }

  const approvedHosts = getAllowedE2EHosts(allowedHosts);
  let parsedUri: URL;
  try {
    parsedUri = new URL(uri);
  } catch {
    throw new Error(
      `E2E database access requires a MongoDB URI targeting ${E2E_DATABASE_NAME}`,
    );
  }

  if (!["mongodb:", "mongodb+srv:"].includes(parsedUri.protocol)) {
    throw new Error(
      `E2E database access requires a MongoDB URI targeting ${E2E_DATABASE_NAME}`,
    );
  }

  const hostname = parsedUri.hostname.toLowerCase().replace(/\.$/, "");
  if (!hostname || !approvedHosts.has(hostname)) {
    throw new Error("MongoDB host is not in E2E_MONGODB_ALLOWED_HOSTS");
  }

  let databaseName: string;
  if (parsedUri.searchParams.has("dbName")) {
    throw new Error(
      `E2E database access requires a MongoDB URI targeting ${E2E_DATABASE_NAME}`,
    );
  }
  try {
    databaseName = decodeURIComponent(parsedUri.pathname.slice(1));
  } catch {
    throw new Error(
      `E2E database access requires a MongoDB URI targeting ${E2E_DATABASE_NAME}`,
    );
  }

  if (databaseName !== E2E_DATABASE_NAME) {
    throw new Error(
      `E2E database access is restricted to ${E2E_DATABASE_NAME}`,
    );
  }
}

export async function connectToMongo(
  uri: string,
  options?: MongoConnectOptions,
): Promise<void> {
  const isE2E = process.env.E2E_TEST_MODE === "true";
  const configuredEnvPath = process.env.DOTENV_CONFIG_PATH?.replaceAll(
    "\\",
    "/",
  );
  const e2eConfigSelected =
    configuredEnvPath === ".env.e2e" ||
    configuredEnvPath?.endsWith("/.env.e2e") === true;
  if (e2eConfigSelected && !isE2E) {
    throw new Error("The .env.e2e configuration requires E2E_TEST_MODE=true");
  }
  if (isE2E) assertE2EDatabaseUri(uri);

  await mongoose.connect(uri, options);

  if (isE2E && mongoose.connection.name !== E2E_DATABASE_NAME) {
    await mongoose.disconnect();
    throw new Error(
      `E2E database connection resolved to an unexpected database; only ${E2E_DATABASE_NAME} is permitted`,
    );
  }
}

export async function connectToE2EDatabase(
  uri: string,
  options?: MongoConnectOptions,
): Promise<void> {
  if (process.env.E2E_TEST_MODE !== "true") {
    throw new Error("E2E database connections require E2E_TEST_MODE=true");
  }
  assertE2EDatabaseUri(uri);
  await connectToMongo(uri, options);
}

export async function connectToDatabase(uri: string): Promise<void> {
  await connectToMongo(uri);
  await Promise.all([Organization.init(), Project.init()]);
  console.log("Connected to MongoDB");
}
