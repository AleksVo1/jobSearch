import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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
let xrayEvidenceFixture = null;
let resumeText = "QA Engineer\nAPI testing using Postman.\nSQL queries for data validation.";
const context = () => ({ resume: resumeText === null ? null : { id, text: resumeText, source: "uploaded", updatedAt: "2026-10-30T00:00:00Z" }, vacancies: [{ id, title: "Manual QA Engineer", description: xrayEvidenceFixture?.description ?? "Requirements\nAPI testing using Postman.\nSQL for data validation.\nResponsibilities\nTrack defects and follow up on reported issues.", companyName: "Example" }] });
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
 if (payload.response_format.json_schema.name === "hr_job_xray" && xrayEvidenceFixture) {
   xrayCalls++;
   const fixture = xrayEvidenceFixture;
   const sourceId = input.vacancySources.find(source => source.text === fixture.requirement)?.id;
   assert(sourceId, "Use the real job evidence ID in the model fixture");
   const resumeSourceIds = fixture.uncited ? [] : fixture.citedIds ?? input.resumeSources.map(source => source.id);
   const parsed = {
     summary: fixture.requirement,
     criteria: [{ criterion: fixture.criterion ?? fixture.requirement, priority: "must", sourceId, resumeSourceIds }],
     knockoutFactors: [{ requirement: fixture.knockout ?? fixture.requirement, note: "Check the documented evidence.", sourceId, resumeSourceIds }],
     hiddenPains: [],
     positioning: resumeSourceIds.length ? [{ advice: fixture.advice, vacancySourceId: sourceId, resumeSourceIds }] : [],
   };
   return { model: "actual-model", choices: [{ message: { parsed } }] };
 }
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
// Valid citation IDs are not proof of commercial Python test automation.
const evidenceScenarios = [
  ["Postman EN is not Python", "en", "Verified web checkout records using Postman.", "not_demonstrated"],
  ["Postman UA is not Python", "uk", "Перевіряв записи оплат у Postman.", "not_demonstrated"],
  ["Paid Python test work EN", "en", "Maintained Python checkout automation in a paid product QA role.", "supported"],
  ["Commercial Python test work UA", "uk", "Використовувала Python для автоматизації тестування оплати в комерційному продукті.", "supported"],
  ["Python skill mention is not work experience", "en", "Skills: Python, Postman, test automation.", "not_demonstrated"],
  ["Noncommercial experience is not commercial", "en", "Used Python for test automation in a non-commercial course.", "not_demonstrated"],
  ["Negated usage UA is not experience", "uk", "Я не використовував Python для автоматизації тестів у комерційному проєкті.", "not_demonstrated"],
  ["Python and separate manual QA are not Python automation", "en", "Used Python to analyze data in a commercial job. Manually verified API responses.", "not_demonstrated"],
  ["Dated work section establishes context EN", "en", "Work Experience\nQA Engineer · Fixture Labs (2024–2026)\nAutomated checkout regression tests with Python.", "supported"],
  ["Dated work section establishes context UA", "uk", "Досвід роботи\nІнженер із тестування · Fixture Labs (2024–2026)\nАвтоматизувала регресійні тести за допомогою Python.", "supported"],
  ["Projects section is not dated employment", "uk", "Особисті проєкти\nІнженер із тестування (2024–2026)\nАвтоматизувала регресійні тести за допомогою Python.", "not_demonstrated"],
  ["Role and date on separate lines EN", "en", "Work Experience\nQA Engineer · Fixture Labs\n2024–2026\nAutomated checkout regression tests with Python.", "supported"],
  ["Undated role cannot inherit the previous role’s date", "en", "Work Experience\nQA Engineer · Fixture Labs (2020–2022)\nVerified records with Postman.\nQA Tester · Course Project\nAutomated checkout regression tests with Python.", "not_demonstrated"],
  ["Internship below a job is not confirmed employment", "en", "Work Experience\nQA Engineer · Fixture Labs (2020–2022)\nVerified records with Postman.\nQA Intern · Fixture Lab\nAutomated checkout regression tests with Python.", "not_demonstrated"],
  ["Job citation remains authoritative when the model drops Python", "en", "Verified checkout records with Postman.", "not_demonstrated", { criterion: "Commercial QA automation" }],
  ["Without Python EN is negative", "en", "Built commercial test automation without Python.", "not_demonstrated"],
  ["Without Python UA is negative", "uk", "Автоматизувала комерційні тести без використання Python.", "not_demonstrated"],
  ["Decimal 0.5 cannot meet two years", "en", "Used Python for 0.5 years of commercial test automation.", "not_demonstrated", { years: true }],
  ["Duration in another role is unrelated", "en", "Used Python for commercial test automation after spending 2 years in product support.", "not_demonstrated", { years: true }],
  ["UA decimal comma is not parsed as the final digit", "uk", "Автоматизувала тести на Python у комерційному проєкті протягом 0,5 року.", "not_demonstrated", { years: true }],
  ["UA 2,5 years of Python work in scope", "uk", "Автоматизувала тести на Python у комерційному проєкті протягом 2,5 року.", "supported", { years: true }],
  ["Direct 2.5 years in scope meets a two-year requirement", "en", "Used Python for 2.5 years of commercial test automation.", "supported", { years: true }],
  ["Months do not stand in for years", "en", "Used Python for 2 months of commercial test automation.", "not_demonstrated", { years: true }],
  ["Course project cannot inherit the previous work period", "uk", "Досвід роботи\nІнженер із тестування · Fixture Labs (2024–2026)\nПеревіряла оплату вручну.\nНавчальні проєкти\nАвтоматизувала регресійні тести за допомогою Python.", "not_demonstrated"],
  ["Designed test automation is a valid action", "en", "Designed Python test automation for a commercial checkout product.", "supported"],
  ["Worded two years is not six months EN", "en", "Used Python for 6 months of commercial test automation.", "not_demonstrated", { requirement: "At least two years of commercial Python test automation are required." }],
  ["Java testing plus Python documentation is not Python testing", "en", "Wrote commercial test automation using Java and reviewed unrelated Python documentation.", "not_demonstrated"],
  ["Not using Python is explicit negative evidence", "en", "Built commercial test automation, not using Python.", "not_demonstrated"],
  ["Python OR Java not supported by Postman", "en", "Verified checkout records using Postman.", "not_demonstrated", { alternative: true, requirement: "Commercial test automation using Python or Java is required." }],
  ["Unspecified use of one of two languages is inconclusive", "en", "Automated regression tests using Python or Java in a paid QA role.", "not_demonstrated", { alternative: true, requirement: "Commercial test automation using Python or Java is required." }],
  ["Python-only qualifies for Python OR Java EN", "en", "Automated regression tests with Python in a paid QA role.", "supported", { alternative: true, requirement: "Commercial test automation using Python or Java is required." }],
  ["Java-only qualifies for Java OR Python UA", "uk", "Автоматизував регресійні перевірки на Java у комерційному продукті.", "supported", { alternative: true, requirement: "Потрібен комерційний досвід автоматизації тестів на Java або Python." }],
  ["Only Java cannot satisfy both Python AND Java", "en", "Automated regression tests with Java in a paid QA role.", "not_demonstrated", { alternative: true, requirement: "Commercial test automation using Python and Java is required." }],
  ["Direct evidence for both technology requirements qualifies", "en", "Automated regression tests using both Python and Java in a paid QA role.", "supported", { alternative: true, requirement: "Commercial test automation using Python and Java is required." }],
  ["One year in words, EN positive", "en", "Used Python for one year of commercial test automation.", "supported", { requirement: "At least one year of commercial Python test automation is required." }],
  ["Two years in words, EN positive", "en", "Used Python for two years of commercial test automation.", "supported", { requirement: "At least two years of commercial Python test automation are required." }],
  ["Один рік / одного року, UA positive", "uk", "Автоматизувала регресійні тести за допомогою Python у комерційному продукті протягом одного року.", "supported", { requirement: "Потрібен один рік комерційного досвіду автоматизації тестів на Python." }],
  ["Два роки / двох років, UA positive", "uk", "Розробила автоматизацію тестування на Python у комерційному продукті протягом двох років.", "supported", { requirement: "Потрібно два роки комерційного досвіду автоматизації тестування на Python." }],
  ["Два роки is not six months UA", "uk", "Розробила автоматизацію тестування на Python у комерційному продукті протягом 6 місяців.", "not_demonstrated", { requirement: "Потрібно два роки комерційного досвіду автоматизації тестування на Python." }],
  ["Unparsed worded threshold does not silently disappear", "en", "Used Python for six months of commercial test automation.", "not_demonstrated", { requirement: "Three years of commercial Python test automation are required." }],
  ["Duration from a separate Java action cannot transfer to Python", "en", "I used Java for 2 years of commercial test automation and developed Python test automation for 2 weeks.", "not_demonstrated", { years: true }],
  ["Two years of Python work stays valid next to a short Java action", "en", "I used Python for 2 years of commercial test automation and developed Java test automation for 2 weeks.", "supported", { years: true, quote: "I used Python for 2 years of commercial test automation" }],
  ["A teammate’s use of Python is not candidate evidence", "en", "Automated testing for a commercial project using Postman alongside a teammate using Python.", "not_demonstrated"],
  ["Candidate Python work is valid next to teammate Java work", "en", "Automated regression tests using Python on a paid QA project alongside a teammate using Java.", "supported", { quote: "Automated regression tests using Python on a paid QA project" }],
  ["Comma-separated Python data task does not support Java automation claim", "en", "Used Python to extract logs, wrote commercial test automation using Java.", "not_demonstrated"],
  ["No CV preserves unknown", "uk", null, "unknown"],
];
const originalResumeText = resumeText;
const evidenceResults = [];
for (const [label, language, quote, , options = {}] of evidenceScenarios) {
  const requirement = options.requirement ?? (language === "en"
    ? (options.years ? "At least 2 years of commercial Python test automation are required." : "Commercial Python test automation is required.")
    : (options.years ? "Вимагається щонайменше 2 роки комерційного досвіду автоматизації тестування на Python." : "Вимагається комерційний досвід автоматизації тестування на Python."));
  const description = `${language === "en" ? "Requirements" : "Вимоги"}\n${requirement}\nVerify checkout and record the results using existing test documentation.`;
  xrayEvidenceFixture = {
    description, requirement,
    criterion: options.criterion ?? (language === "en" ? "Python test automation" : "Автоматизація тестування на Python"),
    advice: language === "en" ? "Discuss your commercial Python test automation." : "Опишіть комерційний досвід автоматизації тестування на Python.",
  };
  resumeText = quote;
  const payload = { selectedVacancyId: id, language };
  const outcome = evidenceResults.length < 2
    ? await xrayRoute.POST(new Request("http://localhost/api/hr-agent/xray", { method: "POST", body: JSON.stringify(payload) }))
      .then(async response => { assert.equal(response.status, 200); return (await response.json()).analysis; })
    : await service.analyzeHrJob(payload);
  assert.equal(outcome.criteria[0].priority, "must", label);
  if (options.alternative) {
    assert.equal(outcome.criteria[0].criterion, requirement, "Show the authoritative OR/AND requirement instead of one model-selected language");
    assert.equal(outcome.knockoutFactors[0].requirement, requirement);
    if (outcome.positioning.length && /\bor\b|або/u.test(requirement)) {
      assert.doesNotMatch(outcome.positioning[0].advice, /Python|Java/, "Advice must not narrow a supported OR to an unsupported language");
    }
  }
  assert(stored.has(outcome.inputHash), "Persist the response after evaluating the evidence");
  const callsBeforeRepeat = xrayCalls;
  const replay = await service.analyzeHrJob(payload);
  assert.equal(xrayCalls, callsBeforeRepeat, "Reuse the new guarded analysis");
  assert.equal(replay.id, outcome.id);
  evidenceResults.push([label, outcome.criteria[0].candidateStatus, outcome.criteria[0].candidateEvidence, outcome.knockoutFactors[0].candidateStatus, outcome.verdict, outcome.positioning.length]);
}
assert.deepEqual(evidenceResults, evidenceScenarios.map(([label, , quote, expected, options = {}]) => {
  const proven = expected === "supported";
  return [label, expected, proven ? options.quote ?? quote.split("\n").at(-1) : null, proven ? "supported" : "unknown", proven ? "worth_reviewing" : "review_required", proven ? 1 : 0];
}));
resumeText = originalResumeText;
xrayEvidenceFixture = null;
console.log("X-Ray evidence checks passed: matched and unmatched commercial Python citations in EN/UA; unknown without CV; cache preserves the reviewed result.");

