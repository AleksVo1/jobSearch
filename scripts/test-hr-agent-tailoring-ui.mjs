import { action, chooseBuilder, reviewFixture, runReview } from "./hr-review-fixture.mjs";
import { browserFixtureArgs, loopbackTarget } from "./qa-browser-loopback.mjs";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";
const target=loopbackTarget(process.argv[2]||"http://localhost:3006/hr-agent");
const executablePath=process.env.BROWSER_EXECUTABLE_PATH||["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome","/usr/bin/chromium","/usr/bin/google-chrome"].find(existsSync);
if(!executablePath)throw Error("Set BROWSER_EXECUTABLE_PATH");
const uploadId="11111111-1111-4111-8111-111111111111",builderId="22222222-2222-4222-8222-222222222222",jobId="33333333-3333-4333-8333-333333333333",caseId="44444444-4444-4444-8444-444444444444",previewId="55555555-5555-4555-8555-555555555555",savedId="66666666-6666-4666-8666-666666666666";
let sourceContext,aiConfigured=true,mode="uploaded",failSave=false,inputs=[],saveInputs=[],contextInputs=[];
const caseItem={id:caseId,title:"Actual API case",category:"api_backend",situation:"An API response was incorrect.",action:"I compared the response in Postman.",result:"The corrected response matched expectations.",keywords:["API"],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
const browser=await puppeteer.launch({executablePath,headless:true,args: browserFixtureArgs});
try{
 const page=await browser.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.evaluateOnNewDocument(()=>{if(!localStorage.getItem("job-search-language"))localStorage.setItem("job-search-language","en");});
 await page.setRequestInterception(true);
 page.on("request",request=>{
  const url=new URL(request.url()),path=url.pathname;if(url.origin!==target.origin)return void request.abort();if(!path.startsWith("/api/hr-agent"))return void (path.startsWith("/api/")?request.abort():request.continue());
  const body=request.postData()?JSON.parse(request.postData()):null;let status=200,data={};
  if(path==="/api/hr-agent"){
   mode=url.searchParams.get("resumeBuilderDocumentId")?"builder":"uploaded";
   data=sourceContext={ai:{configured:aiConfigured,model:aiConfigured?"test":null},builderResumes:[{id:builderId,title:"QA draft"}],resume:{id:mode==="builder"?builderId:uploadId,title:mode==="builder"?"QA draft":"QA.pdf",source:mode,text:"Summary\nQA Engineer with API testing experience.\nExperience\n- Tested API with Postman.",updatedAt:"2026-11-02",atsState:"missing",ats:null,atsScore:null,builderDocumentId:mode==="builder"?builderId:null,linkedinUrl:""},vacancies:[{id:jobId,title:"QA Engineer",companyName:"Example",description:"Requirements: API testing using Postman.",source:"djinni",url:"https://example.test/job"}],applications:{total:0,noResponse:0,replied:0,rejected:0,offers:0,responseRate:null,recommendations:[]},appliedVacancyIds:[],warnings:[]};
  }else if(path==="/api/hr-agent/resume-audit")data={audit:reviewFixture(sourceContext,body)};
  else if(path==="/api/hr-agent/cases")data={cases:[caseItem]};
  else if(path.startsWith("/api/hr-agent/tailor")){
   const source={sourceHash:"a".repeat(64),resume:{id:body.resumeBuilderDocumentId||uploadId,title:mode==="builder"?"QA draft":"QA.pdf",source:mode},summary:"QA Engineer with API testing experience.",vacancy:{id:jobId,title:"QA Engineer",company:"Example"},jobs:[{id:"role1",position:"QA Engineer",company:"Actual Employer",startDate:"2024-01",endDate:"",isCurrent:true,bullets:["Tested API using Postman.","Documented defects in Jira."]}],canSave:mode==="builder"};
   if(path.endsWith("/context")){contextInputs.push(body);data={context:source};}
   else if(path.endsWith("/apply")){saveInputs.push(body);if(failSave){status=503;data={error:"Save temporarily unavailable."};}else data={saved:{documentId:savedId,versionId:previewId,replayed:saveInputs.length>1,href:`/resume-builder?documentId=${savedId}`}};}
   else {inputs.push(body);const items=[];if(body.includeSummary)items.push({id:"summary",kind:"summary",experienceId:null,bulletIndex:null,before:source.summary,after:body.draftLanguage==="uk"?"Інженер із тестування з досвідом перевірки API через Postman.":"QA Engineer focused on API testing with Postman.",evidence:[{id:"summary_facts",quote:source.summary,caseId:null}]});for(const index of body.bulletIndices)items.push({id:`bullet_${index}`,kind:"bullet",experienceId:"role1",bulletIndex:index,before:source.jobs[0].bullets[index],after:body.draftLanguage==="uk"?"Перевіряв відповіді API через Postman перед релізом.":"Used Postman to test API responses.",evidence:[{id:`original_${index}`,quote:source.jobs[0].bullets[index],caseId:null}]});data={preview:{id:previewId,version:"test",inputHash:"b".repeat(64),sourceHash:source.sourceHash,generatedAt:new Date().toISOString(),expiresAt:new Date(Date.now()+1800000).toISOString(),model:"test",draftLanguage:body.draftLanguage,source,items}};}
  }
  void request.respond({status,contentType:"application/json",body:JSON.stringify(data)});
 });
 await page.setViewport({width:1440,height:1000});await page.goto(target.href,{waitUntil:"networkidle0"});
 async function findButton(text){await page.waitForFunction(text=>[...document.querySelectorAll("button")].some(n=>n.getClientRects().length&&n.textContent.includes(text)),{},text);for(const item of await page.$$("button"))if((await item.evaluate(n=>n.getClientRects().length?n.textContent:"")).includes(text))return item;throw Error(text);}
 async function click(text){await page.waitForFunction(text=>[...document.querySelectorAll("button")].some(n=>n.getClientRects().length&&n.textContent.includes(text)&&!n.disabled),{},text);const item=await findButton(text);await item.evaluate(n=>n.scrollIntoView({block:"center"}));await item.click();}
 async function selectContaining(value,option){const element=await page.evaluateHandle(value=>[...document.querySelectorAll("select")].find(n=>[...n.options].some(o=>o.value===value)),value);await element.asElement().select(option??value);}
 async function check(selector,index=0){const handles=await page.$$(selector);await handles[index].evaluate(n=>n.scrollIntoView({block:"center"}));await handles[index].click();}
 await runReview(page,jobId);await action(page,"tailor");await click("Load bullets to tailor");
 await page.waitForFunction(()=>document.querySelector('[data-testid="hr-tailor-panel"]').innerText.includes("PDF suggestions can be reviewed"));
 await check('[data-testid="hr-tailor-panel"] fieldset input[type=checkbox]');await click("Prepare before and after");
 await page.waitForFunction(()=>document.querySelector('[data-testid="hr-tailor-panel"]').innerText.includes("QA Engineer focused on API"));
 assert.equal(inputs[0].resumeId,uploadId);assert.equal(inputs[0].resumeBuilderDocumentId,undefined);
 assert(!(await page.$eval('[data-testid="hr-tailor-panel"]',n=>n.innerText)).includes("Save a separate version"));
 await action(page,"change");await chooseBuilder(page,builderId);await runReview(page,jobId);await action(page,"tailor");
 await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(n=>n.textContent.includes("Load bullets to tailor")&&!n.disabled));
 assert(!(await page.$eval('[data-testid="hr-tailor-panel"]',n=>n.innerText)).includes("QA Engineer focused on API"));
 await click("Load bullets to tailor");await page.waitForFunction(()=>document.querySelector('[data-testid="hr-tailor-panel"]').innerText.includes("Role and company"));
 await check('[data-testid="hr-tailor-panel"] fieldset input[type=checkbox]');await selectContaining(caseId);
 assert.equal(await(await findButton("Prepare before and after")).evaluate(n=>n.disabled),true,"Case mapping requires confirmation");
 await check('[data-testid="hr-tailor-panel"] fieldset input[type=checkbox]',1);
 await click("Prepare before and after");await page.waitForFunction(()=>document.querySelector('[data-testid="hr-tailor-panel"]').innerText.includes("Save a separate version"));
 assert.equal(inputs.at(-1).resumeBuilderDocumentId,builderId);assert.equal(inputs.at(-1).caseLinks[0].confirmed,true);assert.equal(inputs.at(-1).caseLinks[0].bulletIndex,0);
 const generationCalls = inputs.length;
 await action(page,"back");await action(page,"cases");
 assert(!await page.evaluate(() => document.body.innerText.includes("Save a separate version for this company")), "Tailoring is hidden on a different step");
 await action(page,"back");await action(page,"tailor");
 assert(await page.evaluate(() => document.body.innerText.includes("Save a separate version for this company")), "The reviewed tailoring preview must survive navigation to the case bank and back");
 assert.equal(inputs.length, generationCalls, "Reopening the preview must not regenerate it");
 const saveButton=await findButton("Save a separate version");assert.equal(await saveButton.evaluate(n=>n.disabled),true,"No changes are reviewed by default");
 await check('[data-testid="hr-tailor-panel"] article input[type=checkbox]');failSave=true;await click("Save a separate version");
 await page.waitForFunction(()=>document.querySelector('[data-testid="hr-tailor-panel"]').innerText.includes("Save temporarily unavailable."));
 failSave=false;await click("Save a separate version");await page.waitForFunction(()=>document.querySelector('[data-testid="hr-tailor-panel"]').innerText.includes("A separate draft has been saved."));
 assert.equal(saveInputs.length,2);assert.deepEqual(saveInputs[0].itemIds,["summary"]);assert.equal(saveInputs[0].previewId,previewId);assert(!("after"in saveInputs[0]));
 assert.equal(await page.$eval('[data-testid="hr-tailor-panel"] a[href*="documentId"]',n=>n.getAttribute("href")),`/resume-builder?documentId=${savedId}`);
 await check('[data-testid="hr-tailor-panel"] fieldset input[type=checkbox]',2);
 await page.waitForFunction(()=>!document.querySelector('[data-testid="hr-tailor-panel"]').innerText.includes("A separate draft has been saved."));
 await page.evaluate(()=>localStorage.setItem("job-search-language","uk"));await page.reload({waitUntil:"networkidle0"});await chooseBuilder(page,builderId);await runReview(page,jobId);await action(page,"tailor");await click("Завантажити пункти для адаптації");
 await page.waitForFunction(()=>document.querySelector('[data-testid="hr-tailor-panel"]').innerText.includes("Посада й компанія"));await check('[data-testid="hr-tailor-panel"] fieldset input[type=checkbox]');
 // The shared draft language is changed explicitly; interface language alone must not change it.
 await page.select("#hr-draft-language","uk");await click("Підготувати порівняння");await page.waitForFunction(()=>document.querySelector('[data-testid="hr-tailor-panel"]').innerText.includes("Інженер із тестування"));assert.equal(inputs.at(-1).draftLanguage,"uk");
 await page.setViewport({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 if(process.env.HR_TAILOR_SCREENSHOT)await(await page.$('[data-testid="hr-tailor-panel"]')).screenshot({path:process.env.HR_TAILOR_SCREENSHOT});
 aiConfigured=false;await page.reload({waitUntil:"networkidle0"});await runReview(page,jobId);await action(page,"tailor");await click("Завантажити пункти для адаптації");await page.waitForFunction(()=>document.querySelector('[data-testid="hr-tailor-panel"]').innerText.includes("AI на цьому сервері не налаштовано"));
 assert.equal(await(await findButton("Підготувати порівняння")).evaluate(n=>n.disabled),true);
 assert.deepEqual(errors,[]);console.log("Tailoring UI passed: selected PDF/builder provenance, PDF copy boundary, explicit role/case confirmation, before/after, unchecked review, retry-safe save payload, specific-copy link, stale-state invalidation, UA/EN, no-key context and mobile layout. All writes mocked.");
}finally{await browser.close();}
