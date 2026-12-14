import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
const require=createRequire(import.meta.url),mocks={};
function load(path){const mod={exports:{}};const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;vm.runInNewContext(code,{module:mod,exports:mod.exports,require:id=>Object.hasOwn(mocks,id)?mocks[id]:require(id),console,Date,Map,Set,Error,URL,Request,Response,TextDecoder});return mod.exports;}
mocks["@/lib/db/errors"]=load("../src/lib/db/errors.ts");
const constants=load("../src/features/applications/constants.ts");mocks["./constants"]=constants;mocks["@/features/applications/constants"]=constants;
const domain=load("../src/features/applications/pipeline.ts");mocks["@/features/applications/pipeline"]=domain;
const { buildApplicationProgress } = load("../src/features/applications/progress.ts");
const uuid=n=>`${String(n).padStart(8,"0")}-1111-4111-8111-111111111111`;
const now=new Date("2026-11-02T15:00:00.000Z"),applied="2026-10-01T12:00:00.000Z";
const app=(n,status="no_response")=>({id:uuid(n),applicationDate:applied,responseStatus:status});
let fixtureEventSequence = 100;
const evt=(n,kind,stage,date="2026-10-02T12:00:00.000Z",status="no_response")=>({id:uuid(fixtureEventSequence++),applicationId:uuid(n),kind,stage,fromStatus:null,toStatus:status,occurredAt:date,recordedAt:date});
const legacy=domain.buildApplicationPipelineDiagnostics([app(1,"offer"),app(2,"interview_scheduled"),app(3,"screening")],[],now);
assert.equal(legacy.totals.eligible,0);assert.equal(legacy.totals.legacyExcluded,3);assert.equal(legacy.transitions[0].rate,null);assert.equal(legacy.observed.technical,0);
const history=[evt(1,"created","applied",applied),evt(1,"milestone","offer")];
const partial=domain.buildApplicationPipelineDiagnostics([app(1,"offer")],history,now);assert.equal(partial.observed.offer,1);assert.equal(partial.observed.screening,0);assert.equal(partial.transitions[1].rate,null);assert.equal(partial.transitions[2].rate,null);
const ordered=domain.buildApplicationPipelineDiagnostics([app(1),app(2)],[evt(1,"created","applied",applied),evt(2,"created","applied",applied),evt(1,"milestone","screening","2026-10-03T12:00:00.000Z"),evt(1,"milestone","technical","2026-10-02T12:00:00.000Z"),evt(1,"milestone","offer","2026-10-04T12:00:00.000Z")],now);
assert.equal(ordered.transitions[0].rate,50);assert.equal(ordered.transitions[1].toCount,0,"A technical event before screening does not prove this transition");assert.equal(ordered.transitions[2].rate,100);
const many=Array.from({length:15},(_,n)=>app(n+1));const starts=many.map((_,n)=>evt(n+1,"created","applied",applied));
assert.equal(domain.buildApplicationPipelineDiagnostics(many,starts,now).advice,"low_screening");
assert.equal(domain.buildApplicationPipelineDiagnostics(many,[...starts,evt(1,"milestone","screening")],now).advice,"review_transitions");
assert.equal(domain.buildApplicationPipelineDiagnostics(many.map(x=>({...x,applicationDate:"2026-11-01T00:00:00Z"})),starts,now).advice,"review_transitions");
const borderline=Array.from({length:21},(_,n)=>app(n+1));const borderlineEvents=borderline.map((_,n)=>evt(n+1,"created","applied",applied));const borderlineDiag=domain.buildApplicationPipelineDiagnostics(borderline,[...borderlineEvents,evt(1,"milestone","screening")],now);assert.equal(borderlineDiag.matured.rate,4.76);assert.equal(borderlineDiag.advice,"low_screening","Rounding must not hide a fraction below the internal 5% threshold");
const futureApp=domain.buildApplicationPipelineDiagnostics([{...app(1),applicationDate:"2026-11-03T12:00:00Z"}],history,now);assert.equal(futureApp.totals.invalidDatesExcluded,1);assert.equal(futureApp.totals.eligible,0);assert.equal(futureApp.transitions[0].rate,null);
const withdrawn=domain.buildApplicationPipelineDiagnostics([app(1,"withdrawn")],history,now);assert.equal(withdrawn.totals.withdrawnExcluded,1);assert.equal(withdrawn.observed.offer,0);