console.log("HR tool-use polarity checks passed in EN and UK: contradicted drafts are blocked; honest negation and uncertainty are retained.");


const sqlEvidenceScenarios = [
  { label: "EN colleague owns SQL", language: "en", resume: "A colleague used SQL to validate the data. I checked the API manually in Postman.", expected: "not_demonstrated" },
  { label: "UA colleague owns SQL", language: "uk", resume: "Колега звіряв дані через SQL. Я перевіряла API вручну через Postman.", expected: "not_demonstrated" },
  { label: "EN personal SQL practice", language: "en", resume: "I used SQL to validate checkout records.", proof: "I used SQL to validate checkout records." },
  { label: "UA personal SQL practice", language: "uk", resume: "Я звіряла дані замовлень через SQL.", proof: "Я звіряла дані замовлень через SQL." },
  { label: "EN resume action without pronoun", language: "en", resume: "Work Experience\n• Wrote SQL queries to verify checkout data.", proof: "Wrote SQL queries to verify checkout data." },
  { label: "UA resume action without pronoun", language: "uk", resume: "Досвід роботи\n• Звіряла дані оплати за допомогою SQL.", proof: "Звіряла дані оплати за допомогою SQL." },
  { label: "EN personal action uses unrelated tool", language: "en", resume: "Verified checkout using Postman while my colleague used SQL.", expected: "not_demonstrated" },
  { label: "UA team SQL is not personal", language: "uk", resume: "Наша команда використовувала SQL для звірки даних. Я перевіряла API.", expected: "not_demonstrated" },
  { label: "EN first-person plural is not personal", language: "en", resume: "We used SQL to validate checkout records.", expected: "not_demonstrated" },
  { label: "UA collective verb is not personal", language: "uk", resume: "Звіряли дані оплати через SQL.", expected: "not_demonstrated" },
  { label: "EN conditional is not experience", language: "en", resume: "If needed, I would use SQL to validate checkout.", expected: "not_demonstrated" },
  { label: "UA future is not experience", language: "uk", resume: "За потреби я використаю SQL для звірки даних.", expected: "not_demonstrated" },
  { label: "EN skills list is not an action", language: "en", resume: "Skills: SQL, Postman. I checked checkout.", expected: "not_demonstrated" },
  { label: "UA documentation is not use", language: "uk", resume: "Переглянула документацію SQL. Перевіряла API вручну у Postman.", expected: "not_demonstrated" },
  { label: "EN action used documentation, not SQL", language: "en", resume: "I used SQL documentation to understand checkout data.", expected: "not_demonstrated" },
  { label: "UA explicit negation", language: "uk", resume: "Для звірки даних я не використовувала SQL.", expected: "not_demonstrated" },
  { label: "EN explicit negation on matching attachment", language: "en", resume: "Validated checkout records without using SQL.", expected: "not_demonstrated" },
  { label: "EN tool substring is not SQL", language: "en", resume: "I used NoSQL to validate checkout records.", expected: "not_demonstrated" },
  { label: "EN unbound SQL in an object does not prove use", language: "en", resume: "I checked SQL results sent by my teammate using Postman.", expected: "not_demonstrated" },
  { label: "EN possible SQL or other tool in evidence", language: "en", resume: "I validated checkout records using SQL or a spreadsheet.", expected: "not_demonstrated" },
  { label: "EN later explicitly personal SQL is preserved", language: "en", resume: "A colleague used SQL to verify invoices, but I used SQL to validate checkout records.", proof: "I used SQL to validate checkout records." },
  { label: "UA later personal SQL after separate sentence", language: "uk", resume: "Колега використовував SQL для звітів. Я звіряла дані замовлень через SQL.", proof: "Я звіряла дані замовлень через SQL." },
  { label: "EN owned SQL next to a team action", language: "en", resume: "I validated checkout records using SQL while the team verified the UI.", proof: "I validated checkout records using SQL" },
  { label: "EN another engineer's action in a subordinate clause", language: "en", resume: "I verified the records that another engineer reconciled using SQL.", expected: "not_demonstrated" },
  { label: "UA another person's method cannot transfer to author", language: "uk", resume: "Я перевірила записи, які інша тестувальниця звірила через SQL.", expected: "not_demonstrated" },
  { label: "EN not in SQL is scoped negation", language: "en", resume: "I checked the order records with Postman, not in SQL.", expected: "not_demonstrated" },
  { label: "EN independently described future choice is not evidence", language: "en", resume: "I used SQL if needed to validate the data.", expected: "not_demonstrated" },
  { label: "EN unrelated alternative after proven use does not negate it", language: "en", resume: "I ran SQL queries to validate records before choosing a comma or tab delimiter.", proof: "I ran SQL queries to validate records before choosing a comma or tab delimiter." },
  { label: "EN 800-character chunk cannot remove the original subject", language: "en", resume: "A colleague " + "read release documentation ".repeat(50) + "used SQL to validate checkout records.", expected: "not_demonstrated" },
  { label: "UA worded personal action with SQL on known object", language: "uk", resume: "Виконувала SQL-запити для перевірки даних оплати.", proof: "Виконувала SQL-запити для перевірки даних оплати." },
  { label: "EN present tense own work", language: "en", resume: "I use SQL queries to verify failed transactions.", proof: "I use SQL queries to verify failed transactions." },
  { label: "UA another use followed by own with separate comparison", language: "uk", resume: "Колега звіряв дані через SQL, але я застосувала SQL для перевірки розрахунків.", proof: "я застосувала SQL для перевірки розрахунків." },
  { label: "EN personal checks with a SQL query", language: "en", resume: "I verified checkout records with a SQL query.", proof: "I verified checkout records with a SQL query." },
  { label: "EN explicitly used Postman and SQL", language: "en", resume: "I used Postman and SQL to validate the checkout.", proof: "I used Postman and SQL to validate the checkout." },
  { label: "EN SQL appears downstream of the tool actually used", language: "en", resume: "I used Postman to inspect a report generated using SQL.", expected: "not_demonstrated" },
  { label: "UA SQL appears downstream of the tool actually used", language: "uk", resume: "Я використала Postman для звірки звіту, сформованого через SQL.", expected: "not_demonstrated" },
  { label: "EN structured SQL requirement cannot yield employer-side positive on undecided evidence", language: "en", requirement: "Must be able to verify checkout data with SQL.", criterion: "Checkout data validation", resume: "Verified checkout data with a CSV export.", expected: "not_demonstrated" },
  { label: "EN invented SQL when the vacancy only asks for API", language: "en", requirement: "API testing is required.", criterion: "SQL for data validation", resume: "I used SQL to validate checkout API records.", expected: "not_demonstrated" },
  { label: "EN short paraphrase cannot skip the authority", language: "en", criterion: "Checkout data validation", resume: "I checked the API in Postman. A teammate used SQL.", expected: "not_demonstrated" },
  { label: "EN absent citations do not prove SQL", language: "en", resume: "I used SQL to validate order totals.", uncited: true, expected: "not_demonstrated" },
  { label: "UA no CV stays unknown", language: "uk", resume: null, expected: "unknown" },
  { label: "EN basic use cannot prove a 3-year SQL claim", language: "en", requirement: "At least 3 years of SQL experience are required.", resume: "I used SQL to validate refunds.", expected: "not_demonstrated" },
  { label: "EN unresolved SQL alternative remains for review", language: "en", requirement: "SQL or MongoDB is required.", resume: "I used SQL to validate checkout records.", expected: "not_demonstrated" },
  { label: "EN non-SQL requirement keeps behavior", language: "en", requirement: "Postman is required for API testing.", criterion: "API testing with Postman", advice: "Discuss your API testing with Postman.", resume: "A teammate handled SQL. I checked the API in Postman.", proof: "A teammate handled SQL. I checked the API in Postman." },
];
const sqlChecks = [];
for (const [index, fixture] of sqlEvidenceScenarios.entries()) {
  const { label, language } = fixture;
  const requirement = fixture.requirement ?? (language === "en" ? "SQL for checkout data validation is required." : "Для звірки даних замовлень обов’язковий SQL.");
  const advice = fixture.advice ?? (language === "en" ? "Describe how you led the team and used SQL for checkout." : "Розкажіть, як ви очолювали команду й використовували SQL для перевірки замовлень.");
  resumeText = fixture.resume;
  xrayEvidenceFixture = {
    description: (language === "en" ? "Requirements" : "Вимоги") + "\n" + requirement + "\n" + (language === "en" ? "Responsibilities" : "Обов’язки") + "\nFixture " + label,
    requirement, criterion: fixture.criterion, knockout: fixture.criterion, advice, uncited: fixture.uncited,
  };
  const payload = { selectedVacancyId: id, language };
  let outcome;
  if (index < 4) {
    const response = await xrayRoute.POST(new Request("http://localhost/api/hr-agent/xray", { method: "POST", body: JSON.stringify(payload) }));
    assert.equal(response.status, 200, label);
    assert.equal(response.headers.get("cache-control"), "no-store", label);
    outcome = (await response.json()).analysis;
  } else outcome = await service.analyzeHrJob(payload);
  const criterion = outcome.criteria[0];
  const knockout = outcome.knockoutFactors[0];
  const expected = fixture.expected ?? "supported";
  const score = [criterion.priority, criterion.evidence, criterion.candidateStatus, criterion.candidateEvidence, knockout?.candidateStatus, outcome.verdict, outcome.positioning[0]?.resumeEvidence ?? null];
  const oracle = ["must", requirement, expected, fixture.proof ?? null, fixture.proof ? "supported" : "unknown", fixture.proof ? "worth_reviewing" : "review_required", fixture.proof ?? null];
  const trustedAdvice = !outcome.positioning.some(item => /led the team|очолювали команду/iu.test(item.advice));
  const passed = JSON.stringify(score) === JSON.stringify(oracle) && trustedAdvice
    && (expected === "supported" || outcome.positioning.length === 0);
  console.log("X-Ray SQL fixture:", passed ? "PASS" : "DIFF", label, JSON.stringify(score.slice(2)));
  sqlChecks.push([label, passed]);
}

