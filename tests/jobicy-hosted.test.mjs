import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomBytes, X509Certificate } from "node:crypto";
import { rootCertificates } from "node:tls";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stage = "src/server/connectors/external-source-stage3/";
const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const VIEWER = "33333333-3333-4333-8333-333333333333";
const ORIGIN = "https://job-searches.vercel.app";
const PREVIEW = "https://jobsearch-preview-synthetic.vercel.app";
const READER = "jobsearch_jobicy_reader";
const WRITER = "jobsearch_jobicy_writer";
const SHARED = "jobsearch_jobicy_shared_reader";
const LIST = "/api/sources/pilot?source=jobicy";
const REFRESH = "/api/sources/pilot/jobicy/refresh";
const DETAIL = "/api/sources/pilot/details?source=jobicy&id=101&fence=";
const URL101 = "https://jobicy.com/jobs/101-synthetic-qa?utm_source=fixture";
const NO_IO = () => assert.fail("Unexpected I/O outside a synthetic port");
const auth = (id = OWNER) => ({ authenticated:true, ownerKey:id, user:{ id } });
const env = {
  NODE_ENV:"production", VERCEL:"1", VERCEL_ENV:"production", JOBICY_ORIGIN:ORIGIN,
  JOBICY_MODE:"manual", JOBICY_OWNER_ID:OWNER,
  JOBICY_READER_URL:"postgresql://" + READER + ":fixture@fixture.invalid/jobs",
  JOBICY_WRITER_URL:"postgresql://" + WRITER + ":fixture@fixture.invalid/jobs",
};
const sharedEnv = { ...env, JOBICY_READ_AUDIENCE:"signed-in",
  JOBICY_SHARED_READER_URL:"postgresql://" + SHARED + ":fixture@fixture.invalid/jobs" };
const sharedSyncEnv = { ...sharedEnv, JOBICY_SYNC_AUDIENCE:"signed-in" };
const settingsHeaders = (origin=ORIGIN, overrides={}) => new Headers({
  host:new URL(origin).host, origin, "sec-fetch-site":"same-origin", ...overrides,
});
const scheduleRequest = (origin=ORIGIN, headers={ "x-cron-secret":"synthetic-witness" }, path="/api/cron/automatic-sync") =>
  new Request(origin+path,{ headers });
