import { createHmac, timingSafeEqual } from "node:crypto";

export const E2E_SEED_MANIFEST_ID = "admin-dashboard-v1";
export const E2E_SEED_OWNER = "proofsite-e2e-seed";
export const E2E_SEED_GROUPS = [
  "users",
  "organizations",
  "projects",
  "projectAssignments",
  "workerProjectAssignments",
  "attendances",
  "submissions",
  "aiVerifications",
  "milestones",
  "payments",
  "invitations",
] as const;

export type E2ESeedGroup = (typeof E2E_SEED_GROUPS)[number];
export type E2ESeedRecordIds = Record<E2ESeedGroup, string[]>;

export interface E2ESeedManifest {
  _id: string;
  createdBy: string;
  createdAt: Date;
  runId: string;
  version: 1;
  recordIds: E2ESeedRecordIds;
  signature: string;
}

export interface E2ECleanupStore {
  findOwnedIds(
    group: E2ESeedGroup,
    ids: string[],
    runId: string,
  ): Promise<string[]>;
  deleteOwned(
    group: E2ESeedGroup,
    ids: string[],
    runId: string,
  ): Promise<number>;
}

const expectedRecordCounts: Record<E2ESeedGroup, number> = {
  users: 3,
  organizations: 1,
  projects: 1,
  projectAssignments: 1,
  workerProjectAssignments: 1,
  attendances: 1,
  submissions: 1,
  aiVerifications: 1,
  milestones: 1,
  payments: 1,
  invitations: 1,
};

const runIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const objectIdPattern = /^[0-9a-f]{24}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, expected: string[]): boolean {
  const actualKeys = Object.keys(value).sort();
  const expectedKeys = [...expected].sort();
  return (
    actualKeys.length === expectedKeys.length &&
    actualKeys.every((key, index) => key === expectedKeys[index])
  );
}

function readRecordIds(value: unknown): E2ESeedRecordIds {
  if (!isRecord(value) || !hasExactKeys(value, [...E2E_SEED_GROUPS])) {
    throw new Error("E2E seed manifest record groups are invalid");
  }

  const readGroup = (group: E2ESeedGroup): string[] => {
    const rawIds = value[group];
    if (
      !Array.isArray(rawIds) ||
      rawIds.length !== expectedRecordCounts[group]
    ) {
      throw new Error(`E2E seed manifest ${group} entries are invalid`);
    }

    const ids: string[] = [];
    for (const id of rawIds) {
      if (typeof id !== "string" || !objectIdPattern.test(id)) {
        throw new Error(`E2E seed manifest ${group} contains an invalid record ID`);
      }
      ids.push(id);
    }
    if (new Set(ids).size !== ids.length) {
      throw new Error(`E2E seed manifest ${group} contains duplicate record IDs`);
    }
    return ids;
  };

  return {
    users: readGroup("users"),
    organizations: readGroup("organizations"),
    projects: readGroup("projects"),
    projectAssignments: readGroup("projectAssignments"),
    workerProjectAssignments: readGroup("workerProjectAssignments"),
    attendances: readGroup("attendances"),
    submissions: readGroup("submissions"),
    aiVerifications: readGroup("aiVerifications"),
    milestones: readGroup("milestones"),
    payments: readGroup("payments"),
    invitations: readGroup("invitations"),
  };
}

function manifestPayload(
  manifest: Omit<E2ESeedManifest, "signature">,
): string {
  return JSON.stringify({
    _id: manifest._id,
    createdBy: manifest.createdBy,
    createdAt: manifest.createdAt.toISOString(),
    runId: manifest.runId,
    version: manifest.version,
    recordIds: Object.fromEntries(
      E2E_SEED_GROUPS.map((group) => [group, manifest.recordIds[group]]),
    ),
  });
}