const triples = diagnostics => Array.from(diagnostics.transitions, item => [item.fromCount, item.toCount, item.rate]);
const zeroMilestones = { screening: 0, technical: 0, test_task: 0, offer: 0 };
for (const status of ["screening", "interview_scheduled", "test_task", "offer"]) {
  const statusHistory = [
    evt(1, "created", "applied", applied, status),
    evt(1, "status", null, undefined, status),
  ];
  const statusOnly = domain.buildApplicationPipelineDiagnostics([app(1, status)], statusHistory, now);
  assert.deepEqual({ ...statusOnly.observed }, zeroMilestones, `${status} is not a completed milestone`);
  assert.deepEqual({ ...statusOnly.cohortObserved }, zeroMilestones);
  assert.deepEqual(triples(statusOnly), [[1, 0, 0], [0, 0, null], [0, 0, null]]);
  assert.equal(statusOnly.matured.screenings, 0);
  assert.deepEqual({ ...statusOnly.statusSignals }, {
    screenInProgress: Number(status === "screening"),
    interviewInvitations: Number(status === "interview_scheduled"),
    testTaskStatus: Number(status === "test_task"),
    offerStatus: Number(status === "offer"),
  });
}
const formerlyInvited = domain.buildApplicationPipelineDiagnostics([app(1, "rejected")], [
  evt(1, "created", "applied", applied, "screening"),
  evt(1, "status", null, undefined, "interview_scheduled"),
  evt(1, "status", null, "2026-10-04T12:00:00.000Z", "rejected"),
], now);
assert.equal(formerlyInvited.statusSignals.interviewInvitations, 0, "Status signals describe current status, not historical transitions");
assert.equal(formerlyInvited.statusSignals.screenInProgress, 0);

// An invitation or a task remains in the filtered history even when the
// application moves to another status. This must not change the funnel above.
const archivedApps = [app(1, "rejected"), app(2, "offer")];
const archivedEvents = [
  evt(1, "created", "applied", applied, "interview_scheduled"),
  evt(1, "status", null, undefined, "test_task"),
  evt(1, "status", null, undefined, "rejected"),
  evt(2, "baseline", null, undefined, "test_task"),
  evt(2, "status", null, undefined, "offer"),
  evt(3, "milestone", "technical"), // filtered-out application
];
const summary = (apps, events) => ({ ...buildApplicationProgress(apps, events, now).counts });
const expected = (interviews, completedInterviews, testTasks, completedTestTasks, completedScreenings = 0) =>
  ({ interviews, completedInterviews, testTasks, completedTestTasks, completedScreenings });
assert.deepEqual(summary(archivedApps, archivedEvents), expected(1, 0, 2, 0));
assert.deepEqual(summary([archivedApps[1]], archivedEvents), expected(0, 0, 1, 0));
const completed = [...archivedEvents, evt(1, "milestone", "technical"), evt(1, "milestone", "test_task")];
assert.deepEqual(summary(archivedApps, [...completed, ...completed].reverse()), expected(1, 1, 2, 1));
assert.deepEqual(summary([app(1, "withdrawn")], completed), expected(1, 1, 1, 1));
assert.deepEqual(summary([app(1, "interview_scheduled"), app(2, "test_task")], []), expected(1, 0, 1, 0));
assert.deepEqual(summary([app(1, "screening"), app(2, "offer")], []), expected(0, 0, 0, 0));
assert.deepEqual(summary([app(1, "offer")], [
  { ...evt(1, "status", null, undefined, "offer"), fromStatus: "interview_scheduled" },
]), expected(1, 0, 0, 0));
assert.deepEqual(summary([app(1)], [
  evt(1, "milestone", "technical"), evt(1, "milestone", "test_task"),
]), expected(1, 1, 1, 1));
assert.deepEqual(summary([{ ...app(1), applicationDate: "2026-10-03T00:00:00Z" }], [
  evt(1, "created", "applied", applied, "interview_scheduled"),
  evt(1, "milestone", "technical"), // before corrected application date
  evt(1, "milestone", "test_task", "not-a-date"),
  evt(1, "status", null, "2027-01-01T00:00:00Z", "test_task"),
]), expected(1, 0, 0, 0));
assert.deepEqual(summary(Array.from({ length: 502 }, (_, i) => app(i + 1)), [
  evt(501, "status", null, undefined, "interview_scheduled"),
  evt(502, "status", null, undefined, "test_task"),
]), expected(1, 0, 1, 0), "Do not limit history to the visible page or an arbitrary row cap");
assert.deepEqual(summary([], archivedEvents), expected(0, 0, 0, 0));