const preview = { ...env, JOBICY_MODE:"preview-smoke", VERCEL_ENV:"preview", VERCEL_URL:new URL(PREVIEW).host, JOBICY_ORIGIN:PREVIEW };
const noIO = { database:NO_IO, fetchPage:NO_IO };
const access = (settings = env, actor = auth()) => ({ environment: () => settings, identity: async () => actor });
const req = (path, origin=ORIGIN) => new Request(origin + path);
const post = (origin=ORIGIN, options={}) => new Request(origin+REFRESH, {method:"POST",headers:{Origin:origin,"Sec-Fetch-Site":"same-origin"}, ...options});
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  modules.set(file, exports);
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText;
  runInNewContext(compiled, {
    Buffer, Date, Intl, AbortSignal, AbortController, URL, URLSearchParams, Headers, Response, Request,
    Uint8Array, TextDecoder, TextEncoder, performance, setTimeout, clearTimeout, fetch:NO_IO, exports,
    require(name) {
      if (name === "server-only") return {};
      if (name === "node:async_hooks") return { AsyncLocalStorage };
      if (name === "node:crypto") return { createHash, X509Certificate };
      if (name === "drizzle-orm") return { sql };
      if (name === "drizzle-orm/postgres-js") return { drizzle };
      if (name === "postgres") return { default:NO_IO };
      assert.ok(name.startsWith("."));
      return load(resolve(dirname(file),name+(name.endsWith(".mjs") ? "" : ".ts")));
    },
  },{filename:file});
  return exports;
}
const { hostedJobicy } = load(resolve(root,stage+"jobicy-hosted.ts"));
const off = {snapshot:null,allowRefresh:false,allowDetails:false};
const clean = value => JSON.parse(JSON.stringify(value));
test("owner mount fails closed without explicit host, scope and distinct dedicated databases logins", () => {
  assert.ok(hostedJobicy(access(preview), noIO));
  assert.ok(hostedJobicy(access({...preview, VERCEL_URL:"new-code.vercel.app",VERCEL_BRANCH_URL:new URL(PREVIEW).host}), noIO));
  assert.equal(hostedJobicy(access({...preview, VERCEL_URL:"new-code.vercel.app"}), noIO),null);
  assert.ok(hostedJobicy(access({...env, JOBICY_MODE:"read", JOBICY_WRITER_URL:undefined}), noIO));
  for (const bad of [
    {NODE_ENV:"development"},{VERCEL:""},{VERCEL_ENV:"preview"},{JOBICY_MODE:"preview-smoke"},
    {JOBICY_MODE:"true"},{JOBICY_ORIGIN:"https://example.invalid"},{JOBICY_OWNER_ID:"default"},
    {JOBICY_READER_URL:undefined},{JOBICY_WRITER_URL:undefined},{JOBICY_WRITER_URL:env.JOBICY_READER_URL},
    {JOBICY_READER_URL:env.JOBICY_READER_URL+"?sslmode=disable"},
    {JOBICY_WRITER_URL:env.JOBICY_WRITER_URL.replace("/jobs","/other")},
    {JOBICY_READER_URL:env.JOBICY_READER_URL.replace(READER,"postgres")},
  ]) assert.equal(hostedJobicy(access({...env,...bad}),noIO),null);
  for (const host of ["127.0.0.1", "[::1]", "localhost", "fixture.invalid."]) {
    assert.equal(hostedJobicy(access({...preview,
      JOBICY_READER_URL: preview.JOBICY_READER_URL.replace("fixture.invalid",host),
      JOBICY_WRITER_URL: preview.JOBICY_WRITER_URL.replace("fixture.invalid",host),
    }),noIO),null);
  }
  assert.equal(hostedJobicy(access({...preview, JOBICY_MODE:"manual"}),noIO),null);
  const ca = rootCertificates.find(pem => {
    const cert = new X509Certificate(pem);
    return cert.ca && Date.parse(cert.validFrom) < Date.now() && Date.parse(cert.validTo) > Date.now();
  });
  assert.ok(ca);
  assert.ok(hostedJobicy(access({...preview, JOBICY_DB_CA_PEM: ca}), noIO));
  for (const invalid of ["", "not a certificate", ca + "\n" + ca, "-----BEGIN PRIVATE KEY-----\nAA==\n-----END PRIVATE KEY-----"]) {
    assert.equal(hostedJobicy(access({...preview, JOBICY_DB_CA_PEM: invalid}),noIO),null);
  }
});
test("valid Preview CA reaches the reader while absent CA keeps default trust", async () => {
  const ca = rootCertificates.find(pem => {
    const cert = new X509Certificate(pem);
    return cert.ca && Date.parse(cert.validFrom) < Date.now() && Date.parse(cert.validTo) > Date.now();
  });
  assert.ok(ca);
  for (const value of [ca.replaceAll("\n", "\r\n"), undefined]) {
    const seen = [];
    const runtime = hostedJobicy(access({...preview, JOBICY_DB_CA_PEM: value}), {
      database(url, configuredCa) {
        seen.push([url, configuredCa]);
        throw new Error("stop at synthetic connection boundary");
      },
      fetchPage: NO_IO,
    });
    await runtime.vacancies(async()=>new URL(PREVIEW).host);
    assert.deepEqual(seen, [[preview.JOBICY_READER_URL, value ? new X509Certificate(ca).toString() : undefined]]);
  }
});
test("wrong origin, body, method, guest and other owner do not touch PostgreSQL or the provider", async () => {
  const touched = [];
  const io = {database(){touched.push("db");NO_IO();},fetchPage(){touched.push("fetch");NO_IO();}};
  const r = hostedJobicy(access(),io);
  assert.equal((await r.routes.refresh(req(REFRESH))).status,405);
  assert.equal((await r.routes.refresh(post(PREVIEW))).status,404);
  assert.equal((await r.routes.refresh(post(ORIGIN,{headers:{Origin:PREVIEW}}))).status,403);
  assert.equal((await r.routes.refresh(post(ORIGIN,{body:"not empty"}))).status,400);
  assert.equal((await r.routes.list(req(LIST+"&filter=manual-qa"))).status,400);
  assert.deepEqual(clean(await r.vacancies(async()=>new URL(PREVIEW).host)),off);
  const read = hostedJobicy(access({...env, JOBICY_MODE:"read"}),io);
  assert.equal((await read.routes.refresh(post())).status,404);
  for (const [actor, status] of [[auth(OTHER),404],[{...auth(),ownerKey:OTHER},404],[{authenticated:false,user:null,ownerKey:"default"},401]]) {
    const q = hostedJobicy(access(env,actor),io);
    assert.deepEqual(clean(await q.vacancies(async()=>new URL(ORIGIN).host)),off);
    assert.equal((await q.routes.refresh(post())).status,status);
    assert.equal((await q.routes.list(req(LIST))).status,status);
    assert.equal((await q.routes.details(req(DETAIL+"1"))).status,status);
  }
  assert.deepEqual(touched,[]);
});
test("shared audience is explicit, restricted to the trusted host, and cannot authorize refresh", async () => {
  assert.ok(hostedJobicy(access(sharedEnv), noIO));
  assert.ok(hostedJobicy(access({...sharedEnv, JOBICY_MODE:"read", JOBICY_WRITER_URL:undefined}), noIO));
  for (const patch of [{JOBICY_READ_AUDIENCE:"public"},{JOBICY_READ_AUDIENCE:"true"},
    {JOBICY_SHARED_READER_URL:undefined},{JOBICY_SHARED_READER_URL:env.JOBICY_READER_URL},
    {JOBICY_SHARED_READER_URL:sharedEnv.JOBICY_SHARED_READER_URL.replace("/jobs","/other")},
    {JOBICY_SHARED_READER_URL:sharedEnv.JOBICY_SHARED_READER_URL+"?sslmode=disable"},
    {JOBICY_SHARED_READER_URL:sharedEnv.JOBICY_SHARED_READER_URL.replace("fixture.invalid","127.0.0.1")},
  ]) assert.equal(hostedJobicy(access({...sharedEnv,...patch}),noIO),null);
  const calls = [];
  const fail = { database(url) { calls.push(url); throw Error("synthetic unavailable"); }, fetchPage:NO_IO };
  const viewer = hostedJobicy(access(sharedEnv, auth(OTHER)),fail);
  assert.deepEqual(clean(await viewer.vacancies(async()=>new URL(PREVIEW).host)),off);
  assert.equal((await viewer.routes.list(req(LIST, PREVIEW))).status,404);
  assert.equal((await viewer.routes.list(req(LIST+"&filter=manual-qa"))).status,400);
  assert.equal((await viewer.routes.details(req(DETAIL+"1&owner="+OWNER))).status,400);
  assert.equal((await viewer.routes.refresh(post())).status,404);
  for (const [actor,status] of [[{authenticated:false,user:null,ownerKey:"anonymous:"+OWNER},401],
    [{...auth(OTHER),ownerKey:OWNER},404],[auth("not-a-user-id"),404]]) {
    const blocked = hostedJobicy(access(sharedEnv, actor),fail);
    assert.deepEqual(clean(await blocked.vacancies(async()=>new URL(ORIGIN).host)),off);
    assert.equal((await blocked.routes.list(req(LIST))).status,status);
    assert.equal((await blocked.routes.details(req(DETAIL+"1"))).status,status);
  }
  const withoutOptIn = hostedJobicy(access({...sharedEnv,JOBICY_READ_AUDIENCE:undefined}, auth(OTHER)),fail);
  assert.deepEqual(clean(await withoutOptIn.vacancies(async()=>new URL(ORIGIN).host)),off);
  assert.equal((await withoutOptIn.routes.list(req(LIST))).status,404);
  assert.deepEqual(calls,[]);
  const result = await viewer.vacancies(async()=>new URL(ORIGIN).host);
  assert.equal(result.snapshot.kind,"unavailable");
  assert.equal(result.allowRefresh,false);
  assert.deepEqual(calls,[sharedEnv.JOBICY_SHARED_READER_URL]);
});

