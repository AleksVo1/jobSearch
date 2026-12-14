import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import ts from "typescript";

const exports = {};
const source = readFileSync(new URL("../src/server/connectors/external-source-stage3/jobicy-utc-read-session.ts", import.meta.url), "utf8");
runInNewContext(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, {
  exports,
  require(name) {
    if (name === "server-only") return {};
    assert.equal(name, "drizzle-orm", "must not resolve a DB, settings, credentials or transport");
    return { sql };
  },
  fetch() { assert.fail("no provider call"); },
});
const { createJobicyUtcReadSession } = exports;
const dialect = new PgDialect();
const ROLE = "jobicy_fixture_reader";
const STAMP = "2026-12-14T16:35:17.456789+00:00";
const valid = { currentRole: ROLE, sessionRole: ROLE, timezone: "UTC", readOnly: "on", dateStyle: "ISO, YMD", ordinaryLogin: true };
const config = { accessMode: "read only", isolationLevel: "read committed" };
const plain = (x) => JSON.parse(JSON.stringify(x));

function fixture({ proof = [valid], rejection = "", ...override } = {}) {
  const calls = [];
  const options = {
    mode: "synthetic", readerRole: () => ROLE, authorized: () => true,
    dedicatedConnection: () => {
      calls.push(["open"]);
      return {
        async transaction(work, flags) {
          calls.push(["begin", 17, plain(flags)]);
          if (rejection === "begin") throw new Error("private synthetic begin error");
          const tx = {
            execute(query) {
              const rendered = dialect.sqlToQuery(query);
              const statement = rendered.sql.replace(/\s+/gu, " ").trim();
              if (statement.includes("pg_catalog.pg_roles")) {
                calls.push(["attest", 17, statement]);
                if (rejection === "proof") throw new Error("private synthetic proof error");
                return Promise.resolve(proof);
              }
              assert.equal(statement, "SELECT $1::text AS fixture");
              calls.push([rendered.params[0], 17]);
              return Promise.resolve([{ fixture: STAMP }]);
            },
          };
          await work(tx);
          if (rejection === "commit") throw new Error("private synthetic commit error");
          calls.push(["end", 17]);
        },
      };
    },
    ...override,
  };
  return { hold: createJobicyUtcReadSession(options), calls };
}

test("one dedicated read-only transaction attests and preserves native exact text for both reads", async () => {
  const { hold, calls } = fixture();
  assert.deepEqual(calls, []);
  await hold(async ({ timezone, database }) => {
    assert.equal(timezone, "UTC");
    assert.deepEqual(Object.keys(database), ["execute"]);
    const first = await database.execute(sql`SELECT ${"snapshot"}::text AS fixture`);
    const next = await database.execute(sql`SELECT ${"detail"}::text AS fixture`);
    assert.equal(first[0].fixture, STAMP);
    assert.equal(next[0].fixture, first[0].fixture);
  });
  assert.deepEqual(calls.map(([tag, transaction]) => [tag, transaction]), [
    ["open", undefined], ["begin", 17], ["attest", 17], ["snapshot", 17], ["detail", 17], ["end", 17],
  ]);
  assert.deepEqual(calls[1][2], config);
  assert.match(calls[2][2], /CURRENT_USER::text AS "currentRole", SESSION_USER::text AS "sessionRole"/u);
  assert.match(calls[2][2], /transaction_read_only.+TimeZone.+DateStyle/u);
  assert.doesNotMatch(calls[2][2], /\b(?:GRANT|ALTER|SET LOCAL|UPDATE|INSERT|DELETE)\b/u);
});

test("missing or non-verified owner authority, shared/internal login, invalid role or absent connection never opens a session", async () => {
  for (const options of [
    { authorized: undefined }, { authorized: () => false }, { authorized: () => "yes" },
    { authorized: () => { throw new Error("no identity"); } },
    { readerRole: () => null }, { readerRole: () => "postgres" }, { readerRole: () => "service_role" },
    { readerRole: () => "jobsearch_jobicy_read_definer" }, { readerRole: () => "pg_read_all_data" },
    { readerRole: () => "unproved role" }, { dedicatedConnection: undefined }, { mode: "live" },
  ]) {
    const { hold, calls } = fixture(options);
    await hold(async () => assert.fail("no consumer"));
    assert.deepEqual(calls, []);
  }
});

test("a mismatched initial/effective login, insufficient role metadata, wrong UTC/ISO or writable transaction sends no reads", async () => {
  for (const proof of [[], [valid, valid],
    ...[
      { currentRole: "other" }, { sessionRole: "other" }, { ordinaryLogin: false }, { ordinaryLogin: "true" },
      { timezone: "Pacific/Auckland" }, { timezone: "Etc/UTC" }, { dateStyle: "SQL, MDY" },
      { readOnly: "off" }, { readOnly: true },
    ].map(extra => [{ ...valid, ...extra }]),
  ]) {
    const { hold, calls } = fixture({ proof });
    await hold(async () => assert.fail("must not expose failed attestation"));
    assert.deepEqual(calls.map(([tag]) => tag), ["open", "begin", "attest", "end"]);
  }
});

test("begin, attestation or closing errors stop after exactly one attempt and expose no driver details", async () => {
  for (const rejection of ["begin", "proof", "commit"]) {
    const { hold, calls } = fixture({ rejection });
    let entered = false;
    await assert.rejects(hold(async () => { entered = true; }), /^Error: jobicy_utc_read_session_unavailable$/u);
    assert.equal(entered, rejection === "commit");
    assert.equal(calls.filter(([tag]) => tag === "open").length, 1);
    assert.equal(calls.filter(([tag]) => tag === "begin").length, 1);
  }
});

test("revocation blocks another query and rejects a formerly captured result", async () => {
  let approved = true;
  const { hold, calls } = fixture({ authorized: () => approved });
  await assert.rejects(hold(async ({ database }) => {
    await database.execute(sql`SELECT ${"snapshot"}::text AS fixture`);
    approved = false;
    assert.throws(() => database.execute(sql`SELECT ${"detail"}::text AS fixture`), /jobicy_utc_read_session_unavailable/u);
  }), /jobicy_utc_read_session_unavailable/u);
  assert.deepEqual(calls.map(([tag]) => tag), ["open", "begin", "attest", "snapshot"]);
});

test("transaction executor cannot be used after the callback has settled", async () => {
  const { hold, calls } = fixture();
  let captured;
  await hold(async ({ database }) => { captured = database; });
  assert.throws(() => captured.execute(sql`SELECT ${"detail"}::text AS fixture`), /jobicy_utc_read_session_unavailable/u);
  assert.deepEqual(calls.map(([tag]) => tag), ["open", "begin", "attest", "end"]);
});
