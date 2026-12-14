import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
const require = createRequire(import.meta.url);
const mocks = {};
function load(relative, custom = {}) {
  const sandboxModule = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL(relative, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  vm.runInNewContext(code, { module: sandboxModule, exports: sandboxModule.exports, require: id => Object.hasOwn(custom, id) ? custom[id] : Object.hasOwn(mocks, id) ? mocks[id] : require(id), console: { info: (...args) => logs.push(args) }, Date, Map, Set, Error, URL, Request, TextDecoder, structuredClone });
  return sandboxModule.exports;
}
const logs = [];
const hrSkills = load("../src/features/hr-agent/hr-skills.ts");
mocks["@/features/hr-agent/hr-skills"] = hrSkills;
mocks["./hr-skills"] = hrSkills;
mocks["@/lib/auth/identity"] = { getCurrentIdentity: async () => ({ authenticated: false, ownerKey: "default", anonymousOwnerKey: null, user: null }) };
mocks["@/lib/supabase/config"] = { getSupabasePublicConfig: () => null };
mocks["@/lib/security/api-guard"] = load("../src/lib/security/api-guard.ts");
const domain = load("../src/features/hr-agent/recruiting.ts");
mocks["@/features/hr-agent/recruiting"] = domain;
const { hrXrayInputSchema, hrPrescreenInputSchema, hrXrayModelSchema, hrPrescreenModelSchema, distributeHrCriterionWeights, hrRequirementPriority, validateHrPrescreenProse, readBoundedHrRequestBody } = domain;
const id = "11111111-1111-4111-8111-111111111111";
const caseId = "22222222-2222-4222-8222-222222222222";
assert.equal(hrXrayInputSchema.safeParse({ selectedVacancyId: id }).success, true);
assert.equal(hrXrayInputSchema.safeParse({}).success, false);
assert.equal(hrXrayInputSchema.safeParse({ selectedVacancyId: id, externalVacancyText: "x".repeat(60) }).success, false);
assert.equal(hrXrayInputSchema.safeParse({ selectedVacancyId: id, resumeId: id, resumeBuilderDocumentId: caseId }).success, false);
assert.equal(hrPrescreenInputSchema.safeParse({ selectedVacancyId: id, question: "Why?", caseIds: [caseId, caseId] }).success, false);
assert.deepEqual([...distributeHrCriterionWeights(["must", "must", "secondary", "nice"])], [30, 30, 30, 10]);
assert.equal(distributeHrCriterionWeights(["must", "secondary", "secondary"]).reduce((a,b)=>a+b,0), 100);
const lines = [{ id: "a", text: "Requirements" }, { id: "b", text: "SQL and API testing" }, { id: "c", text: "Responsibilities" }, { id: "d", text: "Collaborate with developers" }, { id: "e", text: "Nice to have: mobile testing" }];
assert.equal(hrRequirementPriority("b", lines, "must"), "must");
assert.equal(hrRequirementPriority("d", lines, "must"), "secondary");
assert.equal(hrRequirementPriority("e", lines, "must"), "nice");
assert.equal(hrRequirementPriority("e", lines, "nice"), "nice");
assert.equal(hrRequirementPriority("mixed", [{ id: "mixed", text: "Must have API testing. Docker knowledge is preferred." }], "must"), "secondary");
assert.throws(() => hrRequirementPriority("invented", lines, "must"));
assert.throws(() => validateHrPrescreenProse("I am thrilled to apply.", "short"));
assert.throws(() => validateHrPrescreenProse(Array.from({ length: 21 }, () => "word").join(" ") + ".", "short"));
assert.doesNotThrow(() => validateHrPrescreenProse(Array.from({ length: 20 }, () => "word").join(" ") + ".", "short"));
assert.doesNotThrow(() => validateHrPrescreenProse("I checked Node.js version 3.1. I tested the API.", "short"));
assert.equal(await readBoundedHrRequestBody(new Request("http://localhost", { method: "POST", body: "123456" }), 5), null);
assert.equal(await readBoundedHrRequestBody(new Request("http://localhost", { method: "POST", body: "12345" }), 5), "12345");
const multibyteBody = JSON.stringify({externalVacancyText:"я".repeat(20_000),question:"я".repeat(3000),language:"uk"});
assert.equal(await readBoundedHrRequestBody(new Request("http://localhost",{method:"POST",body:multibyteBody}),domain.HR_RECRUITING_REQUEST_MAX_BYTES),multibyteBody);
assert.equal(await readBoundedHrRequestBody(new Request("http://localhost",{method:"POST",body:"я".repeat(domain.HR_RECRUITING_REQUEST_MAX_BYTES)}),domain.HR_RECRUITING_REQUEST_MAX_BYTES),null);

const { zodResponseFormat } = require("openai/helpers/zod");
for (const schema of [hrXrayModelSchema, hrPrescreenModelSchema]) {
  const json = zodResponseFormat(schema, "test").json_schema.schema;
  function check(node) { if (!node || typeof node !== "object") return; if(node.type === "object") { assert.equal(node.additionalProperties, false); assert.deepEqual([...node.required].sort(), Object.keys(node.properties).sort()); } Object.values(node).forEach(child=>Array.isArray(child)?child.forEach(check):check(child)); }
  check(json);
}
let configFailure = false, providerFailure = null, wrongEvidence = false, badMetrics = false, badSentence = false;
let calls = 0, xrayCalls = 0, answerCalls = 0, capturedAnswerPayload;
let cases = [];
let mockPrescreenDraft = null;
let resumeText = "QA Engineer\nAPI testing using Postman.\nSQL queries for data validation.";
const context = () => ({ resume: { id, text: resumeText, source: "uploaded", updatedAt: "2026-10-30T00:00:00Z" }, vacancies: [{ id, title: "Manual QA Engineer", description: "Requirements\nAPI testing using Postman.\nSQL for data validation.\nResponsibilities\nTrack defects and follow up on reported issues.", companyName: "Example" }] });
mocks["@/env"] = { getAiEnv: () => { if(configFailure) throw new Error("SECRET_KEY_CONFIGURATION"); return { OPENAI_MODEL: "gpt-5.4-mini", OPENAI_API_KEY: "SECRET_KEY", OPENAI_TIMEOUT_MS: 1000 }; } };
mocks["@/server/services/hr-agent-service"] = { getHrAgentContext: async () => context(), validateHrAgentDraftLanguage: (text, language) => { if(language === "en" && /[ІіЇїЄєҐґ]/.test(text)) throw new Error("Wrong language"); } };
mocks["@/server/services/hr-agent-case-service"] = { listHrUserCases: async () => cases, getHrUserCase: async id => cases.find(item=>item.id===id)??null };
mocks["@/server/services/vacancy-query-service"] = { getVacancyById: async () => null };
const stored = new Map();
mocks["@/server/services/hr-agent-analysis-repository"] = { getStoredHrJobAnalysis: async hash => stored.get(hash)??null, storeHrJobAnalysis: async analysis=>stored.set(analysis.inputHash,analysis) };
const groundingText = readFileSync(new URL("../src/features/ai/cover-letter-grounding.ts", import.meta.url),"utf8");
const sourceFunctions = groundingText.slice(groundingText.indexOf("function buildSourceEntries"), groundingText.indexOf("export const coverLetterInstructions"));
const sourceModule = {exports:{}};
vm.runInNewContext(ts.transpileModule(sourceFunctions,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:sourceModule,exports:sourceModule.exports,vacancyDescriptionToText:text=>String(text??"")});
mocks["@/features/ai/cover-letter-grounding"] = sourceModule.exports;
mocks["@/features/ai/prompt-policy"] = load("../src/features/ai/prompt-policy.ts");
mocks.openai = { __esModule:true, default:class { chat={completions:{parse:async payload=>{
 calls++; if(providerFailure)throw providerFailure; const input=JSON.parse(payload.messages[1].content);
 if(payload.response_format.json_schema.name==="hr_job_xray") { xrayCalls++; return {model:"actual-model",choices:[{message:{parsed:{summary:"API testing and following up on defects.",knockoutFactors:[{requirement:"API testing",sourceId:"vacancy_3",note:"Explicit job requirement; automated rejection policy unknown.",resumeSourceIds:["resume_2"]}],hiddenPains:[{hypothesis:"The team may need consistent defect follow-up.",sourceId:wrongEvidence?"invented":"vacancy_6",verifyQuestion:"Who follows a defect after it is reported?"}],criteria:[{criterion:"API testing",priority:"must",sourceId:"vacancy_3",resumeSourceIds:["resume_2"]},{criterion:"SQL validation",priority:"must",sourceId:"vacancy_4",resumeSourceIds:[]},{criterion:"Defect follow-up",priority:"must",sourceId:"vacancy_6",resumeSourceIds:[]}],positioning:[{advice:"Discuss the API checks you actually performed.",vacancySourceId:"vacancy_3",resumeSourceIds:["resume_2"]}]}}}]}; }
 answerCalls++;capturedAnswerPayload=input; const sourceIds=input.caseSources.map(item=>item.id);
 return {model:"actual-model",choices:[{message:{parsed:{status:"ready",shortAnswer:mockPrescreenDraft ?? (badSentence?Array.from({length:21},()=>"word").join(" ")+".":`I use SQL to check calculation results. I compared the API response with stored data. I found ${badMetrics?"99":"2"} defects.`),longAnswer:mockPrescreenDraft ?? "I start by checking the expected calculation with SQL. I compare it with the API response using Postman. In this case, I found 2 defects. I reported the calculation difference and checked the corrected response with the developer. The team corrected both defects before release.",evidenceSourceIds:wrongEvidence?["invented"]:sourceIds}}}]};
}}};} };
const service = load("../src/server/services/hr-agent-recruiting-service.ts");
// Lead HR NEG-01..05 plus direct-use, conservative fallback and uncertainty controls.
const toolPolarityCases = [
  ["NEG-01", "I used SQL to check checkout records.", "I did not use SQL. I reviewed the checkout records in the app.", false],
  ["NEG-02", "Я використовував SQL у перевірці оплати.", "Під час перевірки оплати я не використовував SQL.", false],
  ["NEG-03", "I used SQL to validate the API response.", "I did not use SQL for UI checks. I used SQL to validate the API response.", true],
  ["NEG-04", "Verified data with SQL and checked API responses with Postman.", "Used not only SQL for data validation but also Postman for checking API responses.", true],
  ["NEG-05", "Я використовував SQL для звірки даних у базі.", "Не використовував SQL для перевірки інтерфейсу. Звірив дані в базі через SQL.", true],
  ["EN contraction", "Used GraphQL for verification.", "I didn’t use GraphQL in this case.", false],
  ["UA feminine", "Застосувала Postman для перевірки відповіді.", "Для цих перевірок я не застосовувала Postman.", false],
  ["EN preserves no", "I did not use SQL in this case.", "I did not use SQL.", true],
  ["UA preserves no", "Я не використовувала SQL у цьому кейсі.", "Під час перевірки я не використовувала SQL.", true],
  ["EN uncertainty", "I cannot confirm whether SQL was needed.", "I did not use SQL.", true],
  ["UA uncertainty", "Я не знаю, чи був потрібен SQL.", "Я не використовував SQL.", true],
  ["Other actor", "A colleague used SQL.", "I did not use SQL. A colleague used SQL.", true],
  ["Positive paraphrase", "I used Postman to verify the API response.", "Compared the API response in Postman.", true],
  ["Only the cited tool", "I used Postman to check the calculation.", "I did not use SQL. I tested the calculation in Postman.", true],
  ["EN qualifier", "I used SQL to check the data.", "I did not use SQL only for reporting; I also used it to verify data.", true],
  ["UA qualifier", "Я використовував SQL для звірки даних.", "Я не використовував SQL лише для звітів; я також звіряв дані.", true],
  ["Mixed evidence", "I used SQL to check the data.", "I did not use SQL during smoke testing. I used SQL to check the data.", true],
];
assert.deepEqual(toolPolarityCases.map(([label, draft, evidence]) => {
  try { service.validateHrCaseAnswer(draft, evidence); return [label, true]; }
  catch (error) { assert.match(error.message, /^Unsupported tool use$/); return [label, false]; }
}), toolPolarityCases.map(([label, , , allowed]) => [label, allowed]));

const input = hrXrayInputSchema.parse({ selectedVacancyId:id,language:"en" });
const prescreen = hrPrescreenInputSchema.parse({ selectedVacancyId:id,question:"How do you investigate API calculation defects?",draftLanguage:"en",language:"en" });
configFailure=true;
const noCase=await service.generateHrPrescreenAnswer(prescreen);
assert.equal(noCase.status,"needs_case");assert.equal(noCase.shortAnswer,"");assert.equal(calls,0);
configFailure=false;
const analysis=await service.analyzeHrJob(input);
assert.equal(analysis.resume.id,id);assert.equal(analysis.verdict,"review_required");
assert.equal(analysis.criteria[2].priority,"secondary","Responsibility must not be promoted to a hard knockout");
assert.equal(analysis.criteria[1].candidateStatus,"not_demonstrated","Missing evidence is not a verified failure");
assert.equal(analysis.criteria.reduce((sum,item)=>sum+item.weight,0),100);
assert.equal(analysis.hiddenPains[0].evidence,"Track defects and follow up on reported issues.");
const countBefore=calls;await service.analyzeHrJob(input);assert.equal(calls,countBefore);
assert.equal(stored.size,1,"Saved-job xray must be persisted by input hash");
wrongEvidence=true;
await assert.rejects(()=>service.analyzeHrJob({...input,externalVacancyText:"Other API and SQL vacancy with different requirements.",selectedVacancyId:undefined}),e=>e.code==="validation");
wrongEvidence=false;
cases=[{id:caseId,title:"API calculation check",category:"api_backend",situation:"The API calculation differed from stored data.",action:"I used SQL and Postman to compare calculation results. I reported the difference and checked the corrected response with the developer.",result:"I found 2 defects. The team corrected both defects before release.",keywords:["SQL","API","Postman"],createdAt:"2026-10-30",updatedAt:"2026-10-30"}];
const answer=await service.generateHrPrescreenAnswer(prescreen);
assert.equal(answer.status,"ready");assert.equal(answer.selectedCaseIds[0],caseId);
assert.equal(answer.evidence.find(item=>item.field==="result").quote,cases[0].result);
assert(capturedAnswerPayload.scorecard.criteria.length>0,"Prescreen must consume the Xray scorecard");
assert(capturedAnswerPayload.scorecard.possibleTeamNeeds.length>0,"Prescreen must consume hypotheses as hypotheses");
assert.equal(xrayCalls,2,"The valid answer should reuse the already analyzed job");
const answerCount=answerCalls;await service.generateHrPrescreenAnswer(prescreen);assert.equal(answerCalls,answerCount);
const oldHash=answer.inputHash;cases[0].updatedAt="2026-10-31";const updated=await service.generateHrPrescreenAnswer(prescreen);assert.notEqual(updated.inputHash,oldHash);
wrongEvidence=true;
await assert.rejects(()=>service.generateHrPrescreenAnswer({...prescreen,question:"Describe API debugging with SQL in this case."}),e=>e.code==="validation");
wrongEvidence=false;badMetrics=true;
await assert.rejects(()=>service.generateHrPrescreenAnswer({...prescreen,question:"How did you verify the API calculation result?"}),e=>e.code==="validation");
badMetrics=false;badSentence=true;
await assert.rejects(()=>service.generateHrPrescreenAnswer({...prescreen,question:"How did you check API bugs before release?"}),e=>e.code==="validation");
badSentence=false;
assert.throws(()=>service.validateHrCaseAnswer("I used Kubernetes.",cases[0].action));
assert.throws(()=>service.validateHrCaseAnswer("I found 99 defects.",cases[0].result));
assert.throws(()=>service.validateHrCaseAnswer("I am a senior engineer.",cases[0].action));
assert.equal(service.selectHrRelevantCases(cases,"SQL API calculation",context().vacancies[0].description)[0].id,caseId);
const serializedLogs=JSON.stringify(logs);
assert(!serializedLogs.includes("SECRET_KEY"));assert(!serializedLogs.includes(cases[0].action));
assert(logs.some(row=>row[0]==="hr-recruiting-pipeline"&&row[1].stage==="validation"&&row[1].success===false));
assert(logs.some(row=>row[0]==="hr-recruiting-pipeline"&&row[1].validationReason==="source_ids"));
assert(logs.some(row=>row[0]==="hr-recruiting-pipeline"&&row[1].validationReason==="facts"));
assert(logs.some(row=>row[0]==="hr-recruiting-pipeline"&&row[1].validationReason==="sentence_length"));
assert(logs.some(row=>row[0]==="hr-recruiting-pipeline"&&row[1].stage==="validation"&&row[1].success===true));
assert(logs.some(row=>row[0]==="hr-recruiting-pipeline"&&row[1].cacheHit===true));
console.log("HR recruiting checks passed: strict schema, citations, explicit vs inferred requirements, heuristic weights, selected-resume provenance, case-only grounding, Xray reuse, no-case/no-key flow, cache invalidation, metrics, clichés, 20-word sentences, request caps and safe validation telemetry.");

// Real route parsing against mocked storage/provider, including query-only language.
mocks["@/features/hr-agent/i18n"] = load("../src/features/hr-agent/i18n.ts");
mocks["@/server/services/hr-agent-recruiting-service"] = service;
const prescreenRoute = load("../src/app/api/hr-agent/prescreen/route.ts");
const xrayRoute = load("../src/app/api/hr-agent/xray/route.ts");
cases=[];configFailure=true;
const callsBeforeNoCaseRoute=calls;
const noCaseResponse=await prescreenRoute.POST(new Request("http://localhost/api/hr-agent/prescreen?language=en",{method:"POST",body:JSON.stringify({selectedVacancyId:id,question:"Why?"})}));
assert.equal(noCaseResponse.status,200);assert((await noCaseResponse.json()).answer.reason.startsWith("Add a real"));assert.equal(calls,callsBeforeNoCaseRoute);
assert.equal((await prescreenRoute.POST(new Request("http://localhost/api/hr-agent/prescreen",{method:"POST",body:"{"}))).status,400);
assert.equal((await xrayRoute.POST(new Request("http://localhost/api/hr-agent/xray",{method:"POST",body:"x".repeat(domain.HR_RECRUITING_REQUEST_MAX_BYTES+1)}))).status,413);
const configResponse=await xrayRoute.POST(new Request("http://localhost/api/hr-agent/xray?language=en",{method:"POST",body:JSON.stringify({selectedVacancyId:id})}));
assert.equal(configResponse.status,503);const configBody=await configResponse.json();assert.equal(configBody.code,"configuration");assert(configBody.error.startsWith("AI is not configured"));assert(!JSON.stringify(configBody).includes("SECRET"));
const staleCaseResponse=await prescreenRoute.POST(new Request("http://localhost/api/hr-agent/prescreen?language=en",{method:"POST",body:JSON.stringify({...prescreen,caseIds:[caseId]})}));
assert.equal(staleCaseResponse.status,404);
console.log("HR recruiting route checks passed: malformed/oversized inputs, query-only language, no-case success without key, safe config errors and stale selected-case 404.");

for (const route of [xrayRoute, prescreenRoute]) {
  const payload = route === xrayRoute ? {selectedVacancyId:id,language:"de"} : {...prescreen,language:"de"};
  assert.equal((await route.POST(new Request("http://localhost/api/hr-agent?language=en",{method:"POST",body:JSON.stringify(payload)}))).status,400,"Invalid explicit language must be rejected, not silently converted");
  const brokenBody = new ReadableStream({start(controller){controller.error(new Error("PRIVATE_REQUEST_FAILURE"));}});
  const response=await route.POST(new Request("http://localhost/api/hr-agent?language=en",{method:"POST",body:brokenBody,duplex:"half"}));
  assert.equal(response.status,400);assert(!JSON.stringify(await response.json()).includes("PRIVATE_REQUEST_FAILURE"));
}

// Prescreen must not expose contradicted text as a copyable answer.
configFailure = false;
for (const [language, scenario] of [["en", toolPolarityCases[0]], ["uk", toolPolarityCases[1]]]) {
  const [, draft, action] = scenario;
  cases = [{ id: caseId, title: "Synthetic checkout", category: "api_backend", situation: "Checkout checks.", action,
    result: language === "en" ? "The check was documented." : "Перевірку задокументовано.",
    keywords: ["SQL"], updatedAt: "2026-10-30" }];
  mockPrescreenDraft = draft;
  const request = () => new Request("http://localhost/api/hr-agent/prescreen", { method: "POST", body: JSON.stringify({
    ...prescreen, language, draftLanguage: language, caseIds: [caseId],
  }) });
  const response = await prescreenRoute.POST(request());
  assert.equal(response.status, 422);
  const rejected = await response.json();
  assert.equal(rejected.code, "validation");
  assert.equal(rejected.answer, undefined);
  assert(!JSON.stringify(rejected).includes(draft));

  mockPrescreenDraft = language === "en" ? "I did not use SQL." : "Я не використовував SQL.";
  cases[0].updatedAt = "2026-10-31";
  const responseWithEvidence = await prescreenRoute.POST(request());
  assert.equal(responseWithEvidence.status, 200);
  assert.equal((await responseWithEvidence.json()).answer.shortAnswer, mockPrescreenDraft);
}
mockPrescreenDraft = null;
console.log("HR tool-use polarity checks passed in EN and UK: contradicted drafts are blocked; honest negation and uncertainty are retained.");

// The prefilter may bridge languages/categories, but a job-only match must not override the question.
const ownershipStory = {id:"33333333-3333-4333-8333-333333333333",title:"Доведення виправлення до релізу",category:"process_leadership",situation:"Після реєстрації дефекту перевірка виправлення залишалася без відповідального.",action:"Самостійно уточнив статус у розробника, відтворив проблему та довів виправлення до перевірки перед релізом.",result:"Виправлення перевірено до публікації релізу.",keywords:["самостійність","доведення до результату"],createdAt:"2026-10-30",updatedAt:"2026-10-30"};
const apiOnlyStory = {id:"44444444-4444-4444-8444-444444444444",title:"Перевірка розрахунків",category:"api_backend",situation:"Потрібно було звірити дані сервера.",action:"Порівняв відповіді сервера із запитами SQL через Postman.",result:"Знайдені розбіжності записано у звіт.",keywords:["SQL","Postman","API"],createdAt:"2026-10-30",updatedAt:"2026-10-30"};
const englishJob = "Manual QA with SQL, Postman, API testing, JSON response verification and API debugging.";
assert.equal(service.selectHrRelevantCases([apiOnlyStory,ownershipStory],"How do you take ownership and follow up without waiting for the next step?",englishJob)[0].id,ownershipStory.id);
assert.equal(service.selectHrRelevantCases([apiOnlyStory],"How do you take ownership and follow up without waiting for the next step?",englishJob).length,0,"Unrelated API job overlap is not evidence for an ownership story");
assert.equal(service.selectHrRelevantCases([ownershipStory],"Tell me about salary expectations and benefits.",englishJob).length,0);
assert.equal(service.selectHrRelevantCases([apiOnlyStory],"Describe mobile application testing with Flutter.",englishJob).length,0);
const ukrainianQuestion="Наведіть приклад самостійної роботи та доведення виправлення до результату.";
const englishOwnershipStory={...ownershipStory,title:"Independent follow-up",situation:"A reported issue needed follow-up.",action:"I independently checked the correction and followed up before release.",result:"The correction was verified before release.",keywords:["ownership"]};
assert.equal(service.selectHrRelevantCases([apiOnlyStory,englishOwnershipStory],ukrainianQuestion,englishJob)[0].id,englishOwnershipStory.id);
console.log("HR case prefilter checks passed: bilingual question/category matching, question priority over job overlap and no relevant story fallback.");

// Structured decoding is constrained to actual server-assigned IDs, including an empty-resume schema.
const jobSources=[{id:"vacancy_1",text:"Requirements: API testing"},{id:"vacancy_2",text:"Nice to have: SQL"}];
const cvSources=[{id:"resume_1",text:"I tested APIs using Postman."}];
const dynamicXray=domain.buildHrXrayModelSchema(jobSources,cvSources);
const modelShape={summary:"Test APIs.",knockoutFactors:[],hiddenPains:[],criteria:[{criterion:"API testing",priority:"must",sourceId:"vacancy_1",resumeSourceIds:["resume_1"]}],positioning:[]};
assert.equal(dynamicXray.safeParse(modelShape).success,true);
assert.equal(dynamicXray.safeParse({...modelShape,criteria:[{...modelShape.criteria[0],sourceId:"vacancy_999"}]}).success,false);
assert.equal(dynamicXray.safeParse({...modelShape,criteria:[{...modelShape.criteria[0],resumeSourceIds:["resume_999"]}]}).success,false);
const noResumeSchema=domain.buildHrXrayModelSchema(jobSources,[]);
assert.equal(noResumeSchema.safeParse({...modelShape,criteria:[{...modelShape.criteria[0],resumeSourceIds:[]}]}).success,true);
assert.equal(noResumeSchema.safeParse({...modelShape,criteria:[{...modelShape.criteria[0],resumeSourceIds:["resume_unavailable"]}]}).success,false);
const dynamicAnswer=domain.buildHrPrescreenModelSchema([{id:"case_1_action",text:"I checked the API."},{id:"case_1_result",text:"The mismatch was corrected."}]);
assert.equal(dynamicAnswer.safeParse({status:"ready",shortAnswer:"I checked the API.",longAnswer:"The mismatch was corrected.",evidenceSourceIds:["case_1_action","case_1_result"]}).success,true);
assert.equal(dynamicAnswer.safeParse({status:"ready",shortAnswer:"I checked the API.",longAnswer:"The mismatch was corrected.",evidenceSourceIds:["case_invented"]}).success,false);
for(const schema of [dynamicXray,noResumeSchema,dynamicAnswer]){
 const json=zodResponseFormat(schema,"bounded_test").json_schema.schema;
 let enumCount=0;
 function strict(node){if(!node||typeof node!=="object")return;if(node.type==="object"){assert.equal(node.additionalProperties,false);assert.deepEqual([...node.required].sort(),Object.keys(node.properties).sort());}if(node.enum)enumCount+=node.enum.length;Object.values(node).forEach(child=>Array.isArray(child)?child.forEach(strict):strict(child));}
 strict(json);assert(enumCount<1000);
}
const shortSources=Array.from({length:10},(_,index)=>({id:`vacancy_${index+1}`,text:`Line ${index+1}`}));
assert.deepEqual(domain.compactHrRecruitingSources(shortSources),shortSources,"Realistic short source arrays keep their IDs and quotes");
const manySources=[{id:"vacancy_1",text:"### Вимоги"},...Array.from({length:90},(_,index)=>({id:`vacancy_${index+2}`,text:`Перевірка сценарію ${index+1}`})),{id:"vacancy_92",text:"Nice to have: SQL"},{id:"vacancy_93",text:"Обов’язки: вести дефекти"},...Array.from({length:30},(_,index)=>({id:`vacancy_${index+94}`,text:`Уточнення задачі ${index+1}`}))];
const compacted=domain.compactHrRecruitingSources(manySources);
assert(compacted.length<=80);assert(compacted.every(source=>source.text.length<=800));
assert.equal(compacted.map(source=>source.text).join("\n"),manySources.map(source=>source.text).join("\n"),"Compaction preserves text and source order without truncating");
for(const heading of ["### Вимоги","Nice to have: SQL","Обов’язки: вести дефекти"])assert(compacted.some(source=>source.text===heading),"Semantic headings remain separate sources");
assert.throws(()=>domain.compactHrRecruitingSources(Array.from({length:81},(_,index)=>({id:`vacancy_${index+1}`,text:"### Requirements"}))));
const inlineSources=[{id:"vacancy_1",text:"Requirements: API testing"},{id:"vacancy_2",text:"### Вимоги"},{id:"vacancy_3",text:"Перевірка API"},{id:"vacancy_4",text:"Nice to have: SQL"},{id:"vacancy_5",text:"Обов’язки: підтримувати документацію"},{id:"vacancy_6",text:"Писати звіти"}];
assert.equal(hrRequirementPriority("vacancy_1",inlineSources,"must"),"must");
assert.equal(hrRequirementPriority("vacancy_3",inlineSources,"must"),"must");
assert.equal(hrRequirementPriority("vacancy_4",inlineSources,"must"),"nice");
assert.equal(hrRequirementPriority("vacancy_5",inlineSources,"must"),"secondary");
assert.equal(hrRequirementPriority("vacancy_6",inlineSources,"must"),"secondary");
console.log("HR runtime-source schema checks passed: bounded enums, strict/no-resume shape, original-order compaction, preserved Markdown/inline headings and optional priority safety.");

const maxJobSources=Array.from({length:80},(_,index)=>({id:`vacancy_${index+1}`,text:`Requirement ${index+1}`}));
const maxResumeSources=Array.from({length:80},(_,index)=>({id:`resume_${index+1}`,text:`Resume fact ${index+1}`}));
const maxSchemaJson=zodResponseFormat(domain.buildHrXrayModelSchema(maxJobSources,maxResumeSources),"max_enum_test").json_schema.schema;
let maxEnumCount=0;function countEnums(node){if(!node||typeof node!=="object")return;if(node.enum)maxEnumCount+=node.enum.length;Object.values(node).forEach(child=>Array.isArray(child)?child.forEach(countEnums):countEnums(child));}countEnums(maxSchemaJson);assert(maxEnumCount<1000);
assert.throws(()=>domain.buildHrXrayModelSchema([...maxJobSources,{id:"vacancy_81",text:"Extra"}],maxResumeSources));
const markdownSources=[{id:"vacancy_1",text:"**Requirements**"},{id:"vacancy_2",text:"API testing"},{id:"vacancy_3",text:"### Responsibilities"},{id:"vacancy_4",text:"Analyze requirements"},{id:"vacancy_5",text:"SQL is not required"}];
assert.equal(hrRequirementPriority("vacancy_2",markdownSources,"must"),"must");
assert.equal(hrRequirementPriority("vacancy_4",markdownSources,"must"),"secondary","The word requirements inside a responsibility is not a mandatory-qualification heading");
assert.equal(hrRequirementPriority("vacancy_5",markdownSources,"must"),"nice");
