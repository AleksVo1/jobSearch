import assert from "node:assert/strict";

const baseUrl = process.argv[2] ?? "http://localhost:3000";
async function post(path, body) {
  return fetch(`${baseUrl}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

for (const body of [{ linkedinUrl: "https://example.com/in/test" }, { linkedinUrl: "https://linkedin.com.evil.test/in/test" }, { selectedVacancyId: "invalid-id" }, { linkedinText: "x".repeat(30001) }]) {
  assert.equal((await post("/api/hr-agent", body)).status, 400, "Invalid analysis input must be rejected");
}
assert.equal((await post("/api/hr-agent/apply", {})).status, 400);
assert.equal((await post("/api/hr-agent/apply", { summary: "Updated summary" })).status, 400, "Summary update must identify the analyzed document");
assert.equal((await fetch(`${baseUrl}/api/hr-agent/import-pdf`, { method: "POST", body: new FormData() })).status, 400);
const invalidPdf = new FormData();
invalidPdf.append("file", new File(["not a PDF"], "profile.pdf", { type: "application/pdf" }));
assert.equal((await fetch(`${baseUrl}/api/hr-agent/import-pdf`, { method: "POST", body: invalidPdf })).status, 400);

const contextResponse = await fetch(`${baseUrl}/api/hr-agent`);
assert.equal(contextResponse.status, 200);
const context = await contextResponse.json();
assert(Array.isArray(context.vacancies));
assert(Array.isArray(context.warnings));
assert(Array.isArray(context.appliedVacancyIds));
const response = await post("/api/hr-agent", { linkedinText: "Manual QA Engineer\nAbout\nAPI testing, SQL, Postman.\nExperience\nTested APIs and prepared regression test cases.", externalVacancyText: "QA Engineer. SQL, API testing, Docker.", useAi: false });
assert.equal(response.status, 200);
const result = await response.json();
for (const metric of [result.metrics.linkedinScore, result.metrics.consistency, result.metrics.targetMatch]) {
  assert(metric === null || (Number.isFinite(metric) && metric >= 0 && metric <= 100));
}
assert.equal(result.ai.available, false);
assert(Array.isArray(result.preparation));
assert(Array.isArray(result.matches));
assert(result.warnings.length > 0, "Heuristic limits must be disclosed");
assert(result.preparation.every(item => item.href.startsWith("/sql-trainer") || item.href.startsWith("/qa-knowledge-base")));
console.log("PASS: input validation, PDF rejection, summary document targeting, source context, deterministic analysis contract. No saved user data changed; no AI calls.");

const invalidEnglish = await post("/api/hr-agent", { language: "en", linkedinUrl: "https://example.com/in/test" });
assert.equal(invalidEnglish.status, 400);
assert.equal((await invalidEnglish.json()).error, "Enter an HTTPS URL at linkedin.com/in/…");
const invalidEnglishApply = await post("/api/hr-agent/apply?language=en", {});
assert.equal(invalidEnglishApply.status, 400);
assert.equal((await invalidEnglishApply.json()).error, "Check your LinkedIn URL or Summary.");
const missingEnglishPdf = await fetch(`${baseUrl}/api/hr-agent/import-pdf?language=en`, { method: "POST", body: new FormData() });
assert.equal(missingEnglishPdf.status, 400);
assert.equal((await missingEnglishPdf.json()).error, "Select a LinkedIn profile PDF.");
const englishAnalysis = await post("/api/hr-agent", { language: "en", externalVacancyText: "QA Engineer. SQL, API testing, Docker.", useAi: false });
assert.equal(englishAnalysis.status, 200);
const englishResult = await englishAnalysis.json();
assert(englishResult.warnings.every(text => !/[А-Яа-яІіЇїЄєҐґ]/.test(text)), "English warnings must be localized");
assert(englishResult.pathfinder.outreach.startsWith("Hello!"));
console.log("PASS: English analysis, warnings, validation, save and PDF errors.");

for (const url of ["https://example.com/in/test", "http://linkedin.com/in/test", "https://www.linkedin.com/in/test%2F..", "https://secret@linkedin.com/in/test"]) {
  assert.equal((await post("/api/hr-agent/linkedin?language=en", { url })).status, 400, "LinkedIn import must reject unsafe URLs before any fetch");
}
if (context.resume) {
  assert(["uploaded", "builder"].includes(context.resume.source));
  assert(["ready", "missing", "stale", "failed"].includes(context.resume.atsState));
  if (context.resume.atsState === "ready") {
    assert.equal(context.resume.ats.score, context.resume.atsScore);
    assert(Array.isArray(context.resume.ats.detectedSkills));
    if (context.resume.source === "uploaded") {
      const atsResponse = await fetch(`${baseUrl}/api/resume/${context.resume.id}/ats-check`);
      assert.equal(atsResponse.status, 200);
      const ats = (await atsResponse.json()).atsCheck;
      assert.equal(ats.resumeId, context.resume.id);
      assert.equal(ats.score, context.resume.atsScore, "HR Agent must show the same score as My Resume");
    }
  } else assert.equal(context.resume.atsScore, null, "Missing or stale ATS must not show an unrelated score");
}
console.log("PASS: LinkedIn URL validation and resume/ATS source consistency.");
