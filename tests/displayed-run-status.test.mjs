import assert from "node:assert/strict";
import { test } from "node:test";
import { displayedRunStatus } from "../src/server/services/displayed-run-status.ts";

const startedAt = new Date("2026-12-14T10:00:00Z");
const now = startedAt.getTime();

test("running status expires at exactly five minutes without modifying the persisted run", () => {
  const run = Object.freeze({ status: "running", startedAt });
  assert.equal(displayedRunStatus(run, now + 299_999), "running");
  assert.equal(displayedRunStatus(run, now + 300_000), "failed");
  assert.equal(displayedRunStatus(run, now + 599_999), "failed");
  assert.equal(displayedRunStatus(run, now + 600_001), "failed");
  assert.equal(run.status, "running");
});

test("a stale timestamp does not override a terminal status", () => {
  for (const status of ["success", "partial", "failed"]) {
    assert.equal(displayedRunStatus({ status, startedAt }, now + 900_000), status);
  }
});