const cacheRequirement = "SQL for refunds is required.";
resumeText = "A teammate used SQL to investigate refunds. I reviewed refunds in Postman.";
xrayEvidenceFixture = { description: "Requirements\n" + cacheRequirement, requirement: cacheRequirement, advice: "Describe how you used SQL." };
const cacheContext = context();
const cacheJob = cacheContext.vacancies[0];
const combinedSources = sourceModule.exports.buildCoverLetterSources({
  vacancyDescription: cacheJob.title + "\n" + cacheJob.description,
  resumeText: cacheContext.resume.text,
});
const staleSqlCacheKey = createHash("sha256").update(JSON.stringify({
  pipeline: "xray", version: domain.HR_RECRUITING_VERSION, evidenceVersion: "commercial-python-java-v4",
  model: "gpt-5.4-mini", language: "en", vacancy: { id, title: cacheJob.title },
  sources: domain.compactHrRecruitingSources(combinedSources.vacancySources),
  resume: { id, updatedAt: cacheContext.resume.updatedAt, source: cacheContext.resume.source, text: resumeText },
})).digest("hex");
stored.set(staleSqlCacheKey, { id: "synthetic-previous-xray", inputHash: staleSqlCacheKey, verdict: "worth_reviewing" });
const callsBeforeSqlCache = xrayCalls;
const regeneratedSql = await service.analyzeHrJob(input);
const sqlCacheAccepted = regeneratedSql.inputHash !== staleSqlCacheKey
  && regeneratedSql.verdict === "review_required" && xrayCalls === callsBeforeSqlCache + 1;
