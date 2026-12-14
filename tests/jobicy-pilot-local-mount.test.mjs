import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { test } from "node:test";
import { createContext, runInContext } from "node:vm";
import ts from "typescript";

const HOST = "http://127.0.0.1:3288";
const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const mail = "https://jobicy.com/jobs/101-synthetic-qa?utm_source=fixture";
const scope = {provider:"jobicy",country:"UA",filter:"qa",version:1};
const raw = "2026-12-14T16:00:00.000456+00:00";
const list = "/api/sources/pilot?source=jobicy";
const detail = "/api/sources/pilot/details?source=jobicy&id=101&fence=41";
const refresh = "/api/sources/pilot/jobicy/refresh";
const ref = name => new URL("../" + name, import.meta.url);
const plain = x => JSON.parse(JSON.stringify(x));
const auth = (id = OWNER) => ({authenticated:true,ownerKey:id,user:{id}});
const job = { source:"jobicy",externalId:"101",title:"Synthetic QA",company:"Example",sourceUrl:mail,applicationUrl:mail,
  attribution:{label:"Jobicy",distribution:"first_party_private"},geography:{target:"UA",providerSignal:"unknown",
    needsReview:true,independentlyConfirmed:false},publishedAt:null,updatedAt:null,expiresAt:null,checkedAt:null,
  availability:"unknown",salary:{min:null,max:null,currency:null,period:null} };
const row = {state:"unknown",job};
const snapshot = {kind:"ready",scope,coverage:"complete",freshness:"fresh",fence:"41",snapshotAt:raw,
  rows:[row],cooldownActive:false,retryAt:null};
