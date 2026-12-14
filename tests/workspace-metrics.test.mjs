import assert from "node:assert/strict";
import test from "node:test";
import { countActiveStages, loadWorkspaceData, workspaceValue } from "../src/features/dashboard/workspace-metrics.ts";

test("failed or timed-out loader is unavailable without suppressing successful sibling results", async () => {
  assert.deepEqual(await Promise.all([
    loadWorkspaceData(async () => 0, 100),
    loadWorkspaceData(async () => { throw Error("synthetic unavailable"); }, 100),
    loadWorkspaceData(() => new Promise(() => {}), 5),
  ]), [{ kind: "ready", data: 0 }, { kind: "unavailable" }, { kind: "unavailable" }]);
});

test("reported zero remains zero; no score and unavailable are distinct", () => {
  assert.deepEqual(workspaceValue(0, false), { kind: "ready", value: 0 });
  assert.deepEqual(workspaceValue(null, false), { kind: "missing" });
  assert.deepEqual(workspaceValue(0, true), { kind: "unavailable" });
});

test("only screening, scheduled interviews and test tasks count as active stages", () => {
  assert.equal(countActiveStages(["screening", "interview_scheduled", "test_task", "no_response", "offer", "withdrawn"].map(responseStatus => ({responseStatus}))), 3);
});