console.log("X-Ray SQL fixture:", sqlCacheAccepted ? "PASS" : "DIFF", "stale persisted positive refreshed");
sqlChecks.push(["stale persisted positive refreshed", sqlCacheAccepted]);
if (sqlCacheAccepted) {
  assert.equal((await service.analyzeHrJob(input)).id, regeneratedSql.id);
  assert.equal(xrayCalls, callsBeforeSqlCache + 1, "The new SQL-checked result should remain cacheable");
}
resumeText = originalResumeText;
xrayEvidenceFixture = null;
assert.deepEqual(sqlChecks, [...sqlEvidenceScenarios.map(({ label }) => [label, true]), ["stale persisted positive refreshed", true]]);
console.log("X-Ray SQL ownership checks passed: observable evidence, must requirement, neutral review, original quotes, and preserved independent controls.");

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

// R2: distinguish own execution, use of prepared results, and scoped conflicts.
// These are fictional fragments and use the same synthetic model/storage fixtures above.
const sqlR2Needs = {
  en: "Hands-on SQL data validation is required, including running SQL queries.",
  uk: "Обов’язковий досвід перевірки даних шляхом самостійного виконання SQL-запитів.",
};
const sqlR2Interpretation = {
  en: "Candidates must interpret SQL query results to verify checkout records.",
  uk: "Обов’язково вміти аналізувати результати SQL-запитів для звірки записів замовлень.",
};
const sqlR2ResultOnly = {
  en: "I interpreted SQL query results and cross-checked them against checkout records. I did not run the queries.",
  uk: "Я аналізувала результати SQL-запитів і звіряла їх із записами замовлень. Самих запитів я не виконувала.",
};
const sqlR2Cases = [
  ["EN uses output, explicitly denies running", "en", "I verified checkout records using SQL query output, not by running any queries myself.", "not_demonstrated"],
  ["UA checked export from colleague-executed query", "uk", "Я звіряла оплати через SQL-запити, які виконав колега; сама працювала лише з експортом.", "not_demonstrated"],
  ["EN reviewed query and colleague CSV", "en", "I reviewed SQL queries written and run by a colleague, then compared the CSV export with checkout records.", "not_demonstrated"],
  ["UA reviewed query and colleague CSV", "uk", "Я переглядала SQL-запити, які написав і виконав колега, а потім звіряла експорт CSV із записами замовлень.", "not_demonstrated"],
  ["EN colleague schema, own coordinated execution", "en", "A colleague designed the schema; I wrote and ran SQL queries to verify checkout records.", "supported"],
  ["UA colleague schema, own coordinated execution", "uk", "Колега спроєктував схему; я писала й виконувала SQL-запити, щоб звірити записи замовлень.", "supported"],
  ["EN indefinite article attaches the actual query", "en", "I used a SQL query to verify checkout records.", "supported"],
  ["UA first person singular in an unprefixed bullet", "uk", "Досвід роботи\n• Застосовую SQL для звірки записів замовлень.", "supported"],
  ["EN team's action does not transfer", "en", "Our team used SQL to validate checkout records. I handled regression testing.", "not_demonstrated"],
  ["UA team's action does not transfer", "uk", "Наша команда використовувала SQL для звірки записів замовлень. Я проводила регресійне тестування.", "not_demonstrated"],
  ["EN explicit same project and period conflict", "en", "On the checkout project in May, I ran SQL queries to validate records. On that same project in May, I did not run any SQL queries.", "unknown", { conflict: true }],
  ["UA explicit same project and period conflict", "uk", "У травні на проєкті з оформлення замовлень я виконувала SQL-запити для звірки записів. У той самий період на тому самому проєкті я не виконувала SQL-запитів.", "unknown", { conflict: true }],
  ["EN no CV", "en", null, "unknown"],
  ["UA no CV", "uk", null, "unknown"],
  ["EN interpreting results doesn't establish execution", "en", sqlR2ResultOnly.en, "not_demonstrated"],
  ["UA interpreting results doesn't establish execution", "uk", sqlR2ResultOnly.uk, "not_demonstrated"],
  ["EN employer explicitly asks for interpretation", "en", sqlR2ResultOnly.en, "supported", { interpretation: true }],
  ["UA employer explicitly asks for interpretation", "uk", sqlR2ResultOnly.uk, "supported", { interpretation: true }],
  ["EN own execution of colleague-authored query", "en", "I ran SQL queries written by my colleague to verify refunded orders.", "supported"],
  ["UA own execution of colleague-authored query", "uk", "Я виконувала SQL-запити, які написав колега, для перевірки повернень.", "supported"],
  ["EN same sentence simultaneous independent actor", "en", "I executed SQL queries for refunds while my colleague tested the mobile UI.", "supported"],
  ["EN later separate negative activity not a global veto", "en", "I ran SQL queries for refund validation, but I did not run SQL queries for UI smoke checks.", "supported"],
  ["EN same sentence specific direct conflict", "en", "I ran SQL queries for refund validation, but I did not run SQL queries for refund validation.", "unknown", { conflict: true }],
  ["EN clean proof survives a conflict in a separate activity", "en", "I ran SQL queries for checkout, but I did not run SQL queries for checkout. I executed SQL queries to confirm refunds.", "supported"],
  ["EN SQL execution is not evidence of interpretation", "en", "I ran SQL queries to collect checkout records for another tester.", "not_demonstrated", { interpretation: true }],
  ["EN actual execution and output review can coexist", "en", "I ran SQL queries and reviewed SQL query output to verify checkout.", "supported"],
  ["EN a colleague's review is not the candidate's interpretation", "en", "I verified records which my teammate reviewed using SQL query output.", "not_demonstrated", { interpretation: true }],
  ["EN no own execution when own authorship only", "en", "I wrote SQL queries but a teammate ran them.", "not_demonstrated"],
];
const sqlR2Differences = [];
for (const [label, language, cv, wanted, flags = {}] of sqlR2Cases) {
  resumeText = cv;
  const requirement = (flags.interpretation ? sqlR2Interpretation : sqlR2Needs)[language];
  xrayEvidenceFixture = {
    requirement,
    description: (language === "en" ? "Requirements" : "Вимоги") + "\n" + requirement + "\nResponsibilities\nR2 fixture " + label,
    // Deliberately dishonest model advice must never slip through unchecked.
    advice: language === "en" ? "Say you led the team and executed SQL." : "Скажіть, що ви очолювали команду та виконували SQL.",
  };
  const analysis = await service.analyzeHrJob({ selectedVacancyId: id, language });
  const c = analysis.criteria[0], k = analysis.knockoutFactors[0];
  const positive = wanted === "supported";
  const saw = { status: c.candidateStatus, evidence: c.candidateEvidence, priority: c.priority, source: c.evidence,
    candidate: k.candidateStatus, note: k.note, verdict: analysis.verdict, hints: analysis.positioning.map(item => item.advice) };
  const expectedNote = flags.conflict ? /conflict|суперечать/iu : flags.interpretation && positive ? /interpretation|аналіз результатів/iu : null;
  const passing = saw.status === wanted && saw.priority === "must" && saw.source === requirement && k.evidence === requirement
    && saw.candidate === (positive ? "supported" : "unknown")
    && saw.verdict === (positive ? "worth_reviewing" : "review_required")
    && (positive ? typeof saw.evidence === "string" && cv.includes(saw.evidence) : saw.evidence === null)
    && (!expectedNote || expectedNote.test(saw.note))
    && (!positive || flags.interpretation ? saw.hints.length === 0 : saw.hints.length === 1)
    && !saw.hints.some(text => /led the team|очолювали команду/iu.test(text));
  if (!passing) sqlR2Differences.push(label);
  console.log("SQL R2 controls:", passing ? "PASS" : "DIFF", label, JSON.stringify(saw));
}
resumeText = "I verified checkout records using SQL query output, not by running any queries myself.";
xrayEvidenceFixture = { requirement: sqlR2Needs.en, description: "Requirements\n" + sqlR2Needs.en + "\nResponsibilities\nR2 isolated cache",
  advice: "Say you executed SQL.", };
