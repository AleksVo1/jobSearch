import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import postgres from "postgres";

const staged = (file) => readFileSync(new URL("../drizzle/staged/" + file, import.meta.url), "utf8");
const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const unavailable = { kind: "unavailable" };
const testUrl = "https://jobicy.com/jobs/mediation-fixture?utm_source=fixture";
const blocks = [{ kind: "paragraph", text: "Safe synthetic details." }];
const row = (externalId) => ({
  externalId, source: "jobicy", title: "Fixture role", company: "Fixture team", availability: "unknown",
  sourceUrl: testUrl, applicationUrl: testUrl, expiresAt: new Date(Date.now() + 7200000).toISOString(),
});
test("read mediation is unregistered and never creates or grants an application login", () => {
  const journal = readFileSync(new URL("../drizzle/meta/_journal.json", import.meta.url), "utf8");
  assert.doesNotMatch(journal, /002[567]_(?:external_source|jobicy)/u);
  const text = staged("0027_jobicy_read_mediation.sql");
  assert.match(text, /CREATE ROLE jobsearch_jobicy_read_definer NOLOGIN NOINHERIT/u);
  assert.match(text, /WHERE r\.rolname = SESSION_USER/u);
  assert.match(text, /SET search_path = pg_catalog, pg_temp/u);
  assert.doesNotMatch(text, /CREATE ROLE [a-z_]+ LOGIN|GRANT .* TO PUBLIC|EXECUTE FORMAT/u);
  assert.equal((text.match(/SECURITY DEFINER/gu) ?? []).length, 2);
});

const dsn = process.env.JOB_SEARCH_STAGE1_PG_DSN;
const cluster = process.env.JOB_SEARCH_STAGE1_CLUSTER;

