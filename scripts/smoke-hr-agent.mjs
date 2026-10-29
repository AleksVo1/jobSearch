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