test("Settings activation rejects unauthorized origin, unauthenticated or malformed identity; legacy remains owner only", async () => {
  const calls=[];
  const io={database(url){calls.push(url);throw Error("synthetic stop");},fetchPage:NO_IO};
  const viewer=hostedJobicy(access(sharedSyncEnv,auth(OTHER)),io);
  for (const headers of [new Headers({host:new URL(ORIGIN).host}),settingsHeaders(PREVIEW),
    settingsHeaders(ORIGIN,{"sec-fetch-site":"cross-site"}),settingsHeaders(ORIGIN,{origin:ORIGIN+"/"}),
    settingsHeaders(ORIGIN,{host:new URL(PREVIEW).host})]) {
    assert.deepEqual(clean(await viewer.requestSourceSync(headers)),{outcome:"paused",retryAt:null});
  }
  for (const actor of [{authenticated:false,user:null,ownerKey:"anonymous:"+OTHER},
    {...auth(OTHER),ownerKey:OWNER},auth("not-a-user")]) {
    const guest=hostedJobicy(access(sharedSyncEnv,actor),io);
    assert.equal(await guest.sourceStatus(settingsHeaders()),null);
    assert.equal((await guest.requestSourceSync(settingsHeaders())).outcome,"paused");
  }
  assert.equal((await viewer.routes.refresh(post())).status,404);
  assert.equal(await viewer.scheduledSourceSync(scheduleRequest()),null);
  const turnedOff=hostedJobicy(access(sharedEnv,auth(OTHER)),io);
  assert.equal((await turnedOff.requestSourceSync(settingsHeaders())).outcome,"paused");
  const readOnly=hostedJobicy(access({...sharedSyncEnv,JOBICY_MODE:"read",JOBICY_WRITER_URL:undefined},auth(OTHER)),io);
  assert.equal((await readOnly.requestSourceSync(settingsHeaders())).outcome,"paused");
  const schedule={ authorize:req=>req.headers.get("x-cron-secret")==="synthetic-witness" };
  const machine=hostedJobicy({...access(sharedSyncEnv),identity:NO_IO},io,schedule);
  for (const request of [scheduleRequest(PREVIEW),scheduleRequest(ORIGIN,{}),
    scheduleRequest(ORIGIN,undefined,"/api/cron/automatic-sync?extra=1"), new Request(ORIGIN+"/api/cron/automatic-sync",{method:"POST"})]) {
    assert.equal(await machine.scheduledSourceSync(request),null);
  }
  const previewMachine=hostedJobicy({...access({...sharedSyncEnv,...preview}),identity:NO_IO},io,schedule);
  assert.equal(await previewMachine.scheduledSourceSync(scheduleRequest(PREVIEW)),null);
  assert.deepEqual(calls,[]);
  assert.equal((await viewer.requestSourceSync(settingsHeaders())).outcome,"failed");
  assert.deepEqual(calls,[sharedEnv.JOBICY_SHARED_READER_URL],"unavailable shared preflight never opens writer");
});