test("ordinary login uses only the staged fixed Jobicy read procedures on disposable PostgreSQL 17.12", {
  skip: !dsn && !cluster ? "local fixture not configured" : false,
}, async t => {
  const uri = new URL(dsn);
  assert.ok(uri.protocol === "postgresql:" && uri.hostname === "127.0.0.1" && uri.username === "stage1_admin" &&
      /^[a-f0-9]{48}$/u.test(uri.password) && /^\d{2,5}$/u.test(uri.port) &&
      /^stage1_[a-f0-9]{16}$/u.test(cluster ?? "") && uri.pathname === "/" + cluster && !uri.search && !uri.hash);
  const clients = [];
  const connect = (url, zone = "UTC") => {
    const client = postgres(url, { max: 1, prepare: false, ssl: false, connect_timeout: 2, onnotice: () => {},
      connection: { statement_timeout: 5000, lock_timeout: 1000, timezone: zone } });
    clients.push(client);
    return client;
  };
  t.after(async () => { await Promise.allSettled(clients.map(x => x.end({ timeout: 2 }))); });
  const admin = connect(uri.href);
  const [env] = await admin`select inet_server_addr()::text as host, current_user::text as role, current_database() as db,
    current_setting('cluster_name') as cluster, current_setting('server_version_num')::int as version,
    to_regnamespace('jobsearch_source_stage1') is null as fresh`;
  assert.deepEqual(env, { host: "127.0.0.1/32", role: "stage1_admin", db: cluster, cluster, version: 170012, fresh: true });

  for (const name of ["0025_external_source_refresh_primitives.sql", "0026_jobicy_detail_receipts.sql", "0027_jobicy_read_mediation.sql"]) {
    await admin.unsafe(staged(name));
  }
  const login = async (role, tz = "UTC") => {
    const pass = randomBytes(24).toString("hex");
    assert.ok(["medi_fixture_reader", "medi_fixture_unbound", "medi_fixture_public"].includes(role));
    await admin.unsafe("CREATE ROLE " + role + " LOGIN PASSWORD '" + pass + "'");
    const url = new URL(uri.href); url.username = role; url.password = pass;
    return connect(url.href, tz);
  };
  const reader = await login("medi_fixture_reader", "Pacific/Honolulu");
  const stranger = await login("medi_fixture_unbound");
  const noGrant = await login("medi_fixture_public");
  await reader.unsafe("SET DateStyle TO 'SQL, DMY'");
  await admin.unsafe(`
    GRANT USAGE ON SCHEMA jobsearch_source_stage1 TO medi_fixture_reader,medi_fixture_unbound,medi_fixture_public;
    GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.read_scope(text,text,text,integer) TO medi_fixture_reader;
  `);

  const meta = async (db, owner) =>
    (await db`select jobsearch_source_stage1.read_owned_jobicy_scope(${owner}::uuid) as v`)[0].v;
  const body = async (db, owner, snapshot, overrides = {}) =>
    (await db`select jobsearch_source_stage1.read_owned_jobicy_detail(${owner}::uuid,
      ${overrides.fence ?? snapshot.fence}::bigint,${overrides.id ?? snapshot.jobs[0].externalId},
      ${overrides.sourceUrl ?? testUrl},${overrides.applicationUrl ?? testUrl},${overrides.stamp ?? snapshot.fetchedAt}) as v`)[0].v;
  const bind = (owner, enabled) => admin`
    insert into jobsearch_source_stage1.jobicy_reader_binding(login_oid, configured_owner, enabled, minimum_fence)
    select oid,${owner}::uuid,${enabled},1 from pg_catalog.pg_roles where rolname='medi_fixture_reader'
    on conflict(login_oid) do update set configured_owner=excluded.configured_owner,enabled=excluded.enabled,minimum_fence=1
    returning minimum_fence::text`;
  const lease = async () => {
    await admin`update jobsearch_source_stage1.refresh_gate set next_pass_at='-infinity'::timestamptz,
      next_request_at='-infinity'::timestamptz where provider='jobicy' and lease_until is null`;
    const [c] = await admin`select jobsearch_source_stage1.claim('jobicy','UA','qa',1) as v`;
    assert.equal(c.v.kind, "granted", JSON.stringify(c.v));
    const fence = c.v.fence;
    const [r] = await admin`select jobsearch_source_stage1.reserve_request('jobicy','UA','qa',1,${fence}::bigint) as v`;
    assert.equal(r.v.kind, "reserved");
    return fence;
  };
  const publish = async (owner, fence, id, withBody = true) => {
    const jobs = JSON.stringify([row(id)]);
    const detail = JSON.stringify(withBody ? [{ externalId: id, sourceUrl: testUrl, applicationUrl: testUrl, blocks }] : []);
    const [r] = await admin`select jobsearch_source_stage1.finish_jobicy_with_details(${owner}::uuid,${fence}::bigint,${jobs}::text::jsonb,${detail}::text::jsonb) as v`;
    assert.equal(r.v.kind, "recorded", JSON.stringify(r.v));
    assert.equal(r.v.detailsPublished, withBody ? 1 : 0);
  };
  const deny = e => e.code === "42501";
  let a;
  await t.test("baseline grants-only invoker is unusable; no wrapper received implicit PUBLIC execution", async () => {
    await assert.rejects(() => reader`select jobsearch_source_stage1.read_scope('jobicy','UA','qa',1)`, deny);
    await assert.rejects(() => meta(noGrant, ownerA), deny);
    await admin.unsafe(`
      REVOKE EXECUTE ON FUNCTION jobsearch_source_stage1.read_scope(text,text,text,integer) FROM medi_fixture_reader;
      GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.read_owned_jobicy_scope(uuid),
        jobsearch_source_stage1.read_owned_jobicy_detail(uuid,bigint,text,text,text,text) TO medi_fixture_reader,medi_fixture_unbound;
    `);
    assert.deepEqual(await meta(reader, ownerA), unavailable, "no default authorized role binding");
  });

  await t.test("ordinary authorized login reads via fixed RPCs, private tables and mutations remain unavailable", async () => {
    const assigned = await bind(ownerA, true);
    assert.equal(assigned[0].minimum_fence, "1");
    const blank = await meta(reader, ownerA);
    assert.deepEqual([blank.kind, blank.freshness, blank.jobs, blank.latestAttempt], ["snapshot", "unavailable", null, null]);
    const f = await lease();
    await publish(ownerA, f, "101");
    a = await meta(reader, ownerA);
    assert.equal(a.freshness, "fresh");
    assert.equal(a.fence, f);
    assert.match(a.fetchedAt, /\+00:00$/u);
    const record = await body(reader, ownerA, a);
    assert.equal(record.kind, "detail");
    assert.equal(record.snapshotAt, a.fetchedAt);
    assert.deepEqual(record.description.blocks, blocks);
    const [settings] = await reader`select current_setting('TimeZone') as zone, current_setting('DateStyle') as style, session_user as actual_login`;
    assert.deepEqual(settings, { zone: "Pacific/Honolulu", style: "SQL, DMY", actual_login: "medi_fixture_reader" });

    await assert.rejects(() => reader`select * from jobsearch_source_stage1.scope_snapshot`, deny);
    await assert.rejects(() => reader`select * from jobsearch_source_stage1.jobicy_detail_receipt`, deny);
    await assert.rejects(() => reader`select * from jobsearch_source_stage1.jobicy_reader_binding`, deny);
    await assert.rejects(() => reader`select jobsearch_source_stage1.read_scope('himalayas','UA','qa',1)`, deny);
    await assert.rejects(() => reader`update jobsearch_source_stage1.jobicy_reader_binding set enabled=false`, deny);
    await assert.rejects(() => reader`delete from jobsearch_source_stage1.jobicy_detail_receipt`, deny);
    await assert.rejects(() => reader`select jobsearch_source_stage1.claim('jobicy','UA','qa',1)`, deny);
    const [privileges] = await reader`select has_schema_privilege('jobsearch_source_stage1','CREATE') as schema_create,
      pg_has_role('jobsearch_jobicy_read_definer','MEMBER') as definer_member`;
    assert.deepEqual(privileges, { schema_create: false, definer_member: false });
  });

  await t.test("independent role/owner, exact fence, UTC revision, ID and both original links enforced", async () => {
    assert.deepEqual(await meta(stranger, ownerA), unavailable);
    assert.deepEqual(await meta(reader, ownerB), unavailable);
    assert.deepEqual(await body(stranger, ownerA, a), unavailable);
    assert.deepEqual(await body(reader, ownerB, a), unavailable);
    for (const change of [{ fence: "999" }, { id: "102" }, { sourceUrl: testUrl + "#details" },
      { applicationUrl: testUrl + "#details" }, { stamp: a.fetchedAt.replace(/\+00:00$/u, "Z") }]) {
      assert.deepEqual(await body(reader, ownerA, a, change), unavailable);
    }
    await admin`update jobsearch_source_stage1.refresh_gate set cooldown_until=clock_timestamp()+interval '1 hour' where provider='jobicy'`;
    assert.deepEqual(await body(reader, ownerA, a), unavailable);
    await admin`update jobsearch_source_stage1.refresh_gate set cooldown_until='-infinity'::timestamptz where provider='jobicy'`;
  });

  await t.test("owner correction fences off all old and already reserved receipts, even after a late publish", async () => {
    const prebound = await lease();
    const assigned = await bind(ownerB, true);
    assert.equal(assigned[0].minimum_fence, String(BigInt(prebound) + 1n));
    assert.deepEqual(await meta(reader, ownerA), unavailable);
    const b = await meta(reader, ownerB);
    assert.deepEqual([b.freshness, b.jobs, b.latestAttempt], ["unavailable", null, null]);
    assert.deepEqual(await body(reader, ownerB, a), unavailable);
    await publish(ownerA, prebound, "102"); // already authorized before the rebind, never authorized to the new reader
    assert.equal((await meta(reader, ownerB)).jobs, null);
    const after = await lease();
    await publish(ownerB, after, "103", false);
    const current = await meta(reader, ownerB);
    assert.equal(current.jobs[0].externalId, "103", "no stored body must not hide the legit card");
    assert.equal(current.fence, after);
    assert.deepEqual(await body(reader, ownerB, current), unavailable);
    assert.deepEqual(await meta(reader, ownerA), unavailable);
    await bind(ownerB, false);
    assert.deepEqual(await meta(reader, ownerB), unavailable);
  });

  await t.test("definer is a non-login and non-table-owner with no mutation privilege", async () => {
    const [r] = await admin`select rolcanlogin,rolsuper,rolbypassrls,rolcreaterole,
      has_schema_privilege(oid,'jobsearch_source_stage1','CREATE') as schema_create,
      has_function_privilege(oid,'jobsearch_source_stage1.read_scope(text,text,text,integer)','EXECUTE') as legacy_scope_execute,
      has_table_privilege(oid,'jobsearch_source_stage1.scope_snapshot','SELECT') as blanket_snapshot_select,
      has_table_privilege(oid,'jobsearch_source_stage1.refresh_gate','SELECT') as blanket_gate_select,
      has_table_privilege(oid,'jobsearch_source_stage1.scope_snapshot','INSERT,UPDATE,DELETE') as mutate_snapshot,
      has_table_privilege(oid,'jobsearch_source_stage1.jobicy_detail_receipt','INSERT,UPDATE,DELETE') as mutate_detail
      from pg_catalog.pg_roles where rolname = 'jobsearch_jobicy_read_definer'`;
    assert.ok(Object.values(r).every(v => v === false));
    const procedures = await admin`select p.prosecdef, pg_get_userbyid(p.proowner) as owner, p.proconfig
      from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
      where n.nspname='jobsearch_source_stage1' and p.proname in ('read_owned_jobicy_scope','read_owned_jobicy_detail')`;
    assert.equal(procedures.length, 2);
    for (const p of procedures) {
      assert.equal(p.prosecdef, true);
      assert.equal(p.owner, "jobsearch_jobicy_read_definer");
      assert.ok(p.proconfig.includes("search_path=pg_catalog, pg_temp"));
      assert.ok(p.proconfig.some(value => /timezone=UTC/i.test(value)));
    }
    const [columns] = await admin`select count(*)::integer as count
      from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
      where n.nspname='jobsearch_source_stage1' and c.relowner=(select oid from pg_catalog.pg_roles where rolname='jobsearch_jobicy_read_definer')`;
    assert.equal(columns.count, 0);
  });
});