// A recorded HR screening is evidence of a conversation. A screening
// status, generic invitation, or note is not a completed HR or technical call.
const interviewer = { ...app(1, "rejected"), notes: "HR and technical completed" };
const taskOnly = app(2, "offer");
const screening = evt(1, "milestone", "screening");
const sameAppTechnical = evt(1, "milestone", "technical", "2026-10-03T12:00:00Z");
const assigned = evt(2, "status", null, undefined, "test_task");
assert.deepEqual(summary([interviewer, taskOnly], [assigned]), expected(0, 0, 1, 0));
assert.deepEqual(summary([interviewer, taskOnly], [assigned, screening]), expected(1, 0, 1, 0, 1));
assert.deepEqual(summary([interviewer, taskOnly], [
  assigned, screening, screening, sameAppTechnical, sameAppTechnical,
]), expected(1, 1, 1, 0, 1));
assert.deepEqual(summary([interviewer, taskOnly], [
  assigned, evt(1, "status", null, undefined, "screening"),
]), expected(0, 0, 1, 0));
assert.deepEqual(summary([interviewer, taskOnly], [
  assigned, evt(1, "status", null, undefined, "interview_scheduled"),
]), expected(1, 0, 1, 0));
assert.deepEqual(summary([interviewer, taskOnly], [
  assigned, evt(1, "milestone", "screening", applied), evt(1, "milestone", "technical", "2026-09-30T12:00:00Z"),
]), expected(1, 0, 1, 0, 1));
assert.deepEqual(summary([taskOnly], [assigned, screening, sameAppTechnical]), expected(0, 0, 1, 0));

const cohort = [app(1, "screening"), app(2, "interview_scheduled"), app(3, "offer")];
const screeningB = evt(2, "milestone", "screening");
const explicitHistory = [
  ...cohort.map((_, i) => evt(i + 1, "created", "applied", applied)),
  evt(1, "status", null, undefined, "screening"),
  evt(2, "status", null, "2026-10-03T12:00:00.000Z", "interview_scheduled"),
  screeningB,
  screeningB,
  evt(2, "milestone", "screening", "2026-10-06T12:00:00.000Z"),
  evt(3, "milestone", "screening"),
  evt(3, "milestone", "technical", "2026-10-03T12:00:00.000Z"),
  evt(3, "milestone", "test_task", "2026-10-04T12:00:00.000Z"),
  evt(3, "milestone", "offer", "2026-10-05T12:00:00.000Z"),
];
const diagnosed = domain.buildApplicationPipelineDiagnostics(cohort, explicitHistory, now);
assert.deepEqual(triples(diagnosed), [[3, 2, 66.67], [2, 1, 50], [1, 1, 100]]);
assert.deepEqual({ ...diagnosed.observed }, { screening: 2, technical: 1, test_task: 1, offer: 1 });
assert.deepEqual({ ...diagnosed.matured }, { applications: 3, screenings: 2, rate: 66.67 });
assert.deepEqual(triples(domain.buildApplicationPipelineDiagnostics(cohort, [...explicitHistory].reverse(), now)), triples(diagnosed));

