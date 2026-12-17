import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const compile = path => ts.transpileModule(readFileSync(new URL("../" + path, import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const NEXT = "https://job-searches.vercel.app";
const request = new Request(NEXT + "/api/cron/automatic-sync");
const future = new Date(Date.now() + 3_600_000).toISOString();

function load(entry, imports, env = {}) {
  const exports = {};
  runInNewContext(compile(entry), { exports, process:{env}, URL, Headers, AbortSignal, Date,
    require(name) {
      assert.ok(Object.hasOwn(imports,name),`Unexpected dependency: ${name}`);
      return imports[name];
    },
    fetch() { assert.fail("No external calls"); },
  }, { filename:entry });
  return exports;
}
const clean = value => JSON.parse(JSON.stringify(value));
const results = load("src/server/connectors/external-source-stage3/jobicy-source-result.ts", {});
const wrapperPath = "src/server/services/jobicy-source-sync.ts";
const cronPath = "src/app/api/cron/automatic-sync/route.ts";

test("Settings and cron results describe the bounded cache, not provider or per-user write counts", () => {
  const { jobicySyncResult } = results;
  const decision = ({ attempt, reason = null, retryAt = null, retained = false }) => clean(jobicySyncResult({
    attempt, reason, retryAt, view: {
      freshness:retained?"stale":"unavailable", jobs:retained?[]:null, snapshotAt:null, fence:null,
    },
  }));
  for (const [attempt,reason,retained,outcome] of [
    ["complete",null,false,"updated"], ["partial","per-provider-source-data",true,"partial"],
    ["blocked","hourly_limit",true,"cached"], ["blocked","hourly_limit",false,"paused"],
    ["blocked","pending",false,"busy"], ["blocked","busy",true,"busy"], ["backoff","provider_throttle",false,"paused"],
    ["backoff","provider_throttle",true,"cached"], ["denied",null,false,"paused"],
    ["disabled",null,false,"paused"], ["interrupted","claim_unconfirmed",true,"failed"], ["outage",null,false,"failed"],
  ]) {
    assert.deepEqual(decision({attempt,reason,retryAt:future,retained}), {
      outcome,retryAt:attempt==="disabled"||attempt==="denied"?null:future,
    });
  }
  assert.deepEqual(decision({attempt:"aborted",retryAt:"garbage"}),{outcome:"failed",retryAt:null});
});

test("the server-only wrapper accepts no caller identity, and reuses the protected schedule only when opted in", async () => {
  const env={NODE_ENV:"production", JOBICY_MODE:"manual", JOBICY_READ_AUDIENCE:"signed-in"};
  const calls=[];
  const trustedIdentity=()=>assert.fail("fixture collector must not call identity directly");
  let authorized=false, configured=true, inWindow=true;
  const params=new Headers({host:new URL(NEXT).host,origin:NEXT});
  const wrapper=load(wrapperPath, {
    "server-only":{},
    "next/headers":{headers:async()=>params},
    "@/lib/auth/identity":{getCurrentIdentity:trustedIdentity},
    "../cron/automatic-sync-schedule":{
      isAutomaticSyncConfigured:()=>configured,isAutomaticSyncWindow:()=>inWindow,
    },
    "../cron/auth":{isCronAuthorized:req=>req===request&&authorized},
    "../connectors/external-source-stage3/jobicy-source-result":results,
    "../connectors/external-source-stage3/jobicy-hosted":{
      hostedJobicy(access,io,schedule){
        calls.push(["mount",Boolean(schedule)]);
        assert.equal(access.identity,trustedIdentity);assert.equal(io,undefined);
        return {
          sourceStatus(headers){assert.strictEqual(headers,params);return {canSync:true,freshness:"fresh",selectedCount:2,snapshotAt:future,retryAt:null};},
          requestSourceSync(headers){assert.strictEqual(headers,params);return {outcome:"updated",retryAt:null};},
          scheduledSourceSync(req){assert.strictEqual(req,request);assert.equal(schedule.authorize(req),true);return {outcome:"cached",retryAt:future};},
        };
      },
    },
  },env);
  assert.equal(await wrapper.requestScheduledJobicySourceSync(request),null);
  env.JOBICY_SYNC_AUDIENCE="signed-in";
  for (const setting of [[true,false,true],[true,true,false],[false,true,true]]) {
    [configured,inWindow,authorized]=setting;
    assert.equal(await wrapper.requestScheduledJobicySourceSync(request),null);
  }
  assert.deepEqual(calls,[]);
  configured=inWindow=authorized=true;
  assert.deepEqual(clean(await wrapper.requestScheduledJobicySourceSync(request)),{outcome:"cached",retryAt:future});
  assert.equal((await wrapper.readJobicySourceStatus()).selectedCount,2);
  assert.equal((await wrapper.requestJobicySourceSync()).outcome,"updated");
  assert.deepEqual(calls,[["mount",true],["mount",false],["mount",false]]);
  env.JOBICY_READ_AUDIENCE=undefined;
  assert.equal(await wrapper.readJobicySourceStatus(),null);
  assert.equal((await wrapper.requestJobicySourceSync()).outcome,"paused");
});

test("protected automatic route keeps native outcomes and adds only configured Jobicy result", async () => {
  let configured=false, authorized=false, inWindow=false, jobicy=null;
  const calls=[];
  const plan={douCategories:["Python"],djinniKeywords:["JavaScript"],robotaKeywords:["React Developer"]};
  const native = name => async options => {
    assert.deepEqual(clean(options), {triggerType:"cron", ...(name==="dou" ? {categories:plan.douCategories} : {keywords:name==="djinni"?plan.djinniKeywords:plan.robotaKeywords})});
    assert.equal(options.triggerType,"cron");calls.push(name);return {status:"success"};
  };
  const { GET }=load(cronPath,{
    "@/server/services/user-search-preferences-service":{resolveCronSearchPlan:async()=>plan},
    "next/server":{NextResponse:{json:Response.json}},
    "@/server/cron/auth":{isCronAuthorized:req=>req===request&&authorized},
    "@/server/cron/run-djinni-sync":{runDjinniSync:native("djinni")},
    "@/server/cron/run-dou-sync":{runDouSync:native("dou")},
    "@/server/cron/run-robota-sync":{runRobotaSync:native("robota")},
    "@/server/services/jobicy-source-sync":{requestScheduledJobicySourceSync:async(req)=>{
      assert.equal(req,request);calls.push("jobicy");return jobicy;
    }},
    "@/server/cron/automatic-sync-schedule":{
      AUTOMATIC_SYNC_TIMEZONE:"Europe/Kyiv",getAutomaticSyncTimes:()=>["09:00","12:00"],
      isAutomaticSyncConfigured:()=>configured,isAutomaticSyncWindow:()=>inWindow,
    },
  });
  assert.equal((await (await GET(request)).json()).status,"disabled");
  configured=true;
  assert.equal((await GET(request)).status,401);
  authorized=true;
  assert.equal((await (await GET(request)).json()).status,"skipped");
  assert.deepEqual(calls,[]);
  inWindow=true;
  const legacy=await GET(request);
  assert.equal(legacy.status,200);
  assert.deepEqual((await legacy.json()).items.map(x=>x.source),["dou","djinni","robota"]);
  assert.deepEqual(calls,["dou","djinni","robota","jobicy"]);
  jobicy={outcome:"cached",retryAt:future};
  const cached=await GET(request);
  assert.equal(cached.status,200);
  assert.deepEqual((await cached.json()).items.at(-1),{source:"jobicy",status:"success",result:jobicy});
  jobicy={outcome:"partial",retryAt:null};
  const partial=await GET(request);
  assert.equal(partial.status,207);
  assert.equal((await partial.json()).items.at(-1).status,"partial");
});

test("Settings derives the earliest retry from the shared attempt, not publication or a cached click", () => {
  const { jobicySourceTiming } = results;
  const now = Date.parse("2026-12-15T22:08:51Z");
  const time = ms => new Date(now + ms).toISOString();
  const started = time(-60_000);
  const latestAttempt = { at: started, outcome: "complete" };
  const read = { latestAttempt, fetchedAt: time(-55_000), cooldownActive: false, retryAt: null };
  const status = overrides => clean(jobicySourceTiming({ ...read, ...overrides }, now));
  assert.deepEqual(status({}), { latestAttempt, snapshotAt: read.fetchedAt, retryAt: time(3_540_000) });
  assert.equal(status({ cooldownActive: true, retryAt: time(20_000) }).retryAt, time(3_540_000));
  assert.equal(status({ cooldownActive: true, retryAt: time(7_200_000) }).retryAt, time(7_200_000));
  assert.equal(status({ cooldownActive: true, retryAt: null }).retryAt, null, "indefinite cooldown");
  assert.equal(status({ latestAttempt: { at: started, outcome: "interrupted" } }).retryAt, null);
  for (const offset of [-3_600_000, -8 * 3_600_000]) {
    assert.equal(status({ latestAttempt: { at: time(offset), outcome: "complete" } }).retryAt, null);
  }
  for (const at of [time(30_000), "bad date"]) {
    assert.equal(status({ latestAttempt: { at, outcome: "complete" } }).latestAttempt, null);
  }
  assert.equal(status({ latestAttempt: { at: started, outcome: "internal-error" } }).latestAttempt, null);
  assert.equal(status({ fetchedAt: time(-86_400_000) }).snapshotAt, null);
  assert.equal(status({ fetchedAt: time(1) }).snapshotAt, null);
});
