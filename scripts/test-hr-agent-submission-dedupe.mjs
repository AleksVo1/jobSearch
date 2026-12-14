// Synthetic HTTP handler + in-memory DB tests. There is no network fetch or live DB.
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const root=process.cwd();
const projectRequire=createRequire(path.join(root,"package.json")),ts=projectRequire("typescript");
const uu=n=>String(n).padStart(8,"0")+"-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const baseDate="2026-11-08T10:30:00.000Z", nextDate="2026-11-19T11:00:00.000Z";
const whoA="synth-A",whoB="synth-B", resumeId=uu(1);
const pdf={id:resumeId,fileName:"synthetic-resume.pdf",fileUrl:"https://fixtures.example.invalid/synthetic-resume.pdf",fileSizeBytes:4000,extractedText:"Synthetic QA candidate. Reviewed API responses in a checkout test suite."};
const dbRows={applications:[],vacancies:[],snapshots:[],resumeBuilderVersions:[],userVacancies:[],events:[]};
const table=name=>Object.assign({name},Object.fromEntries(["id","requestId","requestHash","ownerKey","contentHash","vacancyId","applicationId","documentId","snapshot","createdAt","kind","stage","occurredAt","recordedAt","responseStatus","applicationDate","responseDate","notes","vacancyUrl","source","externalId"].map(key=>[key,{key,table:name}])));
const schema={applications:table("applications"),vacancies:table("vacancies"),applicationSubmissionSnapshots:table("snapshots"),resumeBuilderVersions:table("resumeBuilderVersions"),userVacancies:table("userVacancies"),applicationPipelineEvents:table("events")};
let sequence=4200, owner=whoA;
function reset(){for(const key of Object.keys(dbRows)) dbRows[key].length=0;owner=whoA;}
const columnValue = (row, column) => row[column.table]?.[column.key];
function matches(row, condition) {
  if (!condition) return true;
  if (Array.isArray(condition)) return condition.every(item => matches(row, item));
  const right = condition.value && typeof condition.value === "object" && "table" in condition.value
    ? columnValue(row, condition.value) : condition.value;
  return columnValue(row, condition.column) === right;
}
const db={
  select(fields) {
    let target, condition, max = Infinity;
    const joins = [];
    const chain = {
      from(table) { target = table.name; return chain; },
      innerJoin(table, on) { joins.push({ table: table.name, on }); return chain; },
      where(filter) { condition = filter; return chain; },
      limit(value) { max = value; return chain; },
      for() { return chain; },
      orderBy() { return chain; },
      then(resolve, reject) {
        let rows = dbRows[target].map(row => ({ [target]: row }));
        for (const { table, on } of joins) {
          rows = rows.flatMap(row => dbRows[table].map(record => ({ ...row, [table]: record })).filter(row => matches(row, on)));
        }
        const found = rows.filter(row => matches(row, condition)).slice(0, max).map(row => structuredClone(
          fields ? Object.fromEntries(Object.entries(fields).map(([name, column]) => [name, columnValue(row, column)])) : row[target],
        ));
        return Promise.resolve(found).then(resolve, reject);
      },
    };
    return chain;
  },
  insert(t){let value,hit;const add=()=>{if(!hit){hit=structuredClone({id:uu(sequence++),createdAt:new Date(baseDate),recordedAt:new Date(baseDate),...value});dbRows[t.name].push(hit);}return [structuredClone(hit)];};return{values(v){value=v;return this;},onConflictDoNothing(){return this;},returning(){return Promise.resolve().then(add);},then(resolve,reject){return Promise.resolve().then(add).then(resolve,reject);}};},
  execute:async()=>[],
  async transaction(fn){const before=structuredClone(dbRows);try{return await fn(db);}catch(e){for(const key of Object.keys(dbRows))dbRows[key]=before[key];throw e;}},
};
const databaseMocks=new Map([
  ["drizzle-orm",{and:(...args)=>args,eq:(column,value)=>({column,value}),sql:(strings,...values)=>({strings,values}),desc:col=>col,asc:col=>col,inArray:()=>{throw Error("Not used by fixture");}}],
  ["next/server",{NextResponse:{json:(body,init)=>Response.json(body,init)}}],
  ["next/cache",{revalidatePath(){}}],
]);
const localMocks=new Map([
  ["src/lib/auth/identity.ts",{resolveOwnerKey:async value=>value??owner,getCurrentIdentity:async()=>({authenticated:true,ownerKey:owner,anonymousOwnerKey:null,user:null})}],
  ["src/lib/db/schema.ts",schema],
  ["src/lib/db.ts",{getDb:()=>db}],
  ["src/server/services/resume-service.ts",{getResumeById:async id=>id===resumeId?pdf:null,ensureResumeExtractedText:async()=>{throw Error("Unexpected PDF read");}}],
  ["src/server/services/resume-builder-service.ts",{getResumeBuilderDocumentById:async()=>null}],
  ["src/server/services/application-service.ts",{ensureApplicationsSchema:async()=>{}}],
  ["src/server/services/vacancy-query-service.ts",{getVacancyById:async id=>structuredClone(dbRows.vacancies.find(row=>row.id===id)??null)}],
]);
const cached=new Map(),source=file=>fs.readFileSync(path.join(root,file),"utf8");
function compile(file){
  if(localMocks.has(file))return localMocks.get(file);
  if(cached.has(file))return cached.get(file);
  const mod={exports:{}};cached.set(file,mod.exports);
  const code=ts.transpileModule(source(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  function dep(id){
    if(databaseMocks.has(id))return databaseMocks.get(id);
    if(id==="zod"||id==="node:crypto")return projectRequire(id);
    const target=id.startsWith("@/")?"src/"+id.slice(2)+".ts":id.startsWith(".")?path.posix.normalize(path.posix.join(path.posix.dirname(file),id+".ts")):null;
    if(target)return compile(target);
    throw new Error("Blocked fixture dependency: "+id+" in "+file);
  }
  vm.runInNewContext(code,{module:mod,exports:mod.exports,require:dep,Request,Response,URL,TextDecoder,Date,Set,Map,console,Error,structuredClone},{filename:file});
  return mod.exports;
}
const appFile="src/app/api/hr-agent/submissions";
const archive=compile("src/server/services/hr-agent-submission-service.ts");
const external=(overrides={})=>({externalVacancy:{title:"QA Engineer",companyName:"Fixture Labs",description:"Validate checkout and document release changes using synthetic test data.",url:"https://fixtures.example.invalid/jobs/842",...overrides},resumeId,language:"uk"});
const existingId=uu(2);
const selected=()=>({selectedVacancyId:existingId,resumeId,language:"uk"});
function seedPosting(vacancy=external().externalVacancy){dbRows.vacancies.push({id:existingId,title:vacancy.title,companyName:vacancy.companyName,description:vacancy.description,vacancyUrl:vacancy.url,source:"fixture-provider",externalId:"team-a:842",sourcePayload:{}});}
const request=async (suffix,body)=>{
  const route=compile(appFile+suffix+"/route.ts");
  const response=await route.POST(new Request("https://fixtures.example.invalid/api/hr-agent/submissions"+suffix,{method:"POST",body:JSON.stringify(body)}));
  return {http:response.status,...await response.json()};
};
async function loadSelection(selection){
  const result=await request("/context",selection);
  assert.equal(result.http,200,JSON.stringify(result));
  return result.context;
}
function capturePayload(selection,review,overrides={}){return {...selection,reviewHash:review.reviewHash,requestId:uu(sequence++),sentAt:baseDate,confirmed:true,answers:[],...overrides};}
async function capture(selection,overrides={}){return request("",capturePayload(selection,await loadSelection(selection),overrides));}
const count=()=>({jobs:dbRows.vacancies.length,applications:dbRows.applications.length,snapshots:dbRows.snapshots.length,createdEvents:dbRows.events.filter(e=>e.kind==="created").length});
const pair=(first,second)=>({...count(),http:[first.http,second.http],sameApplication:first.snapshot?.applicationId===second.snapshot?.applicationId,sameSnapshot:first.snapshot?.id===second.snapshot?.id});
const results=[];
async function run(label, check) {
  reset();
  try { await check(); results.push(true); console.log("PASS", label); }
  catch (error) { results.push(false); console.error("FAIL", label, error.message); }
}


const postingUrl = external().externalVacancy.url;
const revisedDescription = "Validate checkout and document release changes using synthetic test data. Listing clarification.";
const secondAnswer = { question: "What changed?", answer: "I verified the checkout after the corrected release." };

function expectPair(first, second, { applications, jobs, snapshots, sameApplication, sameSnapshot }) {
  const actual = pair(first, second);
  assert.deepEqual(actual, { applications, jobs, snapshots, createdEvents: applications, http: [200, 200], sameApplication, sameSnapshot });
}

await run("Edited posting and UTM-only link keep the previously archived attempt", async () => {
  const first = await capture(external({ url: postingUrl + "?utm_source=old" }));
  assert.equal(first.http, 200);
  const originalSnapshot = structuredClone(dbRows.snapshots[0]);
  const second = await capture(external({ description: revisedDescription, url: postingUrl + "?utm_medium=mail" }));
  expectPair(first, second, { applications: 1, jobs: 1, snapshots: 1, sameApplication: true, sameSnapshot: true });
  assert.equal(second.replayed, true);
  assert.deepEqual(dbRows.snapshots[0], originalSnapshot);
});
await run("Exact known posting edited without UTM keeps the original application and attempt", async () => {
  const first = await capture(external());
  const second = await capture(external({ description: revisedDescription }));
  expectPair(first, second, { applications: 1, jobs: 1, snapshots: 1, sameApplication: true, sameSnapshot: true });
});
await run("Saved → pasted same posting shares the application and attempt", async () => {
  seedPosting();
  const first = await capture(selected());
  const second = await capture(external({ url: postingUrl + "?utm_source=reader" }));
  expectPair(first, second, { applications: 1, jobs: 1, snapshots: 1, sameApplication: true, sameSnapshot: true });
});
await run("Pasted → saved same posting shares the previously tracked application", async () => {
  seedPosting();
  const first = await capture(external());
  const second = await capture(selected());
  expectPair(first, second, { applications: 1, jobs: 2, snapshots: 1, sameApplication: true, sameSnapshot: true });
});
await run("A distinct date archives a new attempt without touching the original or tracker state", async () => {
  const first = await capture(external());
  dbRows.applications[0].responseStatus = "interview_scheduled";
  dbRows.applications[0].notes = "Original synthetic notes.";
  const originalApp = structuredClone(dbRows.applications[0]);
  const originalSnapshot = structuredClone(dbRows.snapshots[0]);
  const second = await capture(external({ description: revisedDescription, url: postingUrl + "?utm_source=reader" }), { sentAt: nextDate });
  expectPair(first, second, { applications: 1, jobs: 1, snapshots: 2, sameApplication: true, sameSnapshot: false });
  assert.deepEqual(dbRows.applications[0], originalApp);
  assert.deepEqual(dbRows.snapshots[0], originalSnapshot);
  assert.equal(second.snapshot.vacancy.description, revisedDescription);
  assert.equal(second.snapshot.vacancy.url, postingUrl + "?utm_source=reader");
});
await run("Different final answers remain separate archive entries at the same time", async () => {
  const first = await capture(external());
  const second = await capture(external({ description: revisedDescription }), { answers: [secondAnswer] });
  expectPair(first, second, { applications: 1, jobs: 1, snapshots: 2, sameApplication: true, sameSnapshot: false });
  assert.deepEqual(second.snapshot.answers, [secondAnswer]);
});
await run("Duplicate idempotency payload does not reduce strict request ID conflict", async () => {
  const selection = external();
  const payload = capturePayload(selection, await loadSelection(selection));
  const first = await request("", payload);
  assert.equal(first.http, 200);
  const failed = await request("", { ...payload, answers: [secondAnswer] });
  assert.equal(failed.http, 409);
  assert.equal(failed.code, "conflict");
  assert.equal(dbRows.snapshots.length, 1);
});
for (const [label, first, second] of [
  ["different posting paths", postingUrl, postingUrl.replace("842", "843")],
  ["different ATS tenants", postingUrl, postingUrl.replace("fixtures.", "other.")],
  ["meaningful requisition query", postingUrl + "?requisition=842", postingUrl + "?requisition=843"],
  ["meaningful gh_jid", postingUrl + "?gh_jid=842", postingUrl + "?gh_jid=843"],
  ["unknown query remains significant", postingUrl + "?tenant=demo", postingUrl + "?tenant=other"],
  ["hash routes are preserved", postingUrl + "#/jobs/842", postingUrl + "#/jobs/843"],
  ["case-sensitive paths", postingUrl, postingUrl.replace("/jobs/", "/JOBS/")],
  ["same generic careers page", "https://fixtures.example.invalid/careers", "https://fixtures.example.invalid/careers"],
  ["a generic intake page with a job filter", "https://fixtures.example.invalid/careers?jobId=842", "https://fixtures.example.invalid/careers?jobId=842"],
  ["no confirmed posting URL", undefined, undefined],
]) {
  await run(label + " do not merge", async () => {
    const left = await capture(external({ url: first }));
    const right = await capture(external({ url: second, description: revisedDescription }));
    expectPair(left, right, { applications: 2, jobs: 2, snapshots: 2, sameApplication: false, sameSnapshot: false });
  });
}
await run("Explicit requisition query on a job detail route identifies the posting", async () => {
  const url = "https://fixtures.example.invalid/job?requisition=842";
  const first = await capture(external({ url }));
  const second = await capture(external({ url: url + "&utm_campaign=summer", description: revisedDescription }));
  expectPair(first, second, { applications: 1, jobs: 1, snapshots: 1, sameApplication: true, sameSnapshot: true });
});
await run("Identical URLs stay isolated for different owners", async () => {
  const first = await capture(external());
  owner = whoB;
  const second = await capture(external({ description: revisedDescription }));
  expectPair(first, second, { applications: 2, jobs: 2, snapshots: 2, sameApplication: false, sameSnapshot: false });
  await assert.rejects(() => archive.listHrSubmissionSnapshots(first.snapshot.applicationId), error => error.code === "not_found");
});
await run("Ambiguous existing applications for one URL are not merged or multiplied", async () => {
  const seed = external().externalVacancy;
  for (const index of [20, 21]) {
    dbRows.vacancies.push({ id: uu(index), ...seed, vacancyUrl: seed.url, source: "manual" });
    dbRows.applications.push({ id: uu(index + 10), vacancyId: uu(index), ownerKey: whoA });
  }
  const before = structuredClone(dbRows);
  const result = await capture(external());
  assert.equal(result.http, 409);
  assert.deepEqual(dbRows, before);
});
const passed = results.filter(Boolean).length;
console.log(`Submissions dedupe: ${passed}/${results.length} synthetic checks passed.`);
process.exitCode = passed === results.length ? 0 : 1;
