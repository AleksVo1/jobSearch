import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import ts from "typescript";

const exported = {};
const compiled = ts.transpileModule(readFileSync(new URL("../src/server/services/external-source-refresh-store.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
runInNewContext(compiled, { exports: exported, Buffer,
  require(name) {
    assert.equal(name, "drizzle-orm", "No production DB or transport dependency in the primitive");
    return { sql };
  },
});
const { createSourceRefreshStore, withReservedExternalSourceRequest } = exported;
const UA_QA = { provider: "jobicy", country: "UA", filter: "qa", version: 1 };
const UA_MANUAL = { ...UA_QA, filter: "manual-qa" };
const HIMALAYAS = { ...UA_QA, provider: "himalayas" };
const at = "2026-12-14T12:00:00Z";
const FAKE_LEASE = { scope: UA_QA, fence: "1", startedAt: at, leaseUntil: at, nextPassAt: at };
const plain = (value) => JSON.parse(JSON.stringify(value));
const row = (id, extra = {}) => ({ source: "jobicy", externalId: String(id), availability: "unknown", title: "Synthetic QA", ...extra });
const delayInMs = (later, earlier) => Date.parse(later) - Date.parse(earlier);

function mustGrant(result) {
  assert.equal(result.kind, "granted", JSON.stringify(result));
  return result.lease;
}

test("default-off Stage 1 does not open a DB or run a synthetic request", async () => {
  let dbCalls = 0, io = 0;
  const store = createSourceRefreshStore({ database: () => { dbCalls++; throw new Error("No DB allowed"); } });
  assert.equal((await store.claim(UA_QA)).reason, "disabled");
  assert.equal((await store.read(UA_QA)).reason, "disabled");
  assert.equal((await withReservedExternalSourceRequest(store, FAKE_LEASE, async () => { io++; })).reason, "disabled");
  assert.equal(dbCalls, 0);
  assert.equal(io, 0);
});

test("DB denial/unavailable and malformed permit responses never run I/O", async () => {
  for (const database of [
    () => { throw new Error("Synthetic database unavailable"); },
    () => ({ execute: async () => { throw new Error("Synthetic denied query"); } }),
    () => ({ execute: async () => [{ value: { kind: "reserved", attempt: 6 } }] }),
  ]) {
    let io = 0;
    const store = createSourceRefreshStore({ database, enabled: () => true });
    assert.equal((await withReservedExternalSourceRequest(store, FAKE_LEASE, async () => { io++; })).reason, "unavailable");
    assert.equal(io, 0);
  }
});

test("local scope/size guards return without DB or callback", async () => {
  let dbCalls = 0;
  const store = createSourceRefreshStore({ database: () => { dbCalls++; throw new Error("Unexpected DB"); }, enabled: () => true });
  assert.equal((await store.claim({ ...UA_QA, provider: "other" })).reason, "invalid_scope");
  assert.equal((await store.claim({ ...UA_QA, country: "US" })).reason, "invalid_scope");
  assert.equal((await store.claim({ ...UA_QA, version: 2 })).reason, "invalid_scope");
  assert.equal((await store.reserve({ ...FAKE_LEASE, fence: "0" })).reason, "invalid_scope");
  assert.equal((await store.finish(FAKE_LEASE, { outcome: "complete", jobs: Array(51).fill(row("synthetic")) })).reason, "invalid_snapshot");
  assert.equal((await store.finish(FAKE_LEASE, { outcome: "complete", jobs: [row("synthetic", { detail: "x".repeat(300000) })] })).reason, "invalid_snapshot");
  assert.equal((await store.finish(FAKE_LEASE, { outcome: "backoff", retryAfterMs: -1 })).reason, "invalid_completion");
  assert.equal(dbCalls, 0);
});

test("flag switched off during DB reservation prevents the not-yet-started callback", async () => {
  let enabled = true, io = 0;
  const store = createSourceRefreshStore({ enabled: () => enabled, database: () => ({
    execute: async () => {
      enabled = false;
      return [{ value: { kind: "reserved", attempt: 1, reservedAt: at, leaseUntil: at } }];
    },
  }) });
  const result = await withReservedExternalSourceRequest(store, FAKE_LEASE, async () => { io++; });
  assert.equal(result.reason, "disabled");
  assert.equal(io, 0);
});

const DSN = process.env.JOB_SEARCH_STAGE1_PG_DSN;
const CLUSTER = process.env.JOB_SEARCH_STAGE1_CLUSTER;

test("disposable PostgreSQL 17.12 Stage 1", { skip: !DSN && !CLUSTER ? "fresh loopback fixture not provided" : false }, async (t) => {
  const uri = new URL(DSN);
  const freshShape = uri.protocol === "postgresql:" && uri.hostname === "127.0.0.1" &&
    uri.username === "stage1_admin" && /^[a-f0-9]{48}$/u.test(uri.password) && /^\d{2,5}$/u.test(uri.port) &&
    /^stage1_[a-f0-9]{16}$/u.test(CLUSTER ?? "") && uri.pathname === "/" + CLUSTER && !uri.search && !uri.hash;
  assert.ok(freshShape, "Refuse anything but the synthetic disposable loopback DSN");

  const connections = [];
  const connect = (target) => {
    const connection = postgres(target, {
      max: 1, ssl: false, prepare: false, connect_timeout: 2, idle_timeout: 20,
      connection: { statement_timeout: 5000 },
    });
    connections.push(connection);
    return connection;
  };
  t.after(async () => { await Promise.allSettled(connections.map((connection) => connection.end({ timeout: 2 }))); });

  const admin = connect(uri.href);
  const [proof] = await admin`SELECT inet_server_addr()::text AS host, current_database() AS database,
    current_user::text AS db_user, current_setting('cluster_name') AS cluster,
    current_setting('server_version_num')::integer AS version,
    to_regnamespace('jobsearch_source_stage1') IS NULL AS untouched`;
  assert.ok(proof.host === "127.0.0.1/32" || proof.host === "127.0.0.1");
  assert.deepEqual([proof.database, proof.db_user, proof.cluster, proof.version, proof.untouched],
    [CLUSTER, "stage1_admin", CLUSTER, 170012, true], "Refuse migration without exact disposable marker");

  const staged = readFileSync(new URL("../drizzle/staged/0025_external_source_refresh_primitives.sql", import.meta.url), "utf8");
  // All actual migrations in this test run only after the fresh server handshake.
  await admin.begin(async (tx) => {
    await tx`CREATE TABLE public.stage1_synthetic_sentinel (message text NOT NULL)`;
    await tx`INSERT INTO public.stage1_synthetic_sentinel VALUES ('synthetic untouched')`;
    await tx.unsafe(staged);
  });
  const createRole = async (role) => {
    assert.ok(["stage1_worker", "stage1_denied"].includes(role));
    const password = randomBytes(24).toString("hex");
    await admin.unsafe(`CREATE ROLE ${role} LOGIN PASSWORD '${password}'`);
    const endpoint = new URL(uri);
    endpoint.username = role;
    endpoint.password = password;
    return endpoint.href;
  };
  const workerUrl = await createRole("stage1_worker");
  const deniedUrl = await createRole("stage1_denied");
  await admin`GRANT USAGE ON SCHEMA jobsearch_source_stage1 TO stage1_worker`;
  await admin`GRANT SELECT, UPDATE ON jobsearch_source_stage1.refresh_gate TO stage1_worker`;
  await admin`GRANT SELECT, INSERT, UPDATE ON jobsearch_source_stage1.scope_snapshot TO stage1_worker`;
  await admin`GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA jobsearch_source_stage1 TO stage1_worker`;

  const aSession = connect(workerUrl);
  const bSession = connect(workerUrl);
  const a = createSourceRefreshStore({ database: () => drizzle(aSession), enabled: () => true });
  const b = createSourceRefreshStore({ database: () => drizzle(bSession), enabled: () => true });
  const reset = async () => {
    // Only resets this test's two gate rows and six scoped snapshot slots.
    await admin.begin(async (tx) => {
      await tx`TRUNCATE jobsearch_source_stage1.scope_snapshot`;
      await tx`UPDATE jobsearch_source_stage1.refresh_gate SET fence=0, lease_until=NULL, lease_filter=NULL,
        next_pass_at='-infinity', next_request_at='-infinity', cooldown_until='-infinity', attempts=0`;
    });
  };
  const advancePassFixture = async (provider = "jobicy") => {
    // A synthetic timestamp substitution rather than sleeping an hour.
    await admin`UPDATE jobsearch_source_stage1.refresh_gate
      SET next_pass_at=clock_timestamp() - interval '1 second', next_request_at=clock_timestamp() - interval '1 second'
      WHERE provider=${provider}`;
  };
  const firstSnapshot = async (jobs = [row("1")]) => {
    const lease = mustGrant(await a.claim(UA_QA));
    assert.equal((await a.reserve(lease)).kind, "reserved");
    assert.equal((await a.finish(lease, { outcome: "complete", jobs })).published, true);
    return lease;
  };

  await t.test("stage migration is separate, counts bounded, unrelated public fixture untouched, two real sockets", async () => {
    const [one] = await aSession`SELECT pg_backend_pid() AS pid, current_user::text AS db_user`;
    const [two] = await bSession`SELECT pg_backend_pid() AS pid, current_user::text AS db_user`;
    assert.notEqual(one.pid, two.pid);
    assert.equal(one.db_user, "stage1_worker");
    assert.equal(two.db_user, "stage1_worker");
    const [gates] = await admin`SELECT count(*)::integer AS count FROM jobsearch_source_stage1.refresh_gate`;
    assert.equal(gates.count, 2);
    const [sentinel] = await admin`SELECT message FROM public.stage1_synthetic_sentinel`;
    assert.equal(sentinel.message, "synthetic untouched");
    const [bad] = await aSession`SELECT jobsearch_source_stage1.claim('jobicy','GB','qa',1) AS value`;
    assert.equal(bad.value.reason, "invalid_scope");
  });

  await t.test("two ordinary sessions racing same scope win one provider-wide pass, reserve the next hour immediately", async () => {
    await reset();
    const results = await Promise.all([a.claim(UA_QA), b.claim(UA_QA)]);
    const grants = results.filter((result) => result.kind === "granted");
    assert.equal(grants.length, 1, JSON.stringify(results));
    assert.ok(["busy", "hourly_limit"].includes(results.find((result) => result.kind === "blocked").reason));
    const { lease } = grants[0];
    assert.equal(delayInMs(lease.nextPassAt, lease.startedAt), 3600000);
    assert.equal(delayInMs(lease.leaseUntil, lease.startedAt), 30000);
    assert.equal((await a.finish(lease, { outcome: "aborted" })).kind, "recorded");
    assert.equal((await b.claim(UA_QA)).reason, "hourly_limit");
  });

  await t.test("different Jobicy scopes still race one gate; Himalayas has independent permit", async () => {
    await reset();
    const raced = await Promise.all([a.claim(UA_QA), b.claim(UA_MANUAL)]);
    assert.equal(raced.filter((entry) => entry.kind === "granted").length, 1);
    const independent = mustGrant(await b.claim(HIMALAYAS));
    assert.equal(independent.scope.provider, "himalayas");
    const jobicy = raced.find((entry) => entry.kind === "granted").lease;
    const otherScope = jobicy.scope.filter === "qa" ? UA_MANUAL : UA_QA;
    assert.equal((await b.reserve({ ...jobicy, scope: otherScope })).reason, "stale_lease");
    assert.equal((await b.read(otherScope)).freshness, "unavailable");
  });

  await t.test("DB request reservations are globally spaced, cap five, refuse shots near fence expiry", async () => {
    await reset();
    const lease = mustGrant(await a.claim(UA_QA));
    const raced = await Promise.all([a.reserve(lease), b.reserve(lease)]);
    assert.equal(raced.filter((result) => result.kind === "reserved").length, 1);
    assert.ok(["busy", "request_spacing"].includes(raced.find((result) => result.kind === "blocked").reason));
    let io = 0;
    assert.equal((await withReservedExternalSourceRequest(a, lease, async () => { io++; })).reason, "request_spacing");
    for (let expected = 2; expected <= 5; expected++) {
      await admin`UPDATE jobsearch_source_stage1.refresh_gate SET next_request_at=clock_timestamp()-interval '1 second' WHERE provider='jobicy'`;
      const result = await withReservedExternalSourceRequest(b, lease, async () => { io++; return "synthetic only"; });
      assert.deepEqual(plain(result), { kind: "ran", attempt: expected, value: "synthetic only" });
    }
    assert.equal((await withReservedExternalSourceRequest(a, lease, async () => { io++; })).reason, "attempt_limit");
    assert.equal(io, 4);
    await admin`UPDATE jobsearch_source_stage1.refresh_gate SET lease_until=clock_timestamp()+interval '3 seconds' WHERE provider='jobicy'`;
    assert.equal((await b.reserve(lease)).reason, "stale_lease");
  });

  await t.test("validated complete snapshot remains last-good after partial/outage and unknown is unchanged", async () => {
    await reset();
    const first = await firstSnapshot();
    const fresh = await b.read(UA_QA);
    assert.equal(fresh.freshness, "fresh");
    assert.equal(fresh.fence, first.fence);
    assert.equal(fresh.jobs[0].availability, "unknown");
    assert.equal((await b.read(UA_MANUAL)).jobs, null);
    for (const outcome of ["partial", "outage"]) {
      await advancePassFixture();
      const refresh = mustGrant(await b.claim(UA_QA));
      const finished = await b.finish(refresh, { outcome });
      assert.equal(finished.published, false);
      const preserved = await a.read(UA_QA);
      assert.equal(preserved.freshness, "stale");
      assert.equal(preserved.fence, first.fence);
      assert.equal(preserved.fetchedAt, fresh.fetchedAt);
      assert.equal(preserved.latestAttempt.fence, refresh.fence);
      assert.equal(preserved.latestAttempt.outcome, outcome);
      assert.deepEqual(plain(preserved.jobs), [row("1")]);
    }
    await advancePassFixture();
    const empty = await firstSnapshot([]);
    const current = await a.read(UA_QA);
    assert.equal(current.freshness, "fresh");
    assert.equal(current.fence, empty.fence);
    assert.deepEqual(plain(current.jobs), []); // absent card did not produce any closed record
  });

  await t.test("validated DB storage rejects duplicate IDs, shapes, provider mismatch and no-attempt completion", async () => {
    await reset();
    const lease = mustGrant(await a.claim(UA_QA));
    assert.equal((await a.finish(lease, { outcome: "complete", jobs: [] })).reason, "no_attempt");
    assert.equal((await b.reserve(lease)).kind, "reserved");
    for (const jobs of [ [row(1), row(1)], [row(7, { availability: "closed" })], [row(7, { source: "himalayas" })],
      [row(7, { externalId: "" })], [null] ]) {
      assert.equal((await a.finish(lease, { outcome: "complete", jobs })).reason, "invalid_snapshot");
    }
    const [dbShape] = await bSession`SELECT jobsearch_source_stage1.finish('jobicy','UA','qa',1,
      ${lease.fence}::bigint,'complete','{}'::jsonb,NULL::bigint) AS value`;
    assert.equal(dbShape.value.reason, "invalid_snapshot");
    const [dbSize] = await bSession`SELECT jobsearch_source_stage1.finish('jobicy','UA','qa',1,
      ${lease.fence}::bigint,'complete',${JSON.stringify([row(7, { text: "x".repeat(270000) })])}::jsonb,NULL::bigint) AS value`;
    assert.equal(dbSize.value.reason, "invalid_snapshot");
    assert.equal((await b.read(UA_QA)).freshness, "unavailable");
    assert.equal((await b.finish(lease, { outcome: "complete", jobs: [row(1)] })).published, true);
  });

  await t.test("provider-wide Retry-After persists after releasing lease; old fence cannot shorten it", async () => {
    await reset();
    const original = await firstSnapshot();
    await advancePassFixture();
    const active = mustGrant(await a.claim(UA_QA));
    assert.equal((await a.reserve(active)).kind, "reserved");
    const limited = await b.finish(active, { outcome: "backoff", retryAfterMs: 7200000 });
    assert.equal(limited.cooldownActive, true);
    assert.equal(delayInMs(limited.retryAt, limited.recordedAt), 7200000);
    await advancePassFixture(); // hourly gate alone is not sufficient
    assert.equal((await b.claim(UA_MANUAL)).reason, "cooldown");
    assert.equal((await a.finish(original, { outcome: "backoff", retryAfterMs: 1000 })).reason, "stale_lease");
    const read = await a.read(UA_QA);
    assert.equal(read.retryAt, limited.retryAt);
    assert.equal(read.freshness, "stale");
    assert.equal(read.fence, original.fence);
    assert.deepEqual(plain(read.jobs), [row(1)]);
    assert.equal((await b.claim(HIMALAYAS)).kind, "granted");
  });

  await t.test("unreasonably long valid duration pauses instead of retrying early", async () => {
    await reset();
    const owned = mustGrant(await a.claim(UA_QA));
    assert.equal((await b.reserve(owned)).kind, "reserved");
    const done = await b.finish(owned, { outcome: "backoff", retryAfterMs: 32 * 86400000 });
    assert.equal(done.retryAt, null);
    assert.equal(done.cooldownActive, true);
    await advancePassFixture();
    assert.deepEqual(plain(await b.claim(UA_MANUAL)), { kind: "blocked", reason: "cooldown", retryAt: null });
  });

  await t.test("expired holder cannot publish and cannot open another pass before hour; new fence wins after window", async () => {
    await reset();
    const original = await firstSnapshot();
    await advancePassFixture();
    const old = mustGrant(await a.claim(UA_QA));
    assert.equal((await a.reserve(old)).kind, "reserved");
    await admin`UPDATE jobsearch_source_stage1.refresh_gate SET lease_until=clock_timestamp()-interval '1 second' WHERE provider='jobicy'`;
    assert.equal((await b.claim(UA_QA)).reason, "hourly_limit");
    assert.equal((await b.read(UA_QA)).latestAttempt.outcome, "interrupted");
    assert.equal((await a.finish(old, { outcome: "complete", jobs: [row("99")] })).reason, "stale_lease");
    await advancePassFixture();
    const newer = mustGrant(await b.claim(UA_QA));
    assert.ok(BigInt(newer.fence) > BigInt(old.fence));
    let io = 0;
    assert.equal((await withReservedExternalSourceRequest(a, old, async () => { io++; })).reason, "stale_lease");
    assert.equal(io, 0);
    assert.equal((await a.finish(old, { outcome: "backoff", retryAfterMs: 60000 })).reason, "stale_lease");
    assert.equal((await b.read(UA_QA)).fence, original.fence);
    assert.equal((await b.reserve(newer)).kind, "reserved");
    await b.finish(newer, { outcome: "complete", jobs: [row("2")] });
    assert.deepEqual(plain((await a.read(UA_QA)).jobs), [row("2")]);
  });

  await t.test("DB-clock freshness expiry and rollback flag do not mutate existing data", async () => {
    await reset();
    const initial = await firstSnapshot();
    let enabled = false, opened = 0;
    const off = createSourceRefreshStore({ enabled: () => enabled, database: () => { opened++; return drizzle(aSession); } });
    assert.equal((await off.read(UA_QA)).reason, "disabled");
    assert.equal((await off.claim(UA_MANUAL)).reason, "disabled");
    assert.equal(opened, 0);
    enabled = true;
    assert.equal((await off.read(UA_QA)).fence, initial.fence);
    await admin`UPDATE jobsearch_source_stage1.scope_snapshot SET fetched_at=clock_timestamp()-interval '23 hours' WHERE provider='jobicy'`;
    assert.equal((await a.read(UA_QA)).freshness, "stale");
    await admin`UPDATE jobsearch_source_stage1.scope_snapshot SET fetched_at=clock_timestamp()-interval '24 hours' WHERE provider='jobicy'`;
    const expired = await b.read(UA_QA);
    assert.equal(expired.freshness, "unavailable");
    assert.equal(expired.jobs, null);
    assert.equal(expired.fence, null);
  });

  await t.test("another synthetic login without schema grants cannot reserve or run any I/O", async () => {
    await reset();
    const deniedSession = connect(deniedUrl);
    const [probe] = await deniedSession`SELECT current_user::text AS db_user`;
    assert.equal(probe.db_user, "stage1_denied");
    const denied = createSourceRefreshStore({ database: () => drizzle(deniedSession), enabled: () => true });
    const live = mustGrant(await a.claim(UA_QA));
    let io = 0;
    assert.equal((await denied.claim(HIMALAYAS)).reason, "unavailable");
    assert.equal((await withReservedExternalSourceRequest(denied, live, async () => { io++; })).reason, "unavailable");
    assert.equal(io, 0);
    assert.equal((await a.reserve(live)).attempt, 1);
  });
});