const mountedFiles = [
  ...["jobicy-disposable-request-context.ts","jobicy-pilot-runtime.ts","jobicy-pilot-local-mount.ts","jobicy-pilot-routes.ts"]
    .map(file => "src/server/connectors/external-source-stage3/" + file),
  ...["handler.ts","detail-handler.ts","details.ts","description.ts","project.ts","types.ts"]
    .map(file => "src/server/connectors/external-source-pilot/" + file),
  "src/server/connectors/external-source-stage2/shape.ts",
  "src/app/api/sources/pilot/route.ts","src/app/api/sources/pilot/details/route.ts","src/app/api/sources/pilot/jobicy/refresh/route.ts",
];
function fixture() {
  const env = {NODE_ENV:"development", JOB_SEARCH_LOCAL_SOURCE_PILOT:"true",
    JOB_SEARCH_LOCAL_SOURCE_PILOT_OWNER:OWNER,JOB_SEARCH_LOCAL_JOBICY_REFRESH:"true",JOB_SEARCH_LOCAL_JOBICY_MOUNT:"synthetic"};
  const tracker = [];
  const f = {env,tracker,actor:auth(),host:"127.0.0.1:3288",snapshot,readRoleAttested:true};
  const context = createContext({Date,Buffer,Intl,URL,URLSearchParams,Request,Response,Headers,AbortController,AbortSignal,
    TextEncoder,TextDecoder,setTimeout,clearTimeout,process:{env}, fetch() { assert.fail("Mount must not fetch"); }});
  const cache = new Map();
  const connector = "src/server/connectors/external-source-stage3/";
  function load(file) {
    assert(mountedFiles.includes(file), "unexpected dependency " + file);
    if (cache.has(file)) return cache.get(file);
    const exports = {};
    cache.set(file, exports);
    const source = ts.transpileModule(readFileSync(ref(file),"utf8"),{compilerOptions:{
      module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
    runInContext("(function(exports,require){"+source+"\n})",context,{filename:file})(exports,name=>{
      if (name === "node:async_hooks") return {AsyncLocalStorage};
      if (name === "server-only") return {};
      if (name === "./jobicy-utc-read-session") return {createJobicyUtcReadSession(opts) {
        assert.equal(opts.readerRole(),"qa_fixture_reader");
        assert.equal(opts.authorized(),true);
        return async work => { if (f.readRoleAttested) await work({timezone:"UTC"}); };
      }};
      if (name === "./jobicy-pilot-compose") return {composeJobicyPilotRuntime(opts) {
        tracker.push("build");
        assert.equal(opts.configuredOwner(),OWNER);
        return {
          async list(signal) { assert.equal(signal.aborted,false); tracker.push("list"); return f.snapshot; },
          async detail(key,signal) {
            assert.equal(signal.aborted,false); tracker.push("detail");
            assert.deepEqual(plain(key),{source:"jobicy",externalId:"101",fence:"41"});
            return {kind:"detail",row,detail:{state:"complete",source:"jobicy",externalId:"101",sourceUrl:mail,
              applicationUrl:mail,blocks:[{kind:"paragraph",text:"Known safe synthetic body."}]}};
          },
          async refresh(signal) { assert.equal(signal.aborted,false); tracker.push("refresh");
            return {attempt:"complete",reason:null,retryAt:null,
              view:{freshness:"fresh",fence:"41",snapshotAt:raw,jobs:[job]}}; },
        };
      }};
      if (name === "next/headers") return {headers:async()=>{tracker.push("headers");return new Headers({host:f.host});}};
      // The real import is untouched, unit tests only adapt the identity provider at this boundary.
      if (name === "@/lib/auth/identity") return {getCurrentIdentity:async()=>{tracker.push("identity");return f.actor;}};
      if (name.startsWith("@/")) return load(name.replace("@/","src/")+".ts");
      return load(normalize(join(dirname(file),name))+".ts");
    });
    return exports;
  }
  const {withJobicyDisposableRequest} = load(connector+"jobicy-disposable-request-context.ts");
  const {getJobicyPilotVacancies} = load(connector+"jobicy-pilot-runtime.ts");
  const feed = load("src/app/api/sources/pilot/route.ts");
  const details = load("src/app/api/sources/pilot/details/route.ts");
  const update = load("src/app/api/sources/pilot/jobicy/refresh/route.ts");
  const grant = {mode:"disposable-local",origin:HOST,ownerKey:OWNER,expiresAt:Date.now()+4*60_000,
    preflight:{roles:"verified-local-only",timezone:"UTC",transport:"fixture-only"},
    read:{readerRole:"qa_fixture_reader",dedicatedConnection:()=>assert.fail("not a native DB test")},
    write:{database:()=>assert.fail("not a native DB test"),fetchPage:()=>assert.fail("not a Fetch test"),
      clock:{wall:Date.now,monotonic:()=>0,timer:()=>()=>{},wait:async()=>{}}}};
  function req(path, init={}, origin=HOST) { return new Request(origin+path,init); }
  const post = (init={}) => req(refresh,{method:"POST",headers:{Origin:HOST,"Sec-Fetch-Site":"same-origin"},...init});
  return { f, grant, within: (work,g=grant)=>withJobicyDisposableRequest(g,work), getJobicyPilotVacancies,
    feed, details, update, req, post };
}
const off = {snapshot:null,allowRefresh:false,allowDetails:false};

test("actual mounted RSC and routes: explicit env without program-scoped grant is still off",async()=>{
  const q=fixture();
  assert.deepEqual(plain(await q.getJobicyPilotVacancies()),off);
  assert.equal((await q.update.POST(q.post())).status,404);
  assert.equal((await q.details.GET(q.req(detail))).status,404);
  assert.deepEqual(q.f.tracker,[]);
  assert.equal((await q.feed.GET(q.req(list))).status,503,"old guarded route remains unconfigured");
  assert.deepEqual(q.f.tracker,["identity"]);
});

test("trusted request capability plus verified owner: mounted list/RSC/detail/refresh share exact authority",async()=>{
  const q=fixture();
  await q.within(async()=>{
    const projected = await q.getJobicyPilotVacancies();
    assert.equal(projected.snapshot.fence,"41"); assert.equal(projected.snapshot.snapshotAt,raw);
    assert.equal(projected.allowRefresh,true); assert.equal(projected.allowDetails,true);
    assert.deepEqual(q.f.tracker,["headers","identity","build","list"],"RSC reads list once; no eager detail/write");
    const listed = await q.feed.GET(q.req(list)); assert.equal(listed.status,200);
    const body = await q.details.GET(q.req(detail)); assert.equal(body.status,200);
    assert.equal((await body.json()).detail.blocks[0].text,"Known safe synthetic body.");
    assert.equal((await q.update.GET(q.req(refresh))).status,405);
    assert.equal((await q.update.POST(q.post({headers:{Origin:"http://localhost:3288"}}))).status,403);
    assert.equal((await q.update.POST(q.post())).status,200);
    assert.deepEqual(q.f.tracker.filter(s=>["list","detail","refresh"].includes(s)),["list","list","detail","refresh"]);
    assert.equal(q.f.tracker.filter(s=>s==="build").length,4);
  });
  assert.equal((await q.update.POST(q.post())).status,404,"expired request scope cannot leak");
  assert.deepEqual(plain(await q.getJobicyPilotVacancies()),off);
});

test("wrong origin, guest, wrong owner and wrong HTTP authority cannot enter injected ports",async()=>{
  const q=fixture();
  await q.within(async()=>{
    q.f.host="outside.invalid";
    assert.deepEqual(plain(await q.getJobicyPilotVacancies()),off);
    q.f.host="127.0.0.1:3288";
    q.f.actor={authenticated:false,ownerKey:"default",user:null};
    assert.deepEqual(plain(await q.getJobicyPilotVacancies()),off);
    assert.equal((await q.update.POST(q.post())).status,401);
    q.f.actor=auth(OTHER);
    assert.equal((await q.feed.GET(q.req(list))).status,404);
    assert.equal((await q.details.GET(q.req(detail))).status,404);
    assert.equal((await q.update.POST(q.post())).status,404);
    q.f.actor=auth();
    assert.equal((await q.details.GET(q.req(detail,{},"http://127.0.0.1:3300"))).status,404);
  });
  assert(!q.f.tracker.includes("build"));
  assert(!q.f.tracker.includes("list"));
});

test("missing proof, expired capability and deployed/production env fail closed without signed identity work",async()=>{
  for (const variation of ["wrong-zone","past","non-loopback","expired","production","vercel","no opt-in"]) {
    const q=fixture();
    if (variation==="deployment" || variation==="vercel") q.f.env.VERCEL_ENV="preview";
    if (variation==="production") q.f.env.NODE_ENV="production";
    if (variation==="no opt-in") delete q.f.env.JOB_SEARCH_LOCAL_JOBICY_MOUNT;
    const grant={...q.grant,...(variation==="wrong-zone" ? {preflight:{...q.grant.preflight,timezone:"Pacific/Auckland"}}:{})};
    if (variation==="past" || variation==="expired") grant.expiresAt=Date.now()-1_000;
    if (variation==="non-loopback") grant.origin="http://public.invalid:3288";
    await q.within(async()=>{
      assert.deepEqual(plain(await q.getJobicyPilotVacancies()),off);
      assert.equal((await q.update.POST(q.post())).status,404);
      assert.equal((await q.details.GET(q.req(detail))).status,404);
    },grant);
    assert.deepEqual(q.f.tracker,[]);
  }
});

test("verified local snapshot may stay readable without a refresh flag, and partial binding mounts nothing",async()=>{
  const q=fixture();
  delete q.f.env.JOB_SEARCH_LOCAL_JOBICY_REFRESH;
  await q.within(async()=>{
    const view=await q.getJobicyPilotVacancies();
    assert.equal(view.snapshot.fence,"41"); assert.equal(view.allowDetails,true); assert.equal(view.allowRefresh,false);
    assert.equal((await q.update.POST(q.post())).status,404);
  });
  await q.within(async()=>{
    assert.deepEqual(plain(await q.getJobicyPilotVacancies()),off);
    assert.equal((await q.details.GET(q.req(detail))).status,404);
    assert.equal((await q.update.POST(q.post())).status,404);
  },{...q.grant,write:{}});
  assert(!q.f.tracker.includes("refresh"));
});
test("failed holder attestation blocks the writer before it can run",async()=>{
  const q=fixture();
  q.f.readRoleAttested=false;
  await q.within(async()=>{
    assert.equal((await q.update.POST(q.post())).status,404);
    assert(!q.f.tracker.includes("refresh"));
  });
});

test("actual mounted page calls the shared cache port instead of a provider or legacy real DB shortcut",()=>{
  const page=readFileSync(ref("src/app/vacancies/page.tsx"),"utf8");
  assert.match(page,/await getJobicyPilotVacancies\(\)/u);
  assert.match(page,/renderVacanciesPage\(props, pilot\.snapshot, pilot\.allowRefresh, pilot\.allowDetails\)/u);
  assert.doesNotMatch(page,/composeJobicyPilotRuntime|createJobicyTransport|withJobicyDisposableRequest/);
});