const correctedDate = "2026-10-03T12:00:00.000Z";
const corrected = { ...app(1), applicationDate: correctedDate };
const bounded = domain.buildApplicationPipelineDiagnostics(
  [
    corrected,
    app(2, "offer"), // Legacy: explicit milestones can be observed but not used for conversion.
    app(3, "withdrawn"),
    { ...app(4, "screening"), applicationDate: "not-a-date" },
    { ...app(5, "interview_scheduled"), applicationDate: "2026-11-03T12:00:00.000Z" },
    app(6), // Future / invalid created event cannot establish cohort membership.
    app(7), // A later repeat can establish an otherwise out-of-order transition.
  ],
  [
    evt(1, "created", "applied", applied),
    evt(1, "milestone", "screening", "2026-10-02T12:00:00.000Z"),
    { ...evt(1, "milestone", "screening", correctedDate), recordedAt: now.toISOString() },
    evt(1, "milestone", "technical", correctedDate),
    evt(1, "milestone", "test_task", "not-a-date"),
    evt(1, "milestone", "offer", now.toISOString()),
    evt(2, "milestone", "offer"),
    evt(3, "created", "applied", applied),
    evt(3, "milestone", "screening"),
    evt(4, "created", "applied", applied),
    evt(4, "milestone", "screening"),
    evt(5, "created", "applied", applied),
    evt(5, "milestone", "screening"),
    evt(6, "created", "applied", "2026-11-03T12:00:00.000Z"),
    evt(6, "created", "applied", "not-a-date"),
    evt(6, "milestone", "technical", "2026-11-02T15:00:00.001Z"),
    evt(7, "created", "applied", applied),
    evt(7, "milestone", "technical"),
    evt(7, "milestone", "technical", "2026-10-05T12:00:00.000Z"),
    evt(7, "milestone", "screening", correctedDate),
  ],
  now,
);
assert.deepEqual({ ...bounded.totals }, { applications: 7, eligible: 2, legacyExcluded: 2, withdrawnExcluded: 1, invalidDatesExcluded: 2 });
assert.deepEqual({ ...bounded.observed }, { screening: 2, technical: 2, test_task: 0, offer: 2 });
assert.deepEqual({ ...bounded.cohortObserved }, { screening: 2, technical: 2, test_task: 0, offer: 1 });
assert.deepEqual(triples(bounded), [[2, 2, 100], [2, 2, 100], [2, 1, 50]], "The cohort uses occurredAt, inclusive bounds and ordered pairs");
assert.deepEqual({ ...bounded.statusSignals }, { screenInProgress: 0, interviewInvitations: 0, testTaskStatus: 0, offerStatus: 1 });
const maturityBoundary = domain.buildApplicationPipelineDiagnostics([
  { ...app(1), applicationDate: "2026-10-26T15:00:00.000Z" },
  { ...app(2), applicationDate: "2026-10-26T15:00:00.001Z" },
], [
  evt(1, "created", "applied", applied),
  evt(2, "created", "applied", applied),
  evt(2, "milestone", "screening", now.toISOString()),
], now);
assert.deepEqual({ ...maturityBoundary.matured }, { applications: 1, screenings: 0, rate: 0 }, "A newer cohort's confirmed screening cannot enter the mature numerator");
const statusOnlyMature = domain.buildApplicationPipelineDiagnostics(
  many.map(item => ({ ...item, responseStatus: "screening" })),
  [...starts, ...many.map((_, i) => evt(i + 1, "status", null, undefined, "screening"))],
  now,
);
assert.equal(statusOnlyMature.advice, "low_screening");
assert.equal(statusOnlyMature.matured.screenings, 0);
assert.equal(statusOnlyMature.statusSignals.screenInProgress, 15);

