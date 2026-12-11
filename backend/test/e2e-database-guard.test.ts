import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertE2EDatabaseUri,
  connectToMongo,
  E2E_DATABASE_NAME,
} from "../src/config/database";

const allowedHost = "e2e-cluster.proofsite.test";

test("E2E database guard accepts the allowlisted host and exact database", () => {
  assert.doesNotThrow(() =>
    assertE2EDatabaseUri(
      `mongodb://${allowedHost}/${E2E_DATABASE_NAME}`,
      true,
      allowedHost,
    ),
  );
  assert.doesNotThrow(() =>
    assertE2EDatabaseUri(
      `mongodb+srv://user:password@${allowedHost}/${E2E_DATABASE_NAME}?retryWrites=true`,
      true,
      allowedHost,
    ),
  );
});

test("E2E database guard rejects unapproved hosts and missing allowlists", () => {
  assert.throws(
    () =>
      assertE2EDatabaseUri(
        `mongodb://unapproved.proofsite.test/${E2E_DATABASE_NAME}`,
        true,
        allowedHost,
      ),
    /not in E2E_MONGODB_ALLOWED_HOSTS/,
  );
  assert.throws(
    () =>
      assertE2EDatabaseUri(
        `mongodb://${allowedHost}/${E2E_DATABASE_NAME}`,
        true,
        "",
      ),
    /must be explicitly configured/,
  );
});

test("E2E database guard rejects missing mode, alternate databases, and URI overrides", () => {
  assert.throws(
    () =>
      assertE2EDatabaseUri(
        `mongodb://${allowedHost}/${E2E_DATABASE_NAME}`,
        false,
        allowedHost,
      ),
    /E2E_TEST_MODE=true/,
  );
  assert.throws(
    () =>
      assertE2EDatabaseUri(
        `mongodb://${allowedHost}/proofsite_ai`,
        true,
        allowedHost,
      ),
    /restricted to proofsite_ai_e2e/,
  );
  assert.throws(
    () => assertE2EDatabaseUri(`mongodb://${allowedHost}`, true, allowedHost),
    /proofsite_ai_e2e/,
  );
  assert.throws(
    () =>
      assertE2EDatabaseUri(
        `mongodb:///${E2E_DATABASE_NAME}`,
        true,
        allowedHost,
      ),
    /not in E2E_MONGODB_ALLOWED_HOSTS/,
  );
  assert.throws(
    () =>
      assertE2EDatabaseUri(
        `mongodb://${allowedHost}/${E2E_DATABASE_NAME}?dbName=proofsite_ai`,
        true,
        allowedHost,
      ),
    /targeting proofsite_ai_e2e/,
  );
});

test("selecting .env.e2e cannot connect with E2E mode disabled", async () => {
  const previousMode = process.env.E2E_TEST_MODE;
  const previousConfigPath = process.env.DOTENV_CONFIG_PATH;
  process.env.E2E_TEST_MODE = "false";
  process.env.DOTENV_CONFIG_PATH = "../.env.e2e";

  try {
    await assert.rejects(
      connectToMongo(`mongodb://localhost/${E2E_DATABASE_NAME}`),
      /\.env\.e2e configuration requires E2E_TEST_MODE=true/,
    );
  } finally {
    if (previousMode === undefined) delete process.env.E2E_TEST_MODE;
    else process.env.E2E_TEST_MODE = previousMode;

    if (previousConfigPath === undefined) delete process.env.DOTENV_CONFIG_PATH;
    else process.env.DOTENV_CONFIG_PATH = previousConfigPath;
  }
});
