import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
const require=createRequire(import.meta.url),mocks={};
function load(path){const mod={exports:{}};const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;vm.runInNewContext(code,{module:mod,exports:mod.exports,require:id=>Object.hasOwn(mocks,id)?mocks[id]:require(id),structuredClone,console,Date,Map,Set,Error,URL,Request,Response,TextDecoder});return mod.exports;}
const uuid=n=>`${String(n).padStart(8,"0")}-1111-4111-8111-111111111111`;
const types=load("../src/features/resume-builder/types.ts");mocks["@/features/resume-builder/types"]=types;
const schemas=load("../src/features/resume-builder/schemas.ts");mocks["@/features/resume-builder/schemas"]=schemas;
const recruiting=load("../src/features/hr-agent/recruiting.ts");mocks["./recruiting"]=recruiting;mocks["@/features/hr-agent/recruiting"]=recruiting;
const hrSkills=load("../src/features/hr-agent/hr-skills.ts");mocks["./hr-skills"]=hrSkills;mocks["@/features/hr-agent/hr-skills"]=hrSkills;
const fixtureOwner="user:"+uuid(900);
let activeOwner=fixtureOwner;
mocks["@/lib/auth/identity"]={resolveOwnerKey:async key=>key??activeOwner,getCurrentIdentity:async()=>({authenticated:activeOwner!=="default",ownerKey:activeOwner,anonymousOwnerKey:null,user:activeOwner==="default"?null:{id:uuid(900)}})};
const text=load("../src/features/hr-agent/text.ts");mocks["./text"]=text;
const audit=load("../src/features/hr-agent/resume-audit.ts");mocks["@/features/hr-agent/resume-audit"]=audit;
const domain=load("../src/features/hr-agent/submissions.ts");mocks["@/features/hr-agent/submissions"]=domain;
const docId=uuid(1),v1=uuid(2),v2=uuid(3),jobId=uuid(4),pdfId=uuid(5);
const original=schemas.resumeBuilderDataSchema.parse({...structuredClone(types.emptyResumeBuilderData),personalInfo:{...types.emptyResumeBuilderData.personalInfo,jobTitle:"QA Engineer"},summary:"QA Engineer with experience in API testing.",skills:{tools:["Postman"]},workExperience:[{id:"job1",company:"Actual employer",position:"QA Engineer",startDate:"2024-01",isCurrent:true,bullets:["Tested API with Postman."]}]});
let current={document:{id:docId,title:"Original CV",templateId:"ats-classic"},activeVersion:{id:v1,data:original,vacancyId:jobId}},pdf={id:pdfId,ownerKey:fixtureOwner,fileName:"Actual.pdf",fileUrl:"https://example.test/actual.pdf",fileSizeBytes:100,extractedText:"Original uploaded QA resume text. API testing using Postman."};
let job={id:jobId,title:"QA Engineer",companyName:"Employer",description:"Requirements: API testing and SQL. Follow defects through retesting.",vacancyUrl:"https://example.test/job",sourcePayload:{}},failSource=false;
mocks["./resume-builder-service"]={getResumeBuilderDocumentById:async id=>{if(failSource)throw Error("PRIVATE_SOURCE_ERROR");return id===docId?current:null;}};
mocks["./resume-service"]={getResumeById:async id=>id===pdfId?pdf:null,ensureResumeExtractedText:async()=>"Extracted QA resume text with enough content."};
mocks["./vacancy-query-service"]={getVacancyById:async id=>id===jobId?job:null};
const table=name=>Object.assign({name},Object.fromEntries(["id","ownerKey","documentId","vacancyId","requestId","requestHash","snapshot","createdAt","applicationId","contentHash","source"].map(key=>[key,{table:name,key}])));
const tables={applicationSubmissionSnapshots:table("snapshots"),applications:table("apps"),resumeBuilderVersions:table("versions"),userVacancies:table("userVacancies"),vacancies:table("jobs")};mocks["@/lib/db/schema"]=tables;
let rows={snapshots:[],apps:[],versions:[{id:v1,documentId:docId,ownerKey:fixtureOwner,data:original,vacancyId:jobId,createdAt:new Date(),updatedAt:new Date()}],jobs:[],userVacancies:[]},next=1000,failSnapshot=false,failDDL=true,ddl=0,helperInputs=[];
mocks["drizzle-orm"]={and:(...args)=>args,eq:(column,value)=>({column,value}),desc:column=>column,sql:(strings,...values)=>({strings,values})};
const match=(row,c)=>!c?true:Array.isArray(c)?c.every(x=>match(row,x)):row[c.column.key]===c.value;
const db={
 select(fields){let name,where,max=Infinity;const chain={from(t){name=t.name;return chain;},where(c){where=c;return chain;},limit(n){max=n;return chain;},orderBy(){return chain;},then(resolve,reject){let result=rows[name].filter(x=>match(x,where)).slice(0,max).map(x=>structuredClone(x));if(fields)result=result.map(x=>Object.fromEntries(Object.entries(fields).map(([k,c])=>[k,x[c.key]])));return Promise.resolve(result).then(resolve,reject);}};return chain;},
 insert(t){let input,ran=false,result,ignoreConflict=false;const run=()=>{if(ran)return result;if(t.name==="snapshots"&&failSnapshot)throw Error("PRIVATE_INSERT_ERROR");ran=true;if(ignoreConflict&&t.name==="userVacancies"&&rows.userVacancies.some(row=>row.ownerKey===input.ownerKey&&row.vacancyId===input.vacancyId))return result=[];const row={id:uuid(next++),createdAt:new Date(),...structuredClone(input)};rows[t.name].push(row);result=[row];return result;};return{values(value){input=value;return this;},onConflictDoNothing(){ignoreConflict=true;return this;},returning(){return Promise.resolve().then(run);},then(resolve,reject){return Promise.resolve().then(run).then(resolve,reject);}};},
 async execute(query){if(query.strings.join("").includes("CREATE")){ddl++;if(failDDL){failDDL=false;throw Error("PRIVATE_DDL_ERROR");}}return[];},
 async transaction(fn){const before=structuredClone(rows);try{return await fn(db);}catch(error){rows=before;throw error;}}
};mocks["@/lib/db"]={getDb:()=>db};
mocks["./application-service"]={ensureApplicationsSchema:async()=>{}};
mocks["./application-history-service"]={ensureApplicationHistorySchema:async()=>{},upsertTrackedApplication:async(_tx,input,owner)=>{helperInputs.push(input);let app=rows.apps.find(x=>x.ownerKey===owner&&x.vacancyId===input.vacancyId);if(!app){app={id:uuid(next++),ownerKey:owner,...input};rows.apps.push(app);}return app;}};
const service=load("../src/server/services/hr-agent-submission-service.ts");mocks["./hr-agent-submission-service"]=service;mocks["@/server/services/hr-agent-submission-service"]=service;
const selection={selectedVacancyId:jobId,resumeBuilderDocumentId:docId,language:"uk"};
assert(domain.submissionContextSchema.safeParse(selection).success);assert(!domain.submissionContextSchema.safeParse({...selection,resumeId:pdfId}).success);assert(!domain.submissionContextSchema.safeParse({selectedVacancyId:jobId,resumeId:pdfId,resumeBuilderVersionId:v1}).success);
assert(!domain.captureSubmissionSchema.safeParse({...selection,requestId:uuid(6),reviewHash:"a".repeat(64),sentAt:"2020-01-01T00:00:00Z",confirmed:false,answers:[]}).success);
assert.equal(domain.submissionAnswerSchema.parse({question:"API question",answer:"  SELECT *\n  FROM example;\n"}).answer,"  SELECT *\n  FROM example;\n","Archive must preserve final answer whitespace");
const source=await service.loadHrSubmissionContext(selection);assert.equal(source.context.resume.versionId,v1);assert.equal(source.resume.templateId,"ats-classic");assert(!("data"in source.context.resume));assert.equal(source.resume.data.summary,original.summary);
const input={...selection,requestId:uuid(10),reviewHash:source.context.reviewHash,sentAt:"2026-10-01T12:00:00Z",confirmed:true,answers:[{question:"How do you test API?",answer:"I compared the response using Postman."}]};
await assert.rejects(()=>service.captureHrSubmission(input));const captured=await service.captureHrSubmission(input);assert(ddl>1);assert.equal(captured.replayed,false);assert.equal(rows.snapshots.length,1);
assert.equal(rows.userVacancies.length,1);assert.equal(rows.userVacancies[0].ownerKey,fixtureOwner);assert.equal(rows.userVacancies[0].vacancyId,jobId);
activeOwner="default";
await assert.rejects(()=>service.captureHrSubmission({...input,requestId:uuid(700)}),e=>e.code==="invalid_input");
activeOwner=fixtureOwner;
assert.equal(rows.snapshots.length,1);assert.equal(rows.userVacancies.length,1);assert.equal(helperInputs[0].preserveExisting,true);assert.equal(captured.snapshot.resume.versionId,v1);assert(!("data"in captured.snapshot.resume));
const savedText=captured.snapshot.resume.text;current.activeVersion={...current.activeVersion,id:v2,data:{...original,summary:"Edited after submission."}};
const replay=await service.captureHrSubmission({...input,language:"en"});assert.equal(replay.replayed,true);assert.equal(replay.snapshot.id,captured.snapshot.id);assert.equal(replay.snapshot.resume.text,savedText);const afterReload=await service.captureHrSubmission({...input,requestId:uuid(80),language:"en",sentAt:new Date(input.sentAt).toISOString()});assert.equal(afterReload.snapshot.id,captured.snapshot.id);assert.equal(rows.snapshots.length,1,"The same submitted content must not duplicate after a reload");
await assert.rejects(()=>service.captureHrSubmission({...input,answers:[{question:"Different question",answer:"Changed"}]}),e=>e.code==="conflict");
await assert.rejects(()=>service.captureHrSubmission({...input,requestId:uuid(11),sentAt:"2026-10-02T12:00:00Z"}),e=>e.code==="stale");
const exact=await service.loadHrSubmissionContext({...selection,resumeBuilderVersionId:v1});assert.equal(exact.context.resume.versionId,v1);assert.equal(exact.resume.data.summary,original.summary);
await assert.rejects(()=>service.loadHrSubmissionContext({...selection,resumeBuilderVersionId:uuid(99)}),e=>e.code==="not_found");
rows.versions.push({...rows.versions[0],id:uuid(20),documentId:uuid(90)});await assert.rejects(()=>service.loadHrSubmissionContext({...selection,resumeBuilderVersionId:uuid(20)}),e=>e.code==="not_found");
const app=rows.apps[0];app.responseStatus="interview_scheduled";app.notes="Preserve my original notes.";const previousDate=app.applicationDate.toISOString();
const latest=await service.loadHrSubmissionContext(selection);await service.captureHrSubmission({...input,requestId:uuid(12),reviewHash:latest.context.reviewHash});assert.equal(app.responseStatus,"interview_scheduled");assert.equal(app.notes,"Preserve my original notes.");assert.equal(app.applicationDate.toISOString(),previousDate);
const snapshotList=await service.listHrSubmissionSnapshots(app.id);assert.equal(snapshotList.length,2);assert.equal(snapshotList[0].resume.text,savedText);
await assert.rejects(()=>service.listHrSubmissionSnapshots(uuid(98)),e=>e.code==="not_found");
const pdfSelection={selectedVacancyId:jobId,resumeId:pdfId,language:"en"};const pdfContext=await service.loadHrSubmissionContext(pdfSelection);assert.equal(pdfContext.context.resume.id,pdfId);assert.equal(pdfContext.context.resume.kind,"uploaded");assert.equal(pdfContext.context.resume.fileUrl,pdf.fileUrl);
const pdfSnap=await service.captureHrSubmission({...input,...pdfSelection,resumeBuilderDocumentId:undefined,requestId:uuid(13),reviewHash:pdfContext.context.reviewHash});pdf.extractedText="New file text after archive.";assert.equal(pdfSnap.snapshot.resume.text,pdfContext.context.resume.text);
const external={externalVacancy:{title:"Manual QA",companyName:"External employer",description:"A real description with API testing requirements and documented responsibilities."},resumeId:pdfId,language:"uk"};const extContext=await service.loadHrSubmissionContext(external);const before=structuredClone(rows);failSnapshot=true;await assert.rejects(()=>service.captureHrSubmission({...input,...external,resumeBuilderDocumentId:undefined,selectedVacancyId:undefined,requestId:uuid(14),reviewHash:extContext.context.reviewHash}));assert.deepEqual(rows,before,"Vacancy, application and snapshot must roll back together");failSnapshot=false;
const externalSaved=await service.captureHrSubmission({...input,...external,resumeBuilderDocumentId:undefined,selectedVacancyId:undefined,requestId:uuid(15),reviewHash:extContext.context.reviewHash});assert.equal(externalSaved.snapshot.vacancy.manual,true);assert.equal(rows.jobs[0].sourcePayload.kind,"manual_application");assert.equal(externalSaved.snapshot.vacancy.url,null);const externalFollowup=await service.captureHrSubmission({...input,...external,resumeBuilderDocumentId:undefined,selectedVacancyId:undefined,requestId:uuid(25),reviewHash:extContext.context.reviewHash,answers:[{question:"Follow-up",answer:"Another submitted response."}]});assert.equal(externalFollowup.snapshot.applicationId,externalSaved.snapshot.applicationId);assert.equal(rows.jobs.length,1,"New answers for the same manual job must not create another vacancy/application");
// Changing the job description also invalidates a source review.
const beforeJobEdit=await service.loadHrSubmissionContext(selection);job={...job,description:"Changed employer requirements after source review."};await assert.rejects(()=>service.captureHrSubmission({...input,requestId:uuid(16),sentAt:"2026-10-03T12:00:00Z",reviewHash:beforeJobEdit.context.reviewHash}),e=>e.code==="stale");
mocks["next/server"]={NextResponse:{json:(data,opts)=>Response.json(data,opts)}};mocks["@/features/hr-agent/i18n"]={getHrAgentLanguage:value=>value==="en"?"en":"uk"};
const http=load("../src/server/services/hr-agent-submission-http.ts");mocks["@/server/services/hr-agent-submission-http"]=http;mocks["next/cache"]={revalidatePath:()=>{}};
const route=load("../src/app/api/hr-agent/submissions/route.ts"),contextRoute=load("../src/app/api/hr-agent/submissions/context/route.ts");
const request=body=>new Request("https://example.test/api/hr-agent/submissions?language=en",{method:"POST",body:typeof body==="string"?body:JSON.stringify(body)});
assert.equal((await route.POST(request({...input,confirmed:false}))).status,400);assert.equal((await route.POST(request("{"))).status,400);assert.equal((await route.POST(request("я".repeat(domain.HR_SUBMISSION_MAX_BYTES)))).status,413);
assert.equal((await contextRoute.POST(request({...selection,language:"de"}))).status,400);
failSource=true;const failed=await contextRoute.POST(request(selection));assert.equal(failed.status,503);assert(!(await failed.text()).includes("PRIVATE_"));failSource=false;
const success=await contextRoute.POST(request(selection));assert.equal(success.status,200);assert.equal(success.headers.get("Cache-Control"),"no-store");
console.log("Submission checks passed: exact owned version/PDF provenance, immutable archive, reviewed source hash, changed job/resume rejection, confirmed final answers, idempotent retry, existing status preservation, atomic manual handoff rollback, schema retry and bounded safe APIs.");