function signManifest(
  manifest: Omit<E2ESeedManifest, "signature">,
  secret: string,
): string {
  if (Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("JWT_SECRET must be at least 32 bytes to protect the E2E manifest");
  }
  const key = createHmac("sha256", secret)
    .update("proofsite-ai-e2e-seed-manifest-v1")
    .digest();
  return createHmac("sha256", key)
    .update(manifestPayload(manifest))
    .digest("hex");
}

export function createE2ESeedManifest(
  input: Omit<E2ESeedManifest, "signature">,
  secret: string,
): E2ESeedManifest {
  if (
    input._id !== E2E_SEED_MANIFEST_ID ||
    input.createdBy !== E2E_SEED_OWNER ||
    input.version !== 1 ||
    !runIdPattern.test(input.runId)
  ) {
    throw new Error("E2E seed manifest metadata is invalid");
  }
  const manifest = { ...input, recordIds: readRecordIds(input.recordIds) };
  return { ...manifest, signature: signManifest(manifest, secret) };
}

export function validateE2ESeedManifest(
  value: unknown,
  secret: string,
  expectedRunId: string,
): E2ESeedManifest {
  const manifestKeys = [
    "_id",
    "createdBy",
    "createdAt",
    "runId",
    "version",
    "recordIds",
    "signature",
  ];
  if (!isRecord(value) || !hasExactKeys(value, manifestKeys)) {
    throw new Error("E2E seed manifest fields are invalid");
  }

  const { _id, createdBy, createdAt, runId, version, signature } = value;
  if (
    _id !== E2E_SEED_MANIFEST_ID ||
    createdBy !== E2E_SEED_OWNER ||
    !(createdAt instanceof Date) ||
    !Number.isFinite(createdAt.getTime()) ||
    runId !== expectedRunId ||
    typeof runId !== "string" ||
    !runIdPattern.test(runId) ||
    version !== 1 ||
    typeof signature !== "string" ||
    !/^[0-9a-f]{64}$/.test(signature)
  ) {
    throw new Error("E2E seed manifest metadata or run ID is invalid");
  }

  const unsignedManifest = {
    _id,
    createdBy,
    createdAt,
    runId,
    version: 1 as const,
    recordIds: readRecordIds(value.recordIds),
  };
  const expectedSignature = signManifest(unsignedManifest, secret);
  const actualSignatureBuffer = Buffer.from(signature, "hex");
  const expectedSignatureBuffer = Buffer.from(expectedSignature, "hex");
  if (
    actualSignatureBuffer.length !== expectedSignatureBuffer.length ||
    !timingSafeEqual(actualSignatureBuffer, expectedSignatureBuffer)
  ) {
    throw new Error("E2E seed manifest signature is invalid");
  }

  return { ...unsignedManifest, signature };
}

export async function cleanupE2ERecords(
  rawManifest: unknown,
  secret: string,
  expectedRunId: string,
  store: E2ECleanupStore,
): Promise<E2ESeedManifest> {
  const manifest = validateE2ESeedManifest(
    rawManifest,
    secret,
    expectedRunId,
  );
  const ownedIds: Partial<Record<E2ESeedGroup, string[]>> = {};

  for (const group of E2E_SEED_GROUPS) {
    ownedIds[group] = await store.findOwnedIds(
      group,
      manifest.recordIds[group],
      manifest.runId,
    );
    const actualIds = ownedIds[group] ?? [];
    if (
      actualIds.length !== manifest.recordIds[group].length ||
      new Set(actualIds).size !== actualIds.length ||
      manifest.recordIds[group].some((id) => !actualIds.includes(id))
    ) {
      throw new Error(
        `E2E cleanup ownership verification failed for ${group}`,
      );
    }
  }

  for (const group of E2E_SEED_GROUPS) {
    const deletedCount = await store.deleteOwned(
      group,
      manifest.recordIds[group],
      manifest.runId,
    );
    if (deletedCount !== manifest.recordIds[group].length) {
      throw new Error(`E2E cleanup could not safely delete ${group}`);
    }
  }

  return manifest;
}
