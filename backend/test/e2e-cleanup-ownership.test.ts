import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cleanupE2ERecords,
  createE2ESeedManifest,
  E2E_SEED_GROUPS,
  type E2ECleanupStore,
  type E2ESeedGroup,
  type E2ESeedRecordIds,
} from "../src/utils/e2e-seed-manifest";

const runId = "11111111-2222-4333-8444-555555555555";
const otherRunId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const secret = "test-only-e2e-manifest-secret-with-more-than-32-bytes";

function createFixture() {
  let nextId = 1;
  const createIds = (count: number): string[] =>
    Array.from({ length: count }, () =>
      (nextId++).toString(16).padStart(24, "0"),
    );
  const recordIds: E2ESeedRecordIds = {
    users: createIds(3),
    organizations: createIds(1),
    projects: createIds(1),
    projectAssignments: createIds(1),
    workerProjectAssignments: createIds(1),
    attendances: createIds(1),
    submissions: createIds(1),
    aiVerifications: createIds(1),
    milestones: createIds(1),
    payments: createIds(1),
    invitations: createIds(1),
  };
  const manifest = createE2ESeedManifest(
    {
      _id: "admin-dashboard-v1",
      createdBy: "proofsite-e2e-seed",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      runId,
      version: 1,
      recordIds,
    },
    secret,
  );
  const ownedRecords = new Map<E2ESeedGroup, Map<string, string>>();
  for (const group of E2E_SEED_GROUPS) {
    ownedRecords.set(
      group,
      new Map(recordIds[group].map((id) => [id, runId])),
    );
  }
  let deleteCalls = 0;
  const store: E2ECleanupStore = {
    async findOwnedIds(group, ids, requestedRunId) {
      const records = ownedRecords.get(group);
      return ids.filter((id) => records?.get(id) === requestedRunId);
    },
    async deleteOwned(group, ids, requestedRunId) {
      const records = ownedRecords.get(group);
      let deleted = 0;
      for (const id of ids) {
        if (records?.get(id) === requestedRunId) {
          records.delete(id);
          deleted += 1;
          deleteCalls += 1;
        }
      }
      return deleted;
    },
  };

  return { manifest, ownedRecords, store, getDeleteCalls: () => deleteCalls };
}

test("cleanup refuses valid ObjectIds without matching E2E run ownership", async () => {
  const fixture = createFixture();
  fixture.ownedRecords
    .get("users")
    ?.set(fixture.manifest.recordIds.users[0], otherRunId);

  await assert.rejects(
    cleanupE2ERecords(fixture.manifest, secret, runId, fixture.store),
    /ownership verification failed for users/,
  );
  assert.equal(fixture.getDeleteCalls(), 0);
});

test("cleanup refuses a mismatched run identifier before querying records", async () => {
  const fixture = createFixture();

  await assert.rejects(
    cleanupE2ERecords(fixture.manifest, secret, otherRunId, fixture.store),
    /metadata or run ID is invalid/,
  );
  assert.equal(fixture.getDeleteCalls(), 0);
});

test("cleanup refuses a modified manifest even when replacement IDs are valid", async () => {
  const fixture = createFixture();
  const changedManifest = {
    ...fixture.manifest,
    recordIds: {
      ...fixture.manifest.recordIds,
      users: [
        "ffffffffffffffffffffffff",
        ...fixture.manifest.recordIds.users.slice(1),
      ],
    },
  };

  await assert.rejects(
    cleanupE2ERecords(changedManifest, secret, runId, fixture.store),
    /signature is invalid/,
  );
  assert.equal(fixture.getDeleteCalls(), 0);
});

test("cleanup removes all verified E2E-owned records for the matching run", async () => {
  const fixture = createFixture();

  await cleanupE2ERecords(fixture.manifest, secret, runId, fixture.store);

  assert.equal(fixture.getDeleteCalls(), 13);
  for (const group of E2E_SEED_GROUPS) {
    assert.equal(fixture.ownedRecords.get(group)?.size, 0);
  }
});