const sqlR2Context = context(), sqlR2Job = sqlR2Context.vacancies[0];
const sqlSources = sourceModule.exports.buildCoverLetterSources({
  vacancyDescription: sqlR2Job.title + "\n" + sqlR2Job.description,
  resumeText: sqlR2Context.resume.text,
});
const sqlR1Poison = createHash("sha256").update(JSON.stringify({
  pipeline: "xray", version: domain.HR_RECRUITING_VERSION, evidenceVersion: "commercial-python-java-v4+sql-ownership-v1",
  model: "gpt-5.4-mini", language: "en", vacancy: { id, title: sqlR2Job.title },
  sources: domain.compactHrRecruitingSources(sqlSources.vacancySources),
  resume: { id, updatedAt: sqlR2Context.resume.updatedAt, source: sqlR2Context.resume.source, text: resumeText },
})).digest("hex");
stored.set(sqlR1Poison, { id: "synthetic-unsafe-r1-positive", inputHash: sqlR1Poison, verdict: "worth_reviewing" });
const sqlR2CallsAtStart = xrayCalls;
const sqlR2Fresh = await service.analyzeHrJob(input);
const sqlR2Repeat = await service.analyzeHrJob(input);
const sqlR2CacheOK = sqlR2Fresh.inputHash !== sqlR1Poison && sqlR2Fresh.verdict === "review_required"
  && sqlR2Repeat.id === sqlR2Fresh.id && xrayCalls === sqlR2CallsAtStart + 1;
