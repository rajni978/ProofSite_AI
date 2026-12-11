import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseProjectCreationInput,
  parseProjectUpdateInput,
} from "../src/middleware/validate-projects";

const validProject = {
  name: "  Riverside Tower  ",
  siteAddress: "  200 River Avenue  ",
  location: "  Portland, Oregon  ",
  startDate: "2027-04-01",
  endDate: "2028-08-31",
};

test("project creation input is normalized, allow-listed, and defaults status", () => {
  const input = parseProjectCreationInput({
    ...validProject,
    organizationId: "attacker-controlled",
    role: "ADMIN",
  });

  assert.deepEqual(input, {
    name: "Riverside Tower",
    siteAddress: "200 River Avenue",
    location: "Portland, Oregon",
    latitude: undefined,
    longitude: undefined,
    geofenceRadius: 100,
    startDate: new Date("2027-04-01T00:00:00.000Z"),
    endDate: new Date("2028-08-31T00:00:00.000Z"),
    status: "PLANNING",
  });
});

test("project creation accepts an explicit status", () => {
  const input = parseProjectCreationInput({ ...validProject, status: "ACTIVE" });
  assert.equal(input.status, "ACTIVE");
});

test("project creation rejects invalid statuses", () => {
  assert.throws(
    () => parseProjectCreationInput({ ...validProject, status: "DRAFT" }),
    /Project status must be one of/,
  );
  assert.throws(
    () => parseProjectCreationInput({ ...validProject, status: 123 }),
    /Project status is required/,
  );
});

test("project creation ignores client-supplied organizationId", () => {
  const input = parseProjectCreationInput({
    ...validProject,
    organizationId: "000000000000000000000000",
    role: "ADMIN",
  });

  assert.equal("organizationId" in input, false);
  assert.equal(input.name, "Riverside Tower");
});

test("project creation rejects invalid text fields", () => {
  assert.throws(
    () => parseProjectCreationInput({ ...validProject, name: "x" }),
    /between 2 and 160 characters/,
  );
  assert.throws(
    () => parseProjectCreationInput({ ...validProject, siteAddress: "ab" }),
    /between 5 and 240 characters/,
  );
  assert.throws(
    () => parseProjectCreationInput({ ...validProject, location: "x" }),
    /between 2 and 160 characters/,
  );
});

test("project creation rejects invalid dates and endDate before startDate", () => {
  assert.throws(
    () => parseProjectCreationInput({ ...validProject, startDate: "2026-02-29" }),
    /valid calendar date/,
  );
  assert.throws(
    () => parseProjectCreationInput({ ...validProject, startDate: "not-a-date" }),
    /YYYY-MM-DD format/,
  );
  assert.throws(
    () =>
      parseProjectCreationInput({
        ...validProject,
        startDate: "2027-08-31",
        endDate: "2027-04-01",
      }),
    /end date must be on or after/,
  );
});

test("project update allows partial input and ignores organizationId", () => {
  const input = parseProjectUpdateInput({
    name: "  Updated Tower  ",
    organizationId: "attacker-controlled",
  });

  assert.deepEqual(input, {
    name: "Updated Tower",
  });
});

test("project update parser parses individual dates without cross-validation", () => {
  // Date-range enforcement for partial updates happens in the controller,
  // which has access to the stored project dates.
  const input = parseProjectUpdateInput({
    startDate: "2027-08-31",
    endDate: "2027-04-01",
  });

  assert.equal(input.startDate?.toISOString(), new Date("2027-08-31T00:00:00.000Z").toISOString());
  assert.equal(input.endDate?.toISOString(), new Date("2027-04-01T00:00:00.000Z").toISOString());
});

test("project update rejects invalid status", () => {
  assert.throws(
    () => parseProjectUpdateInput({ status: "DRAFT" }),
    /Project status must be one of/,
  );
});
