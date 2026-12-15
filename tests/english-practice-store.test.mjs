import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/features/english-learning/practice-store.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

function fixture({ locked = false, denied = false, quota = false, noLocks = false } = {}) {
  const records = new Map();
  let holding = false;
  const localStorage = {
    getItem(key) {
      if (denied) throw new Error("Storage denied");
      return records.get(key) ?? null;
    },
    setItem(key, raw) {
      assert.ok(holding);
      if (quota) throw new Error("Storage full");
      records.set(key, raw);
    },
    removeItem(key) {
      assert.ok(holding);
      records.delete(key);
    },
  };
  const locks = {
    request(key, options, action) {
      assert.equal(options.ifAvailable, true);
      holding = !locked;
      try { return action(locked ? null : { name: key }); }
      finally { holding = false; }
    },
  };
  const library = { exports: {} };
  vm.runInNewContext(outputText, {
    module: library, exports: library.exports, window: { localStorage },
    navigator: noLocks ? {} : { locks },
  });
  return { ...library.exports, records };
}

test("only validated user IDs or guest pseudonyms are eligible, with distinct scopes", () => {
  const { practiceOwner } = fixture();
  const guestId = "pseudonymous-id";
  assert.equal(practiceOwner({ guestId }), "guest:" + guestId);
  assert.equal(practiceOwner({ guestId, userId: guestId }), "user:" + guestId);
  for (const userId of ["", "abc", "default", "user@example.org", "anonymous:secret", "a".repeat(129)]) {
    assert.equal(practiceOwner({ guestId, userId }), null);
  }
  assert.equal(practiceOwner({}), null);
});

test("no identity, denied reads and unavailable Web Locks never enable writes", async () => {
  for (const options of [{ denied: true }, { noLocks: true }, {}]) {
    const { openPracticeStore, writePracticeStore, records } = fixture(options);
    const state = openPracticeStore(options.denied || options.noLocks ? "alpha" : null);
    assert.equal(state.mode, "temporary");
    assert.equal(await writePracticeStore(state, "ignored"), state);
    assert.equal(records.size, 0);
  }
});

test("stale writes and resets cannot clobber a newer tab; reset touches one key only", async () => {
  const { openPracticeStore, writePracticeStore, records } = fixture();
  const firstTab = openPracticeStore("alpha");
  const otherTab = openPracticeStore("alpha");
  records.set("beta", "different owner");
  const saved = await writePracticeStore(firstTab, "first");
  assert.equal(saved.mode, "local");
  assert.equal(saved.raw, "first");
  assert.equal((await writePracticeStore(otherTab, "stale")).mode, "conflict");
  assert.equal((await writePracticeStore(otherTab, null)).mode, "conflict");
  assert.equal(records.get("alpha"), "first");
  const reset = await writePracticeStore(saved, null);
  assert.equal(reset.mode, "local");
  assert.equal(reset.raw, null);
  assert.equal(records.has("alpha"), false);
  assert.equal(records.get("beta"), "different owner");
});

test("contended locks, storage write failures and protected records do not prompt retries", async () => {
  for (const [options, mode] of [[{locked: true}, "conflict"], [{quota: true}, "failed"], [{}, "unreadable"]]) {
    const { openPracticeStore, writePracticeStore, records } = fixture(options);
    records.set("alpha", "preserve");
    const read = openPracticeStore("alpha");
    const result = await writePracticeStore(mode === "unreadable" ? { ...read, mode } : read, "changed");
    assert.equal(result.mode, mode);
    assert.equal(records.get("alpha"), "preserve");
    assert.equal(await writePracticeStore(result, null), result);
    assert.equal(records.get("alpha"), "preserve");
  }
});