test("staged writer is out of the Drizzle journal and grants no password, login or public access", () => {
  const q = readFileSync(resolve(root,"drizzle/staged/0028_jobicy_writer_mediation.sql"),"utf8");
  assert.doesNotMatch(q,/CREATE ROLE \w+ LOGIN|GRANT .* TO PUBLIC|SET ROLE|PASSWORD /iu);
  assert.doesNotMatch(readFileSync(resolve(root,"drizzle/meta/_journal.json"),"utf8"),/0028_jobicy/);
});
const dsn = process.env.JOB_SEARCH_STAGE1_PG_DSN;
const cluster = process.env.JOB_SEARCH_STAGE1_CLUSTER;
test("hosted Jobicy owner flow on a fresh disposable PostgreSQL 17.12 instance, anonymous synthetic transport only",{
  skip:!dsn && !cluster ? "Run scripts/test-external-source-stage1-local-pg.sh jobicy-hosted for native checks" : false,
},async t=>{
  const uri = new URL(dsn);
  assert.ok(uri.protocol==="postgresql:" && uri.hostname==="127.0.0.1" && uri.username==="stage1_admin" &&
    /^[a-f0-9]{48}$/u.test(uri.password) && /^\d{2,5}$/u.test(uri.port) && /^stage1_[a-f0-9]{16}$/u.test(cluster??"") &&
    uri.pathname==="/"+cluster && !uri.search && !uri.hash);
  const clients = [];
  const connect = url=>{
    const client=postgres(url,{max:1,prepare:false,ssl:false,connect_timeout:1,onnotice:()=>{},
      connection:{statement_timeout:1000,lock_timeout:500,idle_in_transaction_session_timeout:1500,timezone:"UTC",datestyle:"ISO, YMD"}});
    clients.push(client);return client;
  };
  t.after(async()=>{await Promise.allSettled(clients.map(c=>c.end({timeout:1})));});
  const admin=connect(dsn);
  const [proof]=await admin`select host(inet_server_addr()) as host, current_user::text as role, current_database() as db,
    current_setting('cluster_name') as cluster,current_setting('server_version_num')::int as version,
    to_regnamespace('jobsearch_source_stage1') is null as untouched`;
  assert.deepEqual(proof,{host:"127.0.0.1",role:"stage1_admin",db:cluster,cluster,version:170012,untouched:true});
  for (const f of ["0025_external_source_refresh_primitives","0026_jobicy_detail_receipts","0027_jobicy_read_mediation","0028_jobicy_writer_mediation","0029_jobicy_shared_read"]) {
    await admin.unsafe(readFileSync(resolve(root,"drizzle/staged/"+f+".sql"),"utf8"));
  }
  async function login(role) {
    assert.ok([READER,WRITER].includes(role));
    const password=randomBytes(24).toString("hex");
    await admin.unsafe("CREATE ROLE "+role+" NOINHERIT LOGIN PASSWORD '"+password+"'");
    const local=new URL(dsn);local.username=role;local.password=password;
    return connect(local.href);
  }
  const reader=await login(READER);
  const writer=await login(WRITER);
  const sharedPassword=randomBytes(24).toString("hex");
  await admin.unsafe("ALTER ROLE "+SHARED+" LOGIN PASSWORD '"+sharedPassword+"'");
  const sharedUri=new URL(dsn);sharedUri.username=SHARED;sharedUri.password=sharedPassword;
  const shared=connect(sharedUri.href);
  const sharedDb=drizzle(shared);
  const readerDb=drizzle(reader);
  const writerDb=drizzle(writer);
  const dbAccess=[],sent=[];
  const listing={id:101,url:URL101,jobTitle:"Manual QA Engineer",jobGeo:"Ukraine",companyName:"Synthetic Company",
    jobDescription:"<h2>About this role</h2><p>Check the checkout page.</p><ul><li>Review the API.</li></ul>",
    pubDate:new Date(Date.now()-60000).toISOString(),privateField:"never-store-private-marker"};
  const wrap=(jobs,more=false)=>Response.json({success:true,statusCode:200,jobs,jobCount:jobs.length,hasMore:more,nextCursor:more?"continuation":null});
  let fake=()=>wrap([listing,{...listing,id:102,jobTitle:"Software Developer"}]);
  const io={
    database(url){
      if(url===env.JOBICY_READER_URL){dbAccess.push("reader");return readerDb;}
      if(url===sharedEnv.JOBICY_SHARED_READER_URL){dbAccess.push("shared");return sharedDb;}
      assert.equal(url,env.JOBICY_WRITER_URL);dbAccess.push("writer");return writerDb;
    },
    async fetchPage(url,init){
      sent.push({url:url.href,at:performance.now()});
      assert.equal(url.origin+url.pathname,"https://jobicy.com/api/jobs");
      const tag=url.searchParams.get("tag");
      assert.ok(tag.length>=2&&tag.length<=140);
      assert.match(tag,/"engineer in test"/u);
      assert.doesNotMatch(tag,/postman|selenium|,testing,/u);
      assert.equal(init.method,"GET");assert.equal(init.credentials,"omit");assert.equal(init.redirect,"error");
      assert.deepEqual(Object.fromEntries(new Headers(init.headers)),{accept:"application/json"});
      const [gate]=await admin`SELECT attempts FROM jobsearch_source_stage1.refresh_gate WHERE provider='jobicy'`;
      assert.ok(gate.attempts>0,"only after a committed, fenced reservation");
      return fake(url,init);
    },
  };
  const mount=(settings=env)=>hostedJobicy(access(settings),io);
  const read=async()=>mount().vacancies(async()=>new URL(ORIGIN).host);
  const release=async()=>admin`update jobsearch_source_stage1.refresh_gate set next_pass_at='-infinity',next_request_at='-infinity',
    cooldown_until='-infinity' where provider='jobicy' and lease_until is null`;
  const update=async()=>mount().routes.refresh(post());
  const ownClaim=async id=>(await writer`SELECT jobsearch_source_stage1.write_owned_jobicy(${id}::uuid,'claim',NULL,NULL,NULL,NULL) as v`)[0].v;
  await admin.unsafe(`
    GRANT USAGE ON SCHEMA jobsearch_source_stage1 TO jobsearch_jobicy_reader,jobsearch_jobicy_writer;
    GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.read_owned_jobicy_scope(uuid),
      jobsearch_source_stage1.read_owned_jobicy_detail(uuid,bigint,text,text,text,text) TO jobsearch_jobicy_reader;
    GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.write_owned_jobicy(uuid,text,bigint,jsonb,jsonb,bigint) TO jobsearch_jobicy_writer;
  `);
  const bind=async()=>admin`INSERT INTO jobsearch_source_stage1.jobicy_reader_binding(login_oid,configured_owner,enabled)
    SELECT oid,${OWNER}::uuid,true FROM pg_catalog.pg_roles WHERE rolname='jobsearch_jobicy_reader'`;
  const bindWriter=async()=>admin`INSERT INTO jobsearch_source_stage1.jobicy_writer_binding(login_oid,reader_oid,configured_owner,enabled)
    SELECT w.oid,r.oid,${OWNER}::uuid,true FROM pg_catalog.pg_roles w, pg_catalog.pg_roles r
    WHERE w.rolname='jobsearch_jobicy_writer' AND r.rolname='jobsearch_jobicy_reader'`;
  await t.test("unbound principals cannot reserve, credentials cannot read or write tables directly",async()=>{
    const deny=e=>e.code==="42501";
    assert.equal((await ownClaim(OWNER)).kind,"blocked");
    await assert.rejects(()=>writer`SELECT * FROM jobsearch_source_stage1.scope_snapshot`,deny);
    await assert.rejects(()=>writer`UPDATE jobsearch_source_stage1.refresh_gate SET attempts=0 WHERE false`,deny);
    await assert.rejects(()=>reader`SELECT jobsearch_source_stage1.write_owned_jobicy(${OWNER}::uuid,'claim',NULL,NULL,NULL,NULL)`,deny);
    await assert.rejects(()=>writer`SELECT jobsearch_source_stage1.read_owned_jobicy_scope(${OWNER}::uuid)`,deny);
    await assert.rejects(()=>writer`SELECT jobsearch_source_stage1.finish_owned_jobicy_with_details(NULL,NULL,NULL,NULL)`,deny);
    await assert.rejects(()=>writer`SELECT jobsearch_source_stage1.claim('jobicy','UA','qa',1)`,deny);
    const before=await update();assert.equal(before.status,503);assert.equal(sent.length,0);
    await bind();
    assert.equal((await update()).status,503);assert.equal(sent.length,0);
    await bindWriter();
    assert.equal((await ownClaim(OTHER)).kind,"blocked");
    assert.equal(sent.length,0);
  });
  await t.test("first manual POST and cached list/detail preserve attributed, full text without native writes",async()=>{
    dbAccess.length=0;
    const cold=await read();
    assert.equal(cold.snapshot.kind,"unavailable");assert.equal(cold.allowRefresh,true);
    assert.deepEqual(dbAccess,["reader"]);assert.equal(sent.length,0);
    const first=await update();
    assert.equal(first.status,200,JSON.stringify(await first.clone().json()));
    assert.equal((await first.json()).attempt,"complete");assert.equal(sent.length,1);
    dbAccess.length=0;
    const page=await read();
    assert.equal(page.snapshot.kind,"ready");
    assert.equal(page.snapshot.rows.length,1);
    assert.equal(page.snapshot.rows[0].job.sourceUrl,URL101);
    assert.equal(page.snapshot.rows[0].job.attribution.label,"Jobicy");
    assert.equal(page.snapshot.rows[0].state,"unknown");
    const list=await mount().routes.list(req(LIST));assert.equal(list.status,200);
    assert.equal(list.headers.get("cache-control"),"private, no-store");
    assert.match(list.headers.get("x-robots-tag"),/noindex/);
    assert.doesNotMatch(await list.text(),/never-store-private-marker|Check the checkout page|<p>|11111111-/u);
    const response=await mount().routes.details(req(DETAIL+page.snapshot.fence));
    assert.equal(response.status,200);const detail=await response.json();
    assert.equal(detail.kind,"detail");assert.equal(detail.detail.blocks.length,3);
    assert.equal(detail.detail.blocks[1].text,"Check the checkout page.");
    assert.equal(detail.detail.applicationUrl,URL101);
    assert.equal((await mount().routes.details(req(DETAIL+"99999"))).status,409);
    const readOnly=await mount({...env,JOBICY_MODE:"read",JOBICY_WRITER_URL:undefined}).vacancies(async()=>new URL(ORIGIN).host);
    assert.equal(readOnly.allowRefresh,false);assert.equal(readOnly.allowDetails,true);
    assert.ok(dbAccess.every(role=>role==="reader"));assert.equal(sent.length,1);
    const repeat=await update();assert.equal(repeat.status,429);assert.ok(Number(repeat.headers.get("retry-after"))>=3500);
    assert.equal(sent.length,1);
  });
  await t.test("one-request smoke never follows a cursor or overwrites last good on partial",async()=>{
    await release();fake=()=>wrap([listing],true);
    const before=sent.length;
    const response=await mount(preview).routes.refresh(post(PREVIEW));
    assert.equal(response.status,200);assert.equal((await response.json()).attempt,"partial");
    assert.equal(sent.length,before+1);
    const view=await read();assert.equal(view.snapshot.freshness,"stale");assert.equal(view.snapshot.fence,"1");
  });
  await t.test("manual two-page pass reserves and paces each page, atomically supersedes old generation",async()=>{
    await release();const before=sent.length;
    fake=url=>url.searchParams.has("cursor") ? wrap([
      {...listing,id:103,url:"https://jobicy.com/jobs/103-sdet",jobTitle:"SDET"},
      {...listing,id:104,url:"https://jobicy.com/jobs/104-set",jobTitle:"Software Engineer in Test"},
      {...listing,id:105,url:"https://jobicy.com/jobs/105-sdet",jobTitle:"Software Development Engineer in Test"},
    ]) : wrap([listing],true);
    const response=await update();assert.equal(response.status,200);
    assert.equal((await response.json()).attempt,"complete");assert.equal(sent.length,before+2);
    assert.ok(sent[before+1].at-sent[before].at>=990);
    assert.equal(new URL(sent[before+1].url).searchParams.get("cursor"),"continuation");
    const view=await read();assert.equal(view.snapshot.rows.length,4);assert.equal(view.snapshot.fence,"3");
    assert.equal((await mount().routes.details(req(DETAIL+"1"))).status,409);
  });
  await t.test("concurrent 429 only calls the provider once and keeps last good",async()=>{
    await release();const before=sent.length;
    fake=()=>new Response(null,{status:429,headers:{"Retry-After":"7200"}});
    const results=await Promise.all([update(),update()]);
    assert.equal(sent.length,before+1);
    assert.ok(results.some(response=>response.status===429));
    assert.ok(results.every(response=>[409,429].includes(response.status)));
    const hold=await update();assert.equal(hold.status,429);assert.ok(Number(hold.headers.get("retry-after"))>=7190);
    assert.equal(sent.length,before+1);
    const view=await read();assert.equal(view.snapshot.freshness,"stale");assert.equal(view.snapshot.fence,"3");
  });
  await t.test("all 48 compact full descriptions remain accessible by ID after filtering, including the last",async()=>{
    await release();const before=sent.length;
    fake=url=>{
      const page=Number(url.searchParams.get("cursor")??"0");
      assert.ok(page>=0&&page<=2);
      const jobs=Array.from({length:16},(_,i)=>{
        const id=101+16*page+i;
        return {...listing,id,jobTitle:id===148?"Manual QA Engineer":"Automation QA Engineer",
          url:"https://jobicy.com/jobs/"+id+"-synthetic",
          jobDescription:"<p>Complete text for role "+id+".</p>"};
      });
      return Response.json({success:true,statusCode:200,jobs,jobCount:jobs.length,
        hasMore:page<2,nextCursor:page<2?String(page+1):null});
    };
    const response=await update();assert.equal(response.status,200);
    assert.equal((await response.json()).attempt,"complete");
    const view=await read();assert.equal(view.snapshot.rows.length,48);
    const [count]=await admin`SELECT count(*)::int as n FROM jobsearch_source_stage1.jobicy_detail_receipt`;
    assert.equal(count.n,48);
    for(const id of [101,112,148]){
      const body=await mount().routes.details(req(DETAIL.replace("id=101","id="+id)+view.snapshot.fence));
      assert.equal(body.status,200);
      const detail=await body.json();assert.equal(detail.kind,"detail");
      assert.equal(detail.detail.blocks[0].text,"Complete text for role "+id+".");
    }
    assert.equal(sent.length,before+3);
  });
  await t.test("shared SQL principal is independently fenced; one owner publication is read by both verified viewers", async()=>{
    const deny=e=>e.code==="42501";
    const unbound=await shared`SELECT jobsearch_source_stage1.read_shared_jobicy_scope(${OWNER}::uuid) as v`;
    assert.equal(unbound[0].v.kind,"unavailable");
    for (const name of ["scope_snapshot","jobicy_detail_receipt","jobicy_shared_reader_binding","jobicy_reader_binding","jobicy_writer_binding","refresh_gate"]) {
      await assert.rejects(()=>shared`SELECT * FROM ${shared("jobsearch_source_stage1")}.${shared(name)}`,deny);
    }
    await assert.rejects(()=>shared`UPDATE jobsearch_source_stage1.refresh_gate SET attempts=0 WHERE false`,deny);
    await assert.rejects(()=>shared`SELECT jobsearch_source_stage1.read_owned_jobicy_scope(${OWNER}::uuid)`,deny);
    await assert.rejects(()=>reader`SELECT jobsearch_source_stage1.read_shared_jobicy_scope(${OWNER}::uuid)`,deny);
    await assert.rejects(()=>writer`SELECT jobsearch_source_stage1.read_shared_jobicy_scope(${OWNER}::uuid)`,deny);
    await assert.rejects(()=>shared`SELECT jobsearch_source_stage1.write_owned_jobicy(${OWNER}::uuid,'claim',NULL,NULL,NULL,NULL)`,deny);
    const sharing = actor => hostedJobicy(access(sharedEnv,actor),io);
    const host = async () => new URL(ORIGIN).host;
    const oldFence = (await read()).snapshot.fence;
    const bind = readFileSync(resolve(root,"drizzle/operator/jobicy-shared-bind.sql"),"utf8").replace("<SUPABASE_OWNER_UUID>",OWNER);
    await admin.unsafe(bind);
    const [{minimum_fence:floorBefore}]=await admin`SELECT minimum_fence FROM jobsearch_source_stage1.jobicy_shared_reader_binding`;
    assert(BigInt(floorBefore)>BigInt(oldFence));
    await admin.unsafe(bind);
    const [{minimum_fence:floorAfter}]=await admin`SELECT minimum_fence FROM jobsearch_source_stage1.jobicy_shared_reader_binding`;
    assert.equal(floorAfter,floorBefore);

    const other = sharing(auth(OTHER)), another = sharing(auth(VIEWER));
    assert.equal((await other.routes.list(req(LIST))).status,503);
    assert.equal((await other.routes.details(req(DETAIL+oldFence))).status,503);
    assert.equal((await read()).snapshot.fence,oldFence);
    assert.equal((await other.routes.refresh(post())).status,404,"a verified viewer cannot refresh");
    await release();fake=()=>wrap([listing]);
    const before=sent.length;dbAccess.length=0;
    assert.equal((await sharing(auth()).routes.refresh(post())).status,200);
    assert.deepEqual(dbAccess,["reader","writer","writer","writer"]);
    assert.equal(sent.length,before+1);

    dbAccess.length=0;
    const [first,second]=await Promise.all([other.vacancies(host),another.vacancies(host)]);
    assert.deepEqual(clean(first),clean(second));
    assert.equal(first.snapshot.kind,"ready");
    assert.equal(first.snapshot.rows.length,1);
    assert.equal(first.snapshot.rows[0].job.sourceUrl,URL101);
    assert.equal(first.snapshot.rows[0].job.attribution.label,"Jobicy");
    assert.equal(first.allowRefresh,false);
    assert.equal(first.allowDetails,true);
    assert.equal((await sharing(auth()).vacancies(host)).allowRefresh,true);
    const fence=first.snapshot.fence;
    const [l1,l2]=await Promise.all([other.routes.list(req(LIST)),another.routes.list(req(LIST))]);
    assert.equal(l1.status,200);assert.equal(l2.status,200);
    const list=await l1.text();
    assert.equal(list,await l2.text());
    assert.equal(l1.headers.get("cache-control"),"private, no-store");
    const beforeDetail=await other.routes.details(req(DETAIL+oldFence));
    assert.equal(beforeDetail.status,409);
    const [d1,d2]=await Promise.all([other.routes.details(req(DETAIL+fence)),another.routes.details(req(DETAIL+fence))]);
    assert.equal(d1.status,200);assert.equal(d2.status,200);
    const body=await d1.text();
    assert.equal(body,await d2.text());
    assert.equal(JSON.parse(body).detail.blocks[1].text,"Check the checkout page.");
    assert.equal(d1.headers.get("cache-control"),"private, no-store");
    for (const text of [list,body,JSON.stringify(first)]) {
      for (const value of [OWNER,OTHER,VIEWER,"never-store-private-marker","ownerId","ownerKey"]) assert(!text.includes(value));
    }
    const raw=await shared`SELECT jobsearch_source_stage1.read_shared_jobicy_detail(
      ${OWNER}::uuid,${fence}::bigint,'101',${URL101},${URL101},${first.snapshot.snapshotAt}) as v`;
    assert.equal(raw[0].v.kind,"detail");assert(!Object.hasOwn(raw[0].v,"ownerId"));
    assert.equal((await shared`SELECT jobsearch_source_stage1.read_shared_jobicy_scope(${OTHER}::uuid) as v`)[0].v.kind,"unavailable");
    assert.ok(dbAccess.every(role=>role==="shared"));
    assert.equal(sent.length,before+1,"reads never call provider even when several viewers browse");
    await release();
    fake=()=>new Response(null,{status:429,headers:{"Retry-After":"120"}});
    assert.equal((await sharing(auth()).routes.refresh(post())).status,429);
    const faded=await other.vacancies(host);
    assert.equal(faded.snapshot.fence,fence);
    assert.equal(faded.snapshot.freshness,"stale");
    assert.equal(faded.snapshot.rows[0].job.availability,"unknown");
    assert.equal((await other.routes.details(req(DETAIL+fence))).status,200);
    assert.equal((await (await other.routes.details(req(DETAIL+fence))).json()).reason,"body_unavailable");
    await admin`UPDATE jobsearch_source_stage1.jobicy_shared_reader_binding SET enabled=false`;
    assert.equal((await other.routes.list(req(LIST))).status,503);
    assert.equal((await other.routes.details(req(DETAIL+fence))).status,503);
    assert.equal((await read()).snapshot.fence,fence,"sharing rollback never mutates owner catalog");
  });
  await t.test("verified viewers and the existing schedule share one bounded activation without owner identity or private DB reads", async context=>{
    const bind=readFileSync(resolve(root,"drizzle/operator/jobicy-shared-bind.sql"),"utf8").replace("<SUPABASE_OWNER_UUID>",OWNER);
    await admin.unsafe(bind);
    await release();
    const one=()=>hostedJobicy(access(sharedSyncEnv,auth(OTHER)),io);
    const two=()=>hostedJobicy(access(sharedSyncEnv,auth(VIEWER)),io);
    const owner=()=>hostedJobicy(access(sharedSyncEnv,auth()),io);
    const machine=()=>hostedJobicy({...access(sharedSyncEnv),identity:NO_IO},io,{
      authorize:req=>req.headers.get("x-cron-secret")==="synthetic-witness",
    });
    const before=sent.length;
    const pending=await one().sourceStatus(settingsHeaders());
    assert.deepEqual(clean(pending),{canSync:true,freshness:"unavailable",selectedCount:null,snapshotAt:null,latestAttempt:null,retryAt:null});
    assert.equal(sent.length,before);
    dbAccess.length=0;
    fake=()=>wrap([listing]);
    const [first,second]=await Promise.all([
      one().requestSourceSync(settingsHeaders()),
      two().requestSourceSync(settingsHeaders()),
    ]);
    assert([first.outcome,second.outcome].includes("updated"));
    assert([first.outcome,second.outcome].every(state=>["updated","busy","cached","paused"].includes(state)),
      JSON.stringify([first,second])); // A cold contender can see the just-closed hourly gate before it has a cache.
    assert.equal(sent.length,before+1);
    assert.equal(dbAccess.filter(role=>role==="writer").length>=3,true);
    assert(!dbAccess.includes("reader"),"Settings reads the shared catalog, not owner-only snapshot");
    const [oneNow,twoNow]=await Promise.all([one().sourceStatus(settingsHeaders()),two().sourceStatus(settingsHeaders())]);
    assert.deepEqual(clean(oneNow),clean(twoNow));
    assert.equal(oneNow.selectedCount,1);
    assert.equal(oneNow.freshness,"fresh");
    assert.match(oneNow.snapshotAt,/Z$/u);
    assert.equal(oneNow.latestAttempt.outcome,"complete");
    assert.ok(Date.parse(oneNow.latestAttempt.at)<=Date.parse(oneNow.snapshotAt));
    assert.equal(Date.parse(oneNow.retryAt)-Date.parse(oneNow.latestAttempt.at),3_600_000);
    assert.doesNotMatch(await (await one().routes.list(req(LIST))).text(),/latestAttempt|cooldown_until/u);
    const window=await owner().vacancies(async()=>new URL(ORIGIN).host);
    assert.equal(window.allowRefresh,false,"old separate Vacancies action hidden when Settings is enabled");
    assert.equal(window.snapshot.rows[0].job.sourceUrl,URL101);
    const hot=await two().requestSourceSync(settingsHeaders());
    assert.equal(hot.outcome,"cached");
    assert.match(hot.retryAt,/Z$/u);
    assert.equal(hot.retryAt,oneNow.retryAt);
    assert.deepEqual(clean(await two().sourceStatus(settingsHeaders())),clean(oneNow),"cached click is not a new attempt");
    const noCron=await machine().scheduledSourceSync(scheduleRequest(ORIGIN,{}));
    assert.equal(noCron,null);
    assert.equal((await machine().scheduledSourceSync(scheduleRequest())).outcome,"cached");
    assert.equal(sent.length,before+1,"user and cron share the same hourly gate");

    await release();
    const [scheduled,overlap]=await Promise.all([
      machine().scheduledSourceSync(scheduleRequest()),
      two().requestSourceSync(settingsHeaders()),
    ]);
    assert([scheduled.outcome,overlap.outcome].includes("updated"));
    assert([scheduled.outcome,overlap.outcome].every(state=>["updated","busy","cached"].includes(state)));
    assert.equal(sent.length,before+2);
    const scheduledStatus=await one().sourceStatus(settingsHeaders());
    assert.equal(scheduledStatus.selectedCount,1);
    assert.ok(Date.parse(scheduledStatus.snapshotAt)>Date.parse(oneNow.snapshotAt),"a new successful check can have the same one row");
    const decision=await machine().scheduledSourceSync(scheduleRequest());
    assert.equal(decision.outcome,"cached");
    for (const result of [first,second,oneNow,twoNow,hot,scheduled,overlap,decision]) {
      const json=JSON.stringify(result);
      for (const id of [OWNER,OTHER,VIEWER,"provider","fence","jobs","ownerKey"]) assert(!json.includes(id));
    }

    await release();
    fake=()=>wrap([listing],true);
    const smoke={...sharedSyncEnv,...preview};
    const smokeResult=await hostedJobicy(access(smoke,auth(OTHER)),io).requestSourceSync(settingsHeaders(PREVIEW));
    assert.equal(smokeResult.outcome,"partial");
    assert.equal(sent.length,before+3,"Preview still stops after one page");
    const left=await two().sourceStatus(settingsHeaders());
    assert.equal(left.selectedCount,1);
    assert.equal(left.freshness,"stale");
    assert.equal(left.latestAttempt.outcome,"partial");
    assert.equal(left.snapshotAt,scheduledStatus.snapshotAt);

    await context.test("shared Settings: stale → failed → rate-limited → unchanged success → true zero → expired",async()=>{
      // Advance a synthetic publication only; never sleep, use a hosted DB or call the provider.
      const status=()=>one().sourceStatus(settingsHeaders());
      const sync=()=>two().requestSourceSync(settingsHeaders());
      await admin`UPDATE jobsearch_source_stage1.scope_snapshot
        SET fetched_at=clock_timestamp()-interval '8 hours',latest_attempt_at=clock_timestamp()-interval '2 hours'
        WHERE provider='jobicy'`;
      await release();
      const old=await status();
      assert.equal(old.freshness,"stale");assert.equal(old.selectedCount,1);
      assert.equal(old.retryAt,null);
      const count=sent.length;
      fake=()=>new Response(null,{status:500});
      assert.equal((await sync()).outcome,"failed");
      const failed=await status();
      assert.equal(failed.snapshotAt,old.snapshotAt);
      assert.equal(failed.latestAttempt.outcome,"failed");
      assert.ok(Date.parse(failed.latestAttempt.at)>Date.parse(old.latestAttempt.at));
      assert.equal(failed.selectedCount,1);
      assert.equal((await sync()).outcome,"cached");
      assert.deepEqual(clean(await status()),clean(failed));
      assert.equal(sent.length,count+1,"failed checks still consume the shared hourly gate");

      await release();
      fake=()=>new Response(null,{status:429,headers:{"Retry-After":"7200"}});
      assert.equal((await sync()).outcome,"cached");
      const held=await status();
      assert.equal(held.latestAttempt.outcome,"backoff");
      assert.equal(held.snapshotAt,old.snapshotAt);
      assert.ok(Date.parse(held.retryAt)-Date.parse(held.latestAttempt.at)>=7_200_000);
      assert.equal((await sync()).retryAt,held.retryAt);assert.equal(sent.length,count+2);

      await release();
      fake=()=>wrap([listing,{...listing,id:102,jobTitle:"Software Developer"}]);
      assert.equal((await sync()).outcome,"updated");
      const recovered=await status();
      assert.equal(recovered.latestAttempt.outcome,"complete");
      assert.equal(recovered.freshness,"fresh");assert.equal(recovered.selectedCount,1);
      assert.ok(Date.parse(recovered.snapshotAt)>Date.parse(old.snapshotAt));
      await release();
      fake=()=>wrap([]);
      assert.equal((await sync()).outcome,"updated");
      const zero=await status();
      assert.equal(zero.selectedCount,0);assert.equal(zero.freshness,"fresh");
      assert.equal(zero.latestAttempt.outcome,"complete");
      assert.equal(sent.length,count+4);
      await admin`UPDATE jobsearch_source_stage1.scope_snapshot
        SET fetched_at=clock_timestamp()-interval '2 hours',latest_attempt_at=clock_timestamp()-interval '2 hours 1 second'
        WHERE provider='jobicy'`;
      const oldZero=await status();
      assert.equal(oldZero.selectedCount,null);assert.equal(oldZero.freshness,"unavailable");
      assert.match(oldZero.snapshotAt,/Z$/u,"last successful check survives a stale empty selection");
      await admin`UPDATE jobsearch_source_stage1.scope_snapshot
        SET fetched_at=clock_timestamp()-interval '25 hours',latest_attempt_at=clock_timestamp()-interval '25 hours 1 second'
        WHERE provider='jobicy'`;
      const expired=await status();
      assert.equal(expired.selectedCount,null);assert.equal(expired.snapshotAt,null);
      assert.equal(expired.retryAt,null);assert.equal(sent.length,count+4);
    });
    const afterChecks=sent.length;
    await admin`UPDATE jobsearch_source_stage1.jobicy_shared_reader_binding SET enabled=false`;
    dbAccess.length=0;
    assert.equal((await two().requestSourceSync(settingsHeaders())).outcome,"failed");
    assert.deepEqual(dbAccess,["shared"]);
    assert.equal(sent.length,afterChecks);
  });
  await t.test("disabling or rebinding the reader invalidates old bodies as well as the writer",async()=>{
    await release();
    const receipt=await ownClaim(OWNER);assert.equal(receipt.kind,"granted");
    await admin`UPDATE jobsearch_source_stage1.jobicy_reader_binding SET enabled=false`;
    const [stale]=await writer`SELECT jobsearch_source_stage1.write_owned_jobicy(${OWNER}::uuid,'reserve',${receipt.fence}::bigint,NULL,NULL,NULL) as v`;
    assert.equal(stale.v.kind,"blocked");
    await admin`UPDATE jobsearch_source_stage1.jobicy_reader_binding SET enabled=true`;
    const [later]=await writer`SELECT jobsearch_source_stage1.write_owned_jobicy(${OWNER}::uuid,'reserve',${receipt.fence}::bigint,NULL,NULL,NULL) as v`;
    assert.equal(later.v.reason,"stale_lease");
    assert.equal((await read()).snapshot.kind,"unavailable");
    assert.equal((await mount().routes.details(req(DETAIL+"3"))).status,503);
    const [other]=await admin`SELECT fence::text AS fence FROM jobsearch_source_stage1.refresh_gate WHERE provider='himalayas'`;
    assert.equal(other.fence,"0");
  });
});