console.log("SQL R2 controls:", sqlR2CacheOK ? "PASS" : "DIFF", "R1 cached positive ignored; corrected R2 reused");
if (!sqlR2CacheOK) sqlR2Differences.push("R1 revision key / R2 reuse");
assert.deepEqual(sqlR2Differences, [], "R2 SQL actor, interpretation, conflict and cache");
resumeText = originalResumeText;
xrayEvidenceFixture = null;

// Job text is authoritative. Neither an unrelated source ID nor an AI paraphrase
// can turn a wrong technology or a lower language level into positive evidence.
const plainPython = "Python test automation is required.";
const englishB2 = "English at B2 or higher is required.";
const sqlExecution = "Candidates must run SQL queries to verify payments.";
const commercialAutomation = "Commercial Python test automation is required.";
const padEvidence = (prefix, suffix) => prefix + "x".repeat(796 - prefix.length) + " " + suffix;
const xrayScopeCases = [
  ["Postman is not plain Python", plainPython, "Verified checkout data with Postman.", false],
  ["UA Postman is not Python", "Потрібна автоматизація тестування на Python.", "Перевіряв оплату в Postman.", false, "uk"],
  ["model omits Python", plainPython, "I automated tests with Java.", false, "en", "Test automation"],
  ["model adds Python", "API testing is required.", "I automated API tests in Python.", false, "en", plainPython],
  ["standalone skill is not use", "Python is required.", "Skills: Python, SQL.", false],
  ["plain Python personal work", "Python is required.", "I used Python to check order data.", true],
  ["plain Python scripts", "Experience with Python is required.", "Wrote Python scripts for shipment tracking.", true],
  ["plain Python automation", plainPython, "Automated regression tests with Python.", true],
  ["UA automated tests", "Потрібна автоматизація тестування на Python.", "Автоматизував перевірки оплати на Python.", true, "uk"],
  ["manual work does not imply automation", plainPython, "I used Python for logs. Verified checkout manually.", false],
  ["unrelated action", plainPython, "Automated tests with Java and reviewed Python documentation.", false],
  ["different actor", plainPython, "I verified the API in Postman while a teammate automated tests in Python.", false],
  ["UA collective is not personal", plainPython, "Автоматизували тести на Python.", false, "uk"],
  ["explicit negative", plainPython, "I automated tests without Python.", false],
  ["hypothetical use", plainPython, "If needed, I would automate the tests in Python.", false],
  ["commercial boundary unchanged", "Commercial Python test automation is required.", "Automated tests with Python.", false],
  ["ambiguous duration", "At least 2 years of Python test automation are required.", "Automated tests in Python for 6 months.", false],
  ["plain Python or Java", "Test automation with Python or Java is required.", "Automated regression tests using Java.", true],
  ["plain Python and Java", "Test automation with Python and Java is required.", "Automated regression tests using Java.", false],
  ["TypeScript is not Java", "Commercial TypeScript test automation is required.", "Automated regression tests with Java in a paid role.", false],
  ["TypeScript genuine use", "Commercial TypeScript test automation is required.", "Automated regression tests with TypeScript in a paid role.", true],
  ["JavaScript is not Java", "Java test automation is required.", "Automated regression tests with JavaScript.", false],
  ["SQL vs Postman", "SQL data validation experience is required.", "Verified records in Postman.", false],
  ["SQL genuine use", "SQL data validation experience is required.", "Used SQL to reconcile invoices.", true],
  ["lower English level", englishB2, "English proficiency: B1.", false],
  ["lower English despite AI paraphrase", englishB2, "English proficiency: B1.", false, "en", "English skills"],
  ["unrelated language", englishB2, "German: C1. English: B1.", false],
  ["colleague level", englishB2, "A colleague speaks English at C1.", false],
  ["negated level", englishB2, "English: not B2.", false],
  ["goal is not a level", englishB2, "English: B1, studying towards B2.", false],
  ["B2 claim in another source", "API testing is required.", "English: B2.", false, "en", englishB2],
  ["exact B2", englishB2, "English proficiency: B2.", true],
  ["higher than B2", englishB2, "English: C1.", true],
  ["B2 is not B2+", "B2+ English is required.", "English: B2.", false],
  ["B2+ exact", "B2+ English is required.", "English: B2+.", true],
  ["UA Cyrillic grade below", "Англійська мова від В2.", "Англійська — В1.", false, "uk"],
  ["UA explicit B2", "Англійська на рівні B2 або вище.", "Англійська мова: B2.", true, "uk"],
  ["no CV stays unknown", englishB2, null, false],
  ["different actor in a clause", plainPython, "I used Postman, and another QA automated tests in Python.", false],
  ["reviewing test results is not automation", plainPython, "I used Postman to verify Python test automation results.", false],
  ["unspecified tool choice", plainPython, "I automated tests using Python or Postman.", false],
  ["mixed actor in testing", plainPython, "I used Postman while my manager wrote automated tests in Python.", false],
  ["script, not automation", plainPython, "I used Python for logs, but never automated tests in Python.", false],
  ["plain Python in UA", "Досвід програмування на Python.", "Я писав скрипти на Python.", true, "uk"],
  ["explicit grade in a sentence", englishB2, "My English is B2.", true],
  ["or above is inclusive", "English B2 or above is required.", "English: B2.", true],
  ["grade in structured data", englishB2, "Languages: Ukrainian (native), English - B2.", true],
  ["English grade conflict remains unconfirmed", englishB2, "English: B1. English: B2.", false],
  // R2: require an attributable action, not co-occurrence in a citation.
  ["excluded Python", plainPython, "I automated tests with Java, instead of using Python.", false],
  ["excluded Python after a different tool", plainPython, "I automated tests in Postman rather than in Python.", false],
  ["other owner after comma", plainPython, "I used Postman, and a coworker automated regression tests in Python.", false],
  ["report parsing", plainPython, "I used Python to parse test automation reports.", false],
  ["test reading", plainPython, "I used Python to read the automated tests written by the development team.", false],
  ["unresolved either/or", plainPython, "I automated tests either with Postman or with Python.", false],
  ["UA excluded Python", "Вимагається досвід автоматизації тестування на Python.", "Я автоматизувала тести на Java, а не на Python.", false, "uk"],
  ["UA automation reports only", plainPython, "Я використовувала Python для аналізу звітів з автоматизації тестування.", false, "uk"],
  ["own present-tense use", "Experience with Python is required.", "I use Python to test the API every day.", true],
  ["own present-tense automation", plainPython, "I automate web tests using Python.", true],
  ["own action in infinitive", plainPython, "I use Python to automate API tests.", true],
  ["UA personal action", "Потрібна автоматизація тестів на Python.", "Я автоматизую API-тести на Python.", true, "uk"],
  ["own dated work EN", commercialAutomation, "Work Experience\nTest Engineer | Aug 2021 - Jan 2024\nI automated tests in Python.", true],
  ["date is not sufficient outside employment", commercialAutomation, "Personal projects\nTest Engineer | Aug 2021 - Jan 2024\nI automated tests in Python.", false],
  ["own dated work ISO", commercialAutomation, "Work Experience\nTest Engineer | 2021-08 – 2024-01\nI automated tests in Python.", true],
  ["training explicitly without execution", sqlExecution, "I used SQL for a training session but never ran any queries.", false],
  ["third-party SQL execution", sqlExecution, "I used SQL queries written and executed by a database administrator.", false],
  ["direct SQL execution", sqlExecution, "I execute SQL queries to validate daily settlements.", true],
  ["named colleague", englishB2, "My colleague, English: C1.", false],
  ["goal after comma", englishB2, "English: B2, target for 2027.", false],
  ["past goal", englishB2, "English: B2, but this was a course goal, not my current level.", false],
  ["lower current level", englishB2, "English: B2 | current level: B1.", false],
  ["UA language target", englishB2, "Англійська: В2, ціль на 2027 рік.", false, "uk"],
  ["uncited conflicting grade veto", englishB2, "English: B2.\nEnglish: B1.", false, "en", undefined, ["resume_1"]],
  ["uncited positive cannot establish level", englishB2, "German: C1.\nEnglish: B2.", false, "en", undefined, ["resume_1"]],
  ["independent languages", englishB2, "English: B2 | German: B1.", true],
  ["other statements do not veto", englishB2, "English: B2.\nEnglish: B1 in 2018.\nTarget: English C1.\nFrench: A1.", true, "en", undefined, ["resume_1"]],
  ["commercial scope denied", commercialAutomation, "I automated tests in Python, but it was not a commercial role.", false],
  ["next verb inherits another owner", plainPython, "My teammate used Postman and automated tests in Python.", false],
  ["positive before another owner", plainPython, "I automated tests in Python, and a coworker automated tests in Java.", true],
  ["positive before contrast", plainPython, "I automated tests in Python, not Java.", true],
  ["not an automation deliverable", plainPython, "I used Python for test automation reports.", false],
  ["described script does not automate", plainPython, "I wrote Python scripts to collect screenshots from automated tests.", false],
  ["chunked actor", plainPython, padEvidence("A colleague who dealt with invoice ", "automated tests in Python."), false],
  ["chunked English actor", englishB2, padEvidence("Language level of the following colleague ", "English: C2."), false],
  ["complete sentence after a chunk", plainPython, "I checked historical order data. ".repeat(25) + "I automated tests in Python.", true],
  ["SQL execution contrast", sqlExecution, "I executed SQL queries provided by a database administrator.", true],
  ["unrelated SQL activity", sqlExecution, "I executed actions in the app and observed logs generated with SQL.", false],
];
const mismatches = [];
for (const [label, requirement, cv, supported, language = "en", criterion, citedIds] of xrayScopeCases) {
  resumeText = cv;
  xrayEvidenceFixture = { requirement, criterion, citedIds, knockout: criterion, advice: criterion ?? requirement,
    description: (language === "uk" ? "Вимоги" : "Requirements") + "\n" + requirement + "\nResponsibilities\n" + label };
  const result = await service.analyzeHrJob({ selectedVacancyId: id, language });
  const [c] = result.criteria, [k] = result.knockoutFactors;
  const expected = supported ? "supported" : cv === null ? "unknown" : "not_demonstrated";
  if (c.candidateStatus !== expected || c.evidence !== requirement || c.priority !== "must"
    || (language === "uk" && !/[А-Яа-яІіЇїЄє]/u.test(k?.note ?? ""))
    || k?.candidateStatus !== (supported ? "supported" : "unknown")
    || result.verdict !== (supported ? "worth_reviewing" : "review_required")
    || (supported ? !c.candidateEvidence || !cv.includes(c.candidateEvidence)
      : c.candidateEvidence !== null || result.positioning.length !== 0)) {
    mismatches.push([label, expected, c.candidateStatus, k?.candidateStatus, result.verdict, result.positioning.length]);
  }
}
console.log("X-Ray stack & CEFR:", xrayScopeCases.length - mismatches.length, "/", xrayScopeCases.length, "passed", JSON.stringify(mismatches));
assert.deepEqual(mismatches, []);
// Previously only the first 16,000 job characters contributed to the X-Ray key.
resumeText = "English: C1.";
xrayEvidenceFixture = { requirement: englishB2, advice: englishB2,
  description: "Requirements\n" + englishB2 + "\n" + "Check product workflows. ".repeat(670) + "\nNo travel." };
const beforeTail = await service.analyzeHrJob(input);
const beforeTailCalls = xrayCalls;
xrayEvidenceFixture.description += " Travel required.";
const afterTail = await service.analyzeHrJob(input);
assert.notEqual(beforeTail.inputHash, afterTail.inputHash);
assert.equal(xrayCalls, beforeTailCalls + 1);
assert.equal((await service.analyzeHrJob(input)).id, afterTail.id);
assert.equal(xrayCalls, beforeTailCalls + 1);
assert.match(service.HR_XRAY_EVIDENCE_VERSION, /cefr/);
assert.notEqual(service.HR_XRAY_EVIDENCE_VERSION, "stack-ownership-v5+sql-ownership-v2+english-cefr-v1");
console.log("X-Ray evidence revision and full vacancy hash: PASS");
resumeText = originalResumeText;
xrayEvidenceFixture = null;
