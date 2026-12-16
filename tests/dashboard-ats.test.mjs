import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const id = "11111111-1111-4111-8111-111111111111";
const builderId = "22222222-2222-4222-8222-222222222222";
const owner = "33333333-3333-4333-8333-333333333333";
const text = "Synthetic Candidate\nEngineer\nSummary\nPRIVATE-FIXTURE\nSkills\nSQL, Postman, API testing";
const upload = () => ({ id, ownerKey: owner, fileName: "sample.pdf", fileType: "pdf", fileSizeBytes: 42,
  updatedAt: new Date("2025-01-01T00:00:00Z"), extractedText: text, isActive: true });

// Run the page, owner filters, ATS validation, hashing and scoring in memory.
// No configured database or blob service is used.
function fixture() {
  const state = { owner, file: upload(), check: null, builder: { id: builderId, atsScore: 31 },
    builderReads: 0, downloads: 0, writes: 0, logs: [], language: "en" };
  const resumes = { id: "id", isActive: "isActive", ownerKey: "ownerKey" };
  const atsChecks = { resumeId: "resumeId", ownerKey: "ownerKey", updatedAt: "updatedAt" };
  const db = {
    select: () => ({
      from(table) { this.row = table === resumes ? state.file : state.check; return this; },
      where(matches) { this.matches = matches; return this; },
      orderBy() { return this; },
      limit() { return this.row && this.matches(this.row) ? [this.row] : []; },
    }),
    update: () => ({
      set(fields) { this.fields = fields; return this; },
      where(matches) { this.matches = matches; return this; },
      returning() {
        state.writes++;
        if (state.rejectWrite || !this.matches(state.file)) return [];
        state.file = { ...state.file, ...this.fields };
        return [state.file];
      },
    }),
    insert: () => ({
      values(fields) { this.fields = fields; return this; },
      onConflictDoNothing() { return this; },
      returning() {
        state.writes++;
        state.check = { ...this.fields, id, createdAt: new Date(), updatedAt: new Date() };
        return [state.check];
      },
    }),
  };
  const modules = new Map(Object.entries({
    "drizzle-orm": { and: (...filters) => row => filters.every(filter => filter(row)),
      eq: (field, value) => row => row[field] === value, desc: field => field },
    "@/lib/db": { getDb() { if (state.failure) throw new Error(text); return db; } },
    "@/lib/db/schema": { resumes, atsChecks },
    "@/lib/auth/identity": { resolveOwnerKey: async key => key ?? state.owner },
    "@/server/services/resume-text-extractor-service": { extractTextFromResumeBuffer: async () => text },
    "@/server/services/resume-builder-service": { getActiveResumeBuilderSummary: async () => {
      state.builderReads++;
      return state.builder;
    } },
    "@/server/services/vacancy-query-service": { getVacancyStats: () => ({}), listVacancySummaries: () => [] },
    "@/server/services/application-service": { listApplications: () => [] },
    "@/server/services/source-monitoring-service": { getParserOverview: () => ({ statuses: [], runs: [] }) },
    "@/server/services/resume-match-service": { listCachedResumeMatchesForVacancies: () => new Map() },
    "@/components/common/job-text": { JobText: props => props[state.language] },
    "@/components/ui/badge": {}, "@/lib/utils": {}, "next/link": "a",
    "@/components/ui/button": { buttonVariants: () => "" },
    "@/components/ui/card": { Card: "article", CardHeader: "div", CardContent: "div", CardTitle: "h2" },
    "@/components/dashboard/learning-progress": { LearningProgress: () => null },
  }));
  function load(name) {
    if (modules.has(name)) return modules.get(name);
    if (!name.startsWith("@/")) {
      assert.ok(["node:crypto", "lucide-react", "react/jsx-runtime", "react", "zod"].includes(name), name);
      return require(name);
    }
    const fileName = name.slice(2) + (name.endsWith("/page") ? ".tsx" : ".ts");
    const source = readFileSync(new URL("../src/" + fileName, import.meta.url), "utf8");
    const { outputText } = ts.transpileModule(source, { fileName, compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
    } });
    const exports = {};
    runInNewContext(outputText, { exports, require: load, Date, Error, setTimeout, clearTimeout, AbortSignal, Buffer,
      console: { error: (...args) => state.logs.push(args.join(" ")) },
      fetch: async () => { state.downloads++; return new Response("synthetic file"); },
    });
    modules.set(name, exports);
    return exports;
  }
  const page = load("@/app/dashboard/page").default;
  const card = async () => {
    const html = renderToStaticMarkup(await page());
    assert.doesNotMatch(html + state.logs.join(" "), /PRIVATE-FIXTURE/);
    return html.match(/<a [^>]*data-dashboard-metric="ats-score"[^>]*>[\s\S]*?<\/a>/)[0];
  };
  return { state, card, ...load("@/server/services/ats-check-service") };
}

