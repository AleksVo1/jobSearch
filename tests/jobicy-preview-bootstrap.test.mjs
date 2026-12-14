import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import postgres from "postgres";
import { buildJobicyPreviewBootstrap } from "../scripts/build-jobicy-preview-bootstrap.mjs";

const SETUP = buildJobicyPreviewBootstrap();
const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const MISSING = "33333333-3333-4333-8333-333333333333";
const R = "jobsearch_jobicy_reader";
const W = "jobsearch_jobicy_writer";
const applyOwner = owner => SETUP.replace("<SUPABASE_OWNER_UUID>", owner);
const dsn = process.env.JOB_SEARCH_STAGE1_PG_DSN;
const cluster = process.env.JOB_SEARCH_STAGE1_CLUSTER;

test("generated SQL is a deterministic, passwordless bootstrap and wraps the four source stages atomically", () => {
  assert.equal(SETUP, buildJobicyPreviewBootstrap());
  assert.equal(SETUP.match(/<SUPABASE_OWNER_UUID>/gu)?.length,1);
  assert.equal(SETUP.match(/^BEGIN;$/gmu)?.length,1);
  assert.equal(SETUP.match(/^COMMIT;$/gmu)?.length,1);
  assert.equal(SETUP.match(/^-- Included from drizzle\/staged\/002[5-8]_/gmu)?.length,4);
  assert.doesNotMatch(SETUP,/PASSWORD\s+'|postgres(?:ql)?:\/\//iu);
});

test("one-time bootstrap uses no elevated service logins or incidental data access on disposable PG17.12", {
  skip: !dsn && !cluster ? "Run scripts/test-external-source-stage1-local-pg.sh jobicy-bootstrap" : false,
}, async t => {
  const root = new URL(dsn);
  assert.ok(root.protocol === "postgresql:" && root.hostname === "127.0.0.1" &&
    root.username === "stage1_admin" && /^[a-f0-9]{48}$/u.test(root.password) && /^\d{2,5}$/u.test(root.port) &&
    /^stage1_[a-f0-9]{16}$/u.test(cluster??"") && root.pathname === "/"+cluster && !root.hash && !root.search);
  const logins = [];
  const connect = (url, notices=[]) => {
    const sql = postgres(url.href,{max:1,prepare:false,ssl:false,connect_timeout:1,onnotice:e=>notices.push(e.message)});
    logins.push(sql);
    return sql;
  };
  t.after(async()=>{await Promise.allSettled(logins.map(c=>c.end({timeout:1})));});
  const admin = connect(root);
  const [proof] = await admin`SELECT host(inet_server_addr()) AS host,current_user::text AS role,current_database() AS db,
    current_setting('cluster_name') AS cluster,current_setting('server_version_num')::int AS version,
    to_regnamespace('jobsearch_source_stage1') IS NULL AS untouched`;
  assert.deepEqual(proof,{host:"127.0.0.1",role:"stage1_admin",db:cluster,cluster,version:170012,untouched:true});
  // Separate CREATEROLE-only administrator. No actual Supabase or external authentication.
  const editorPw = randomBytes(24).toString("hex");
  await admin.unsafe("CREATE ROLE fixture_sql_editor LOGIN CREATEROLE NOSUPERUSER NOINHERIT PASSWORD '"+editorPw+"'");
  await admin.unsafe("GRANT CREATE ON DATABASE "+cluster+" TO fixture_sql_editor");
  await admin.unsafe("CREATE SCHEMA auth; CREATE SCHEMA storage; CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE TABLE public.fixture_native (body text)");
  await admin`INSERT INTO auth.users VALUES (${OWNER}::uuid), (${OTHER}::uuid)`;
  await admin.unsafe("GRANT USAGE ON SCHEMA auth TO fixture_sql_editor; GRANT SELECT ON auth.users TO fixture_sql_editor");
  const editorTarget = new URL(root);
  editorTarget.username = "fixture_sql_editor"; editorTarget.password = editorPw;
  const notices=[];
  const editor = connect(editorTarget,notices);
  const exists = async () => {
    const [value] = await admin`SELECT to_regnamespace('jobsearch_source_stage1') IS NOT NULL AS ready,
      (SELECT count(*)::int FROM pg_roles WHERE rolname LIKE 'jobsearch_jobicy_%') AS roles`;
    return value;
  };
  async function rejectClean(client, statement, message) {
    await assert.rejects(()=>client.unsafe(statement), error=>message.test(error.message));
    // A simple-protocol error stops the script before its final COMMIT.
    await client.unsafe("ROLLBACK");
  }

  await t.test("placeholder or unknown user do not mutate the database", async()=>{
    await rejectClean(editor,SETUP,/replace the owner uuid/i);
    await rejectClean(editor,applyOwner(MISSING),/owner uuid not found/i);
    assert.deepEqual(await exists(),{ready:false,roles:0});
  });
  await t.test("existing standalone roles or unexpected public grants stop atomically", async()=>{
    await admin.unsafe("CREATE ROLE jobsearch_jobicy_reader NOLOGIN");
    await rejectClean(editor,applyOwner(OWNER),/unmanaged jobicy schema or role/i);
    assert.deepEqual(await exists(),{ready:false,roles:1});
    await admin.unsafe("DROP ROLE jobsearch_jobicy_reader");
    await admin.unsafe("GRANT SELECT ON TABLE public.fixture_native TO PUBLIC");
    await rejectClean(editor,applyOwner(OWNER),/default grants give.*access/i);
    assert.deepEqual(await exists(),{ready:false,roles:0});
    await admin.unsafe("REVOKE SELECT ON TABLE public.fixture_native FROM PUBLIC");
  });
  await t.test("one SQL Editor run installs schema, grants and owner bindings but app roles remain passwordless NOLOGIN", async()=>{
    await editor.unsafe(applyOwner(OWNER));
    assert.deepEqual(await exists(),{ready:true,roles:4});
    assert.ok(notices.some(n=>n.includes("Both app roles remain NOLOGIN")));
    const roles=await admin`SELECT rolname AS role, NOT rolcanlogin AS nologin,rolpassword IS NULL AS passwordless,
      NOT (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication OR rolinherit) AS ordinary
      FROM pg_authid WHERE rolname IN (${R},${W}) ORDER BY rolname`;
    assert.equal(roles.length,2);assert.ok(roles.every(row=>row.nologin&&row.passwordless&&row.ordinary));
    const membership=await admin`SELECT oid FROM pg_roles r WHERE r.rolname IN (${R},${W})
      AND EXISTS (SELECT FROM pg_auth_members m WHERE m.member=r.oid)`;
    assert.equal(membership.length,0);
  });
  await t.test("rerun never activates the passwordless roles or binds a second owner", async()=>{
    await editor.unsafe(applyOwner(OWNER));
    assert.ok(notices.some(n=>n.includes("Existing Jobicy setup verified")));
    const [row] = await admin`SELECT bool_and(NOT rolcanlogin AND rolpassword IS NULL) AS cold
      FROM pg_authid WHERE rolname IN (${R},${W})`;
    assert.equal(row.cold,true);
    await rejectClean(editor,applyOwner(OTHER),/different owner\/version/i);
    assert.deepEqual(await exists(),{ready:true,roles:4});
  });
  await t.test("after explicit credential setup the dedicated accounts can reach only intended RPCs", async()=>{
    const go = async role => {
      const password = randomBytes(24).toString("hex");
      // Synthetic disposable credentials only; real users use the terminal password prompt.
      await editor.unsafe("ALTER ROLE "+role+" PASSWORD '"+password+"' LOGIN");
      const u=new URL(root);u.username=role;u.password=password;
      return connect(u);
    };
    const reader=await go(R);
    const writer=await go(W);
    const [rs]=await reader`SELECT jobsearch_source_stage1.read_owned_jobicy_scope(${OWNER}::uuid) AS snapshot`;
    assert.equal(rs.snapshot.kind,"snapshot");
    const [ws]=await writer`SELECT jobsearch_source_stage1.write_owned_jobicy(${OWNER}::uuid,'claim',NULL,NULL,NULL,NULL) AS claim`;
    assert.equal(ws.claim.kind,"granted");
    const forbidden=e=>e.code==="42501";
    await assert.rejects(()=>reader`SELECT * FROM auth.users`,forbidden);
    await assert.rejects(()=>writer`SELECT * FROM public.fixture_native`,forbidden);
    await assert.rejects(()=>reader`SELECT jobsearch_source_stage1.write_owned_jobicy(${OWNER}::uuid,'claim',NULL,NULL,NULL,NULL)`,forbidden);
    await assert.rejects(()=>writer`SELECT jobsearch_source_stage1.read_owned_jobicy_scope(${OWNER}::uuid)`,forbidden);
    await editor.unsafe("UPDATE jobsearch_source_stage1.jobicy_reader_binding SET enabled=false");
    await editor.unsafe(applyOwner(OWNER));
    const [binding] = await editor`SELECT enabled FROM jobsearch_source_stage1.jobicy_reader_binding`;
    assert.equal(binding.enabled,false);
    assert.equal((await reader`SELECT CURRENT_USER AS role`)[0].role,R);
    const [stillEnabled]=await admin`SELECT bool_and(rolcanlogin AND rolpassword IS NOT NULL) AS ready
      FROM pg_authid WHERE rolname IN (${R},${W})`;
    assert.equal(stillEnabled.ready,true);
  });
});