assert(!domain.applicationMilestoneInputSchema.safeParse({requestId:uuid(1),stage:"technical",occurredAt:applied,confirmed:false}).success);
const receiptExpected = { applicationId: uuid(1), stage: "screening", occurredAt: "2026-10-02T12:00:42.000Z" };
const receipt = { id: uuid(2), kind: "milestone", ...receiptExpected, recordedAt: now.toISOString(), fromStatus: "screening", toStatus: "screening" };
assert(domain.isMatchingApplicationMilestoneReceipt(receipt, receiptExpected));
for (const wrong of [
  null, { ...receipt, id: undefined }, { ...receipt, id: "not-an-id" }, { ...receipt, recordedAt: undefined },
  { ...receipt, recordedAt: "unknown" }, { ...receipt, occurredAt: undefined },
  { ...receipt, occurredAt: "2026-10-02T12:00:43.000Z" }, { ...receipt, applicationId: uuid(3) },
  { ...receipt, stage: "technical" }, { ...receipt, kind: "status" },
]) assert(!domain.isMatchingApplicationMilestoneReceipt(wrong, receiptExpected));

let apps=[],events=[],saved=[],next=1000,failDDL=true,failEvent=false,ddl=0,exists=true,failQueries=false,locks=[];
const table=name=>Object.assign({name},Object.fromEntries(["id","ownerKey","vacancyId","applicationDate","responseStatus","responseDate","notes","createdAt","updatedAt","applicationId","kind","stage","fromStatus","toStatus","requestId","occurredAt","recordedAt"].map(key=>[key,{table:name,key}])));
const tables={applications:table("apps"),applicationPipelineEvents:table("events"),savedVacancies:table("saved"),vacancies:table("vacancies")};mocks["@/lib/db/schema"]=tables;
mocks["drizzle-orm"]={and:(...v)=>v,eq:(column,value)=>({column,value}),asc:v=>v,desc:v=>v,inArray:(column,value)=>({column,value,in:true}),sql:(strings,...values)=>({strings,values})};
const rows=name=>name==="apps"?apps:name==="events"?events:saved;
const matches=(row,condition)=>!condition?true:Array.isArray(condition)?condition.every(x=>matches(row,x)):condition.in?condition.value.includes(row[condition.column.key]):row[condition.column.key]===condition.value;
function select(fields){let source,condition,limit=Infinity;const chain={from(value){source=value.name;return chain;},where(value){condition=value;return chain;},limit(value){limit=value;return chain;},for(){return chain;},orderBy(){return chain;},then(resolve,reject){if(failQueries)return Promise.reject(Error("PRIVATE_DB_ERROR")).then(resolve,reject);let result=rows(source).filter(row=>matches(row,condition)).slice(0,limit).map(row=>structuredClone(row));if(fields)result=result.map(row=>Object.fromEntries(Object.entries(fields).map(([key,col])=>[key,row[col.key]])));return Promise.resolve(result).then(resolve,reject);}};return chain;}
function insert(target){let input,done,result;const run=()=>{if(done)return result;if(target.name==="events"&&failEvent)throw Error("PRIVATE_HISTORY_FAILURE");done=true;const values=Array.isArray(input)?input:[input];result=values.map(value=>{const row={id:uuid(next++),ownerKey:"default",createdAt:new Date(),updatedAt:new Date(),requestId:null,fromStatus:null,toStatus:null,stage:null,recordedAt:new Date(),...value};rows(target.name).push(row);return row;});return result;};const chain={values(value){input=value;return chain;},onConflictDoNothing(){return chain;},returning(){return Promise.resolve().then(run);},then(resolve,reject){return Promise.resolve().then(run).then(resolve,reject);}};return chain;}
function update(target){let values,condition;const run=()=>{const result=rows(target.name).filter(row=>matches(row,condition));result.forEach(row=>Object.assign(row,values));return result;};const chain={set(value){values=value;return chain;},where(value){condition=value;return chain;},returning(){return Promise.resolve().then(run);},then(resolve,reject){return Promise.resolve().then(run).then(resolve,reject);}};return chain;}
let queue=Promise.resolve();
const db={select,insert,update,delete(target){return{where(condition){if(target.name==="apps"){const removed=apps.filter(x=>matches(x,condition));apps=apps.filter(x=>!matches(x,condition));events=events.filter(x=>!removed.some(a=>a.id===x.applicationId));}else if(target.name==="saved")saved=saved.filter(x=>!matches(x,condition));return Promise.resolve();}};},async execute(query){const text=query.strings.join("?");if(failQueries)throw Error("PRIVATE_DB_ERROR");if(text.includes("to_regclass"))return[{existing:text.includes("saved_vacancies")?"saved_vacancies":exists?"applications":null}];if(text.includes("CREATE")){ddl++;if(failDDL){failDDL=false;throw Error("PRIVATE_DDL_ERROR");}if(text.includes('CREATE TABLE IF NOT EXISTS "applications"'))exists=true;return[];}if(text.includes("advisory")){locks.push(query.values[0]);return[];}if(text.includes('INSERT INTO "applications"')){for(const s of saved)if(!apps.some(a=>a.ownerKey===s.ownerKey&&a.vacancyId===s.vacancyId))apps.push({...s,applicationDate:s.createdAt,responseStatus:"no_response",responseDate:null,notes:null,updatedAt:s.createdAt});return[];}throw Error("Unexpected SQL "+text);},transaction(fn){const run=queue.then(async()=>{const snapshot=structuredClone({apps,events,saved});try{return await fn(db);}catch(error){apps=snapshot.apps;events=snapshot.events;saved=snapshot.saved;throw error;}});queue=run.catch(()=>{});return run;}};
mocks["@/lib/db"]={getDb:()=>db};
mocks["@/lib/auth/identity"]={resolveOwnerKey:async(ownerKey)=>ownerKey??"default",getCurrentIdentity:async()=>({authenticated:false,ownerKey:"default"})};
const historyService=load("../src/server/services/application-history-service.ts");mocks["@/server/services/application-history-service"]=historyService;
await assert.rejects(()=>historyService.ensureApplicationHistorySchema());await historyService.ensureApplicationHistorySchema();const ddlAfter=ddl;await historyService.ensureApplicationHistorySchema();assert.equal(ddl,ddlAfter,"Schema reused after a failed attempt is retried successfully");
const service=load("../src/server/services/application-service.ts");mocks["@/server/services/application-service"]=service;
const input={vacancyId:uuid(1),applicationDate:new Date(applied),responseStatus:"no_response",notes:"Initial notes"};
const created=await service.upsertApplication(input);assert.equal(events.length,1);assert.equal(events[0].kind,"created");assert.equal(events[0].stage,"applied");
await service.upsertApplication(input);assert.equal(events.length,1,"Identical status saves do not duplicate history");
await service.upsertApplication({...input,responseStatus:"screening"});assert.equal(events.at(-1).kind,"status");assert.equal(events.at(-1).fromStatus,"no_response");assert.equal(events.at(-1).toStatus,"screening");assert.equal(events.at(-1).stage,null,"An in-progress screening does not claim the conversation is complete");
const original=structuredClone(apps[0]);await service.upsertApplication({...input,applicationDate:new Date("2026-10-22"),notes:"overwrite",preserveExisting:true});assert.deepEqual(apps[0],original);
const legacyRow={...original,id:uuid(50),vacancyId:uuid(50),responseStatus:"rejected"};apps.push(legacyRow);await service.upsertApplication({...input,vacancyId:uuid(50),preserveExisting:true});assert.equal(events.find(e=>e.applicationId===uuid(50)).kind,"baseline");assert.equal(events.find(e=>e.applicationId===uuid(50)).stage,null);
const countBefore=apps.length,eventCount=events.length;failEvent=true;await assert.rejects(()=>service.upsertApplication({...input,vacancyId:uuid(2)}));assert.equal(apps.length,countBefore);assert.equal(events.length,eventCount,"Failed history write rolls back application creation");failEvent=false;
const milestone={requestId:uuid(70),stage:"technical",occurredAt:"2026-10-15T12:00:00.000Z",confirmed:true,language:"en"};
const recorded=await historyService.recordApplicationMilestone(created.id,milestone);assert.equal(recorded.replayed,false);await assert.rejects(()=>service.upsertApplication({...input,applicationDate:new Date("2026-10-20T00:00:00Z")}),e=>e.message==="APPLICATION_HISTORY_INVALID_DATE");
const repeated=await historyService.recordApplicationMilestone(created.id,milestone);assert.equal(repeated.event.id,recorded.event.id);assert.equal(repeated.replayed,true);
await assert.rejects(()=>historyService.recordApplicationMilestone(created.id,{...milestone,stage:"offer"}),e=>e.message==="APPLICATION_HISTORY_CONFLICT");
await assert.rejects(()=>historyService.recordApplicationMilestone(created.id,{...milestone,requestId:uuid(71),occurredAt:"2000-01-01T00:00:00.000Z"}),e=>e.message==="APPLICATION_HISTORY_INVALID_DATE");
await assert.rejects(()=>historyService.recordApplicationMilestone(created.id,{...milestone,requestId:uuid(72),occurredAt:"2099-01-01T00:00:00.000Z"}),e=>e.message==="APPLICATION_HISTORY_INVALID_DATE");
await assert.rejects(()=>historyService.recordApplicationMilestone(created.id,{...milestone,requestId:uuid(73)},"foreign"),e=>e.message==="APPLICATION_HISTORY_NOT_FOUND");
assert.equal((await historyService.listApplicationPipelineEvents(created.id,"foreign")).length,0);
const diag=await historyService.getApplicationPipelineDiagnostics();assert.equal(diag.totals.eligible,1);assert.equal(diag.totals.legacyExcluded,1);assert.equal(diag.observed.technical,1);assert.equal(diag.observed.screening,0);
const secondOwner = await service.upsertApplication({ ...input, responseStatus: "offer" }, "fixture-owner-b");
await historyService.recordApplicationMilestone(secondOwner.id, {
  ...milestone, requestId: uuid(74), stage: "screening",
}, "fixture-owner-b");
const ownSnapshot = await historyService.getApplicationPipelineSnapshot("default");
assert(!ownSnapshot.events.some(e => e.applicationId === secondOwner.id));
assert.equal(summary([created, secondOwner], ownSnapshot.events).completedInterviews, 1);
const otherSnapshot = await historyService.getApplicationPipelineSnapshot("fixture-owner-b");
assert(!otherSnapshot.events.some(e => e.applicationId === created.id));
assert.equal(summary([created, secondOwner], otherSnapshot.events).completedInterviews, 0);
const ownDiagnostics = await historyService.getApplicationPipelineDiagnostics("default");
const otherDiagnostics = await historyService.getApplicationPipelineDiagnostics("fixture-owner-b");
assert.equal(ownDiagnostics.observed.screening, 0, "One owner's confirmed screening does not enter the other owner's cohort");
assert.equal(ownDiagnostics.observed.technical, 1);
assert.equal(ownDiagnostics.statusSignals.offerStatus, 0);
assert.equal(otherDiagnostics.totals.eligible, 1);
assert.equal(otherDiagnostics.observed.screening, 1);
assert.equal(otherDiagnostics.observed.technical, 0);
assert.equal(otherDiagnostics.statusSignals.offerStatus, 1);
assert.equal(otherDiagnostics.observed.offer, 0);