test("a current upload overrides the builder, including 0 and 100; existing v12 hashes still work", async () => {
  const { state, card, runAtsCheckForResume } = fixture();
  const result = await runAtsCheckForResume(id);
  const { fileName, fileType, fileSizeBytes, updatedAt, extractedText } = state.file;
  assert.equal(result.inputHash, createHash("sha256").update(JSON.stringify({
    atsCheckVersion: "v12", resumeId: id, fileName, fileType, fileSizeBytes, updatedAt, extractedText,
  })).digest("hex"));
  for (const score of [result.score, 0, 100]) {
    state.check.score = score;
    assert.ok((await card()).includes(">" + score + "/100<"));
  }
  state.language = "uk";
  assert.match(await card(), /href="\/resume".*Завантажене резюме/);
  assert.deepEqual([state.builderReads, state.downloads, state.writes], [0, 0, 1]);
});

test("missing, stale, foreign and unparsed checks never borrow a builder score or trigger extraction", async () => {
  const { state, card, runAtsCheckForResume } = fixture();
  assert.match(await card(), />—<.*Check resume/);
  await runAtsCheckForResume(id);
  const check = state.check;
  for (const changed of [{ ownerKey: "other" }, { resumeId: builderId }, { parsedDataPreview: {} }, { inputHash: "stale" }]) {
    state.check = { ...check, ...changed };
    assert.match(await card(), />—<.*Check resume/);
  }
  state.check = check;
  for (const changed of [{ fileName: "new.pdf" }, { updatedAt: new Date() }, { extractedText: "edited" }, { extractedText: null }]) {
    state.file = { ...upload(), ...changed };
    assert.match(await card(), />—<.*Check resume/);
  }
  assert.deepEqual([state.builderReads, state.downloads, state.writes], [0, 0, 1]);
});

test("first explicit check of an unparsed file survives reopening both pages, but a failed save never publishes", async () => {
  const { state, card, runAtsCheckForResume, getCurrentAtsCheckForResume } = fixture();
  state.file.extractedText = null;
  state.rejectWrite = true;
  await assert.rejects(runAtsCheckForResume(id), /Could not save/);
  assert.equal(state.check, null);
  state.rejectWrite = false;
  const result = await runAtsCheckForResume(id);
  assert.equal((await getCurrentAtsCheckForResume(id)).score, result.score);
  assert.ok((await card()).includes(">" + result.score + "/100<"));
  assert.deepEqual([state.downloads, state.writes], [2, 3]);
});

test("no upload: link to the right builder document or offer upload; errors and shared scope fail closed", async () => {
  const { state, card } = fixture();
  state.file.isActive = false;
  assert.ok((await card()).includes('href="/resume-builder?documentId=' + builderId + '"'));
  assert.match(await card(), />31\/100<.*Resume Builder/);
  state.language = "uk";
  state.builder.atsScore = null;
  assert.match(await card(), />—<.*Перевірити в конструкторі/);
  state.builder = null;
  assert.match(await card(), /href="\/resume".*Додати резюме/);
  state.builder = { id: builderId, atsScore: 31 };
  state.failure = true;
  assert.match(await card(), />—<.*Дані недоступні/);
  state.failure = false;
  state.owner = "default";
  assert.match(await card(), />—<.*Дані недоступні/);
  assert.equal(state.builderReads, 4);
});
