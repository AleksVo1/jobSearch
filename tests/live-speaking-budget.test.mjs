import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import postgres from "postgres";

const dsn = process.env.JOB_SEARCH_STAGE1_PG_DSN;
const cluster = process.env.JOB_SEARCH_STAGE1_CLUSTER;
const migration = readFileSync(new URL("../drizzle/staged/0030_live_speaking_budget.sql", import.meta.url), "utf8");
const actor = id => createHash("sha256").update("synthetic:" + id).digest("hex");

test("shared voice budget on a new disposable local PostgreSQL cluster only", {
  skip: !dsn && !cluster ? "Run scripts/test-external-source-stage1-local-pg.sh live-speaking" : false,
}, async t => {
  const target = new URL(dsn);
  assert.ok(target.protocol === "postgresql:" && target.hostname === "127.0.0.1" &&
    target.username === "stage1_admin" && /^[a-f0-9]{48}$/.test(target.password) && /^\d{2,5}$/.test(target.port) &&
    /^stage1_[a-f0-9]{16}$/.test(cluster ?? "") && target.pathname === "/" + cluster && !target.hash && !target.search);
  const sql = postgres(target.href, { max: 8, prepare: false, ssl: false, connect_timeout: 3 });
  t.after(() => sql.end({ timeout: 2 }));
  const [proof] = await sql`SELECT host(inet_server_addr()) AS host, current_user::text AS role, current_database() AS db,
    current_setting('cluster_name') AS cluster, current_setting('server_version_num')::int AS version,
    to_regnamespace('jobsearch_voice_private') IS NULL AS untouched`;
  assert.deepEqual(proof, { host: "127.0.0.1", role: "stage1_admin", db: cluster, cluster, version: 170012, untouched: true });
  const setup = await sql.reserve();
  try { await setup.unsafe(migration); } finally { setup.release(); }
  const reserve = async id => (await sql`SELECT jobsearch_voice_private.reserve(${id}) AS result`)[0].result;
  const count = async () => (await sql`SELECT attempts, actors FROM jobsearch_voice_private.budget`)[0];
  const yesterday = () => sql`UPDATE jobsearch_voice_private.budget SET utc_day = (clock_timestamp() AT TIME ZONE 'UTC')::date - 1`;
  const [clock] = await sql`SELECT (clock_timestamp() AT TIME ZONE 'UTC')::time >= time '23:59:00' AS midnight`;
  if (clock.midnight) {
    assert.equal(await reserve(actor(1)), "busy");
    assert.equal((await count()).attempts, 0);
    return;
  }

  await t.test("reserve binds to its private row and declares trusted schemas before pg_temp", async () => {
    const [routine] = await sql`SELECT prosecdef AS security_definer, proconfig AS settings, prosrc AS routine_source
      FROM pg_catalog.pg_proc
      WHERE oid = 'jobsearch_voice_private.reserve(text)'::regprocedure`;
    assert.equal(routine.security_definer, true);
    assert.deepEqual(routine.settings, ["search_path=pg_catalog, jobsearch_voice_private, pg_temp"]);
    assert.match(routine.routine_source, /jobsearch_voice_private\.budget%ROWTYPE/u);
    assert.match(routine.routine_source, /FROM jobsearch_voice_private\.budget WHERE singleton FOR UPDATE/u);
    assert.match(routine.routine_source, /UPDATE jobsearch_voice_private\.budget SET/u);
  });
  await t.test("invalid or missing actor does not consume attempts", async () => {
    assert.equal(await reserve("wrong"), "disabled");
    assert.equal(await reserve(null), "disabled");
    assert.deepEqual(await count(), { attempts: 0, actors: {} });
  });
  await t.test("dedicated role starts NOLOGIN; reserved operation works but direct table access is denied", async () => {
    const [role] = await sql`SELECT NOT rolcanlogin AS no_login, NOT rolinherit AS no_inherit,
      NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AS ordinary
      FROM pg_roles WHERE rolname='jobsearch_voice_budget_writer'`;
    assert.deepEqual(role, { no_login: true, no_inherit: true, ordinary: true });
    await sql.begin(async tx => {
      await tx`SET LOCAL ROLE jobsearch_voice_budget_writer`;
      const [result] = await tx`SELECT jobsearch_voice_private.reserve(${actor("writer")}) AS result`;
      assert.equal(result.result, "granted");
    });
    assert.equal((await count()).attempts, 1);
    for (const query of ["SELECT attempts FROM jobsearch_voice_private.budget",
                         "UPDATE jobsearch_voice_private.budget SET attempts = 0"]) {
      await assert.rejects(sql.begin(async tx => {
        await tx`SET LOCAL ROLE jobsearch_voice_budget_writer`;
        return tx.unsafe(query);
      }), { code: "42501" });
    }
    await sql`CREATE ROLE fixture_unrelated NOLOGIN`;
    await assert.rejects(sql.begin(async tx => {
      await tx`SET LOCAL ROLE fixture_unrelated`;
      return tx`SELECT jobsearch_voice_private.reserve(${actor("unrelated")})`;
    }), { code: "42501" });
    await yesterday();
  });
  await t.test("32 concurrent attempts from one participant consume at most eight", async () => {
    const claims = await Promise.all(Array.from({ length: 32 }, () => reserve(actor(1))));
    assert.equal(claims.filter(value => value === "granted").length, 8);
    assert.equal(claims.filter(value => value === "quota").length, 24);
    assert.deepEqual(await count(), { attempts: 8, actors: { [actor(1)]: 8 } });
  });
  await t.test("reaching one account's cap leaves a separate allowance for a second account", async () => {
    await yesterday();
    for (let attempt = 0; attempt < 8; attempt++) {
      assert.equal(await reserve(actor(1)), "granted");
    }
    assert.equal(await reserve(actor(1)), "quota");
    assert.equal(await reserve(actor(2)), "granted");
    assert.deepEqual(await count(), { attempts: 9, actors: { [actor(1)]: 8, [actor(2)]: 1 } });
  });
  await t.test("100 participants share 64 daily reservations across workers, unaffected by DB session timezone", async () => {
    await yesterday();
    const claims = await Promise.all(Array.from({ length: 100 }, (_, i) => reserve(actor(i + 10))));
    assert.equal(claims.filter(value => value === "granted").length, 64);
    assert.equal(claims.filter(value => value === "quota").length, 36);
    const row = await count();
    assert.equal(row.attempts, 64);
    assert.equal(row.actors[actor(1)], undefined);
    assert.equal(Object.keys(row.actors).length, 64);
    await sql.begin(async tx => {
      await tx`SET LOCAL timezone = 'Pacific/Kiritimati'`;
      const [record] = await tx`SELECT jobsearch_voice_private.reserve(${actor(150)}) AS result`;
      assert.equal(record.result, "quota");
    });
  });
  await t.test("next UTC day resets counters, clock regression and missing row do not grant", async () => {
    await yesterday();
    assert.equal(await reserve(actor(1)), "granted");
    assert.deepEqual(await count(), { attempts: 1, actors: { [actor(1)]: 1 } });
    await sql`UPDATE jobsearch_voice_private.budget SET utc_day = utc_day + 1`;
    assert.equal(await reserve(actor(1)), "busy");
    await sql`DELETE FROM jobsearch_voice_private.budget`;
    assert.equal(await reserve(actor(1)), "disabled");
  });
});