saved.push({id:uuid(80),ownerKey:"default",vacancyId:uuid(1),createdAt:new Date(applied)});await service.removeApplication(uuid(1));assert(!apps.some(a=>a.id===created.id));assert(!saved.some(a=>a.vacancyId===uuid(1)));assert(!events.some(e=>e.applicationId===created.id));
// Verify first-time migration imports saved rows only while applications did not exist.
const legacyImportService=load("../src/server/services/application-service.ts");exists=false;saved.push({id:uuid(81),ownerKey:"default",vacancyId:uuid(81),createdAt:new Date(applied)});await legacyImportService.ensureApplicationsSchema();assert(apps.some(a=>a.vacancyId===uuid(81)));apps=apps.filter(a=>a.vacancyId!==uuid(81));const coldStart=load("../src/server/services/application-service.ts");await coldStart.ensureApplicationsSchema();assert(!apps.some(a=>a.vacancyId===uuid(81)),"A later cold start must not resurrect a removed application from saved rows");
mocks["next/server"]={NextResponse:{json:(value,options)=>Response.json(value,options)}};mocks["next/cache"]={revalidatePath:()=>{}};
mocks["@/features/hr-agent/recruiting"]=load("../src/features/hr-agent/recruiting.ts");
mocks["@/features/vacancies/types"]=load("../src/features/vacancies/types.ts");
mocks["@/server/services/resume-match-service"]={getResumeMatchForVacancy:async()=>null};
mocks["@/lib/supabase/config"]={getSupabasePublicConfig:()=>null};
mocks["@/lib/security/api-guard"]=load("../src/lib/security/api-guard.ts");
mocks["@/server/services/vacancy-query-service"]={createManualVacancy:async()=>null,getVacancyById:async id=>({id})};
const existingRoute=load("../src/app/api/applications/route.ts");
const diagnosticsRoute=load("../src/app/api/applications/diagnostics/route.ts"),milestoneRoute=load("../src/app/api/applications/[id]/milestones/route.ts");
const apiRequest=body=>new Request("https://example.test/api/applications/x/milestones?language=en",{method:"POST",body:typeof body==="string"?body:JSON.stringify(body)});const apiContext={params:Promise.resolve({id:legacyRow.id})};
const getDiagnostics = language => diagnosticsRoute.GET(new Request(`https://example.test/api/applications/diagnostics?language=${language}`));
const successResponse = await getDiagnostics("en");
assert.equal(successResponse.status, 200);
assert.equal(successResponse.headers.get("cache-control"), "no-store");
const successPayload = await successResponse.json();
assert.deepEqual(Object.keys(successPayload), ["diagnostics"]);
assert(!Object.hasOwn(successPayload.diagnostics, "events"), "Do not send raw history to the dashboard or diagnostics API");
assert.equal(successPayload.diagnostics.observed.screening, 0, "The default request does not see the second owner's milestone");
assert.equal(successPayload.diagnostics.totals.eligible, 0);
assert.equal(successPayload.diagnostics.transitions[0].rate, null);
assert.equal((await milestoneRoute.POST(apiRequest({...milestone,confirmed:false}),apiContext)).status,400);
assert.equal((await milestoneRoute.POST(apiRequest("{"),apiContext)).status,400);
assert.equal((await milestoneRoute.POST(apiRequest("ї".repeat(20_000)),apiContext)).status,413);
assert.equal((await milestoneRoute.POST(apiRequest({...milestone,requestId:uuid(90),occurredAt:"2099-01-01T00:00:00.000Z"}),apiContext)).status,400);
failQueries = true;
for (const [language, expected] of [["en", /unavailable/], ["uk", /недоступні/]]) {
  const unavailable = await getDiagnostics(language);
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get("cache-control"), "no-store");
  const payload = await unavailable.json();
  assert.equal(payload.code, "source_unavailable");
  assert.match(payload.error, expected);
  assert.doesNotMatch(payload.error, /PRIVATE/);
  assert(!Object.hasOwn(payload, "diagnostics"), "Do not synthesize a zero-valued funnel on source failure");
}
let response=await milestoneRoute.POST(apiRequest({...milestone,requestId:uuid(91)}),apiContext);assert.equal(response.status,503);assert(!(await response.text()).includes("PRIVATE"));response=await existingRoute.POST(apiRequest({vacancyId:uuid(1),applicationDate:applied}));assert.equal(response.status,503);assert(!(await response.text()).includes("PRIVATE"));response=await existingRoute.DELETE(apiRequest({vacancyId:uuid(1)}));assert.equal(response.status,503);assert(!(await response.text()).includes("PRIVATE"));failQueries=false;
assert.equal((await getDiagnostics("en")).status, 200, "A recovered source returns real diagnostics on retry");
console.log("Application pipeline passed: explicit milestone-only conversions, partial legacy history, unknown predecessor stages, ordering, mature cohort heuristic, atomic upsert/history rollback, status deduplication, preserved existing data, request idempotency, dates/ownership, cascade deletion, no cold-start resurrection and safe bounded API errors.");
