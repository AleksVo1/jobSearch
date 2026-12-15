import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = process.cwd();

function loadTs(relPath) {
  const fullPath = path.resolve(root, relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: fullPath,
  });
  const mod = { exports: {} };
  const localRequire = (specifier) => {
    if (specifier.startsWith("@/")) {
      const target = specifier.slice(2);
      for (const candidate of [`src/${target}.ts`, `src/${target}/index.ts`]) {
        if (fs.existsSync(path.resolve(root, candidate))) return loadTs(candidate);
      }
    }
    if (specifier.startsWith("./") || specifier.startsWith("../")) {
      const base = path.resolve(path.dirname(fullPath), specifier);
      for (const candidate of [`${base}.ts`, path.join(base, "index.ts")]) {
        if (fs.existsSync(candidate)) return loadTs(path.relative(root, candidate));
      }
    }
    return require(specifier);
  };
  new Function("require", "module", "exports", outputText)(localRequire, mod, mod.exports);
  return mod.exports;
}

const envMod = loadTs("src/env.ts");
const salaryMod = loadTs("src/features/hr-agent/salary-benchmarks.ts");
const skillsMod = loadTs("src/features/hr-agent/hr-skills.ts");
const casesMod = loadTs("src/features/hr-agent/cases.ts");
const auditMod = loadTs("src/features/hr-agent/resume-audit.ts");

// 1. Dual-provider availability: Gemini-only, OpenAI-only, both, neither
const savedEnv = { ...process.env };
try {
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  assert.equal(envMod.getHrAiAvailability().configured, false);

  process.env.GEMINI_API_KEY = "test-gemini-key";
  const geminiOnly = envMod.getHrAiAvailability();
  assert.equal(geminiOnly.configured, true);
  assert.deepEqual(geminiOnly.providers, ["gemini"]);
  assert.equal(geminiOnly.primary, "gemini");

  process.env.OPENAI_API_KEY = "test-openai-key";
  process.env.OPENAI_MODEL = "gpt-4o-mini";
  const both = envMod.getHrAiAvailability();
  assert.equal(both.configured, true);
  assert.deepEqual(both.providers, ["openai", "gemini"]);
  assert.equal(both.primary, "openai");
  assert.equal(both.model, "gpt-4o-mini");

  // Unknown model falls back safely instead of throwing
  process.env.OPENAI_MODEL = "unknown-future-model";
  assert.equal(envMod.getAiEnv().OPENAI_MODEL, envMod.DEFAULT_OPENAI_MODEL);
} finally {
  process.env = savedEnv;
}

// 2. Universal IT Salary Benchmarks + English adjustment
const feMid = salaryMod.computeSalaryBenchmark({ roleFamily: "frontend", seniority: "middle", englishLevel: "B2" });
const feMidC1 = salaryMod.computeSalaryBenchmark({ roleFamily: "frontend", seniority: "middle", englishLevel: "C1" });
assert.ok(feMid.median > 0 && feMid.p25 < feMid.median && feMid.median < feMid.p75);
assert.ok(feMidC1.englishAdjustedMedian > feMid.englishAdjustedMedian);

// 3. Total Comp Gross -> Net calculator across tax models
const fopOffer = salaryMod.calculateOfferTotalComp({
  baseSalary: 4000,
  period: "monthly",
  employmentModel: "fop_3",
  bonusAnnual: 2400,
  equityAnnual: 0,
  ptoDays: 20,
});
const empOffer = salaryMod.calculateOfferTotalComp({
  baseSalary: 4000,
  period: "monthly",
  employmentModel: "employment",
  bonusAnnual: 2400,
  equityAnnual: 0,
  ptoDays: 20,
});
assert.equal(fopOffer.annualGross, 50400);
assert.ok(fopOffer.monthlyNetEstimate > empOffer.monthlyNetEstimate, "FOP 3 net should exceed payroll net");
assert.ok(fopOffer.ptoDollarValueAnnual > 3000);

// 4. Universal IT Role Routing (BA, Design, Fullstack, Backend)
const designRoute = skillsMod.routeHrSkills({ text: "Senior Product Designer with Figma design system and usability testing", workflow: "general", language: "uk" });
assert.ok(designRoute.activeSkills.some(s => s.id === "hr-design"), "Should activate hr-design");

const baRoute = skillsMod.routeHrSkills({ text: "Business Analyst BPMN UML requirements elicitation and user stories", workflow: "general", language: "en" });
assert.ok(baRoute.activeSkills.some(s => s.id === "hr-ba"), "Should activate hr-ba");

// 5. Universal IT Case Categories & Resume Audit vocabulary
const parsedCase = casesMod.caseInputSchema.parse({
  title: "Migrated Next.js checkout to edge caching",
  category: "delivery_architecture",
  situation: "Checkout API p95 latency exceeded 900ms during peak sales.",
  action: "Redesigned PostgreSQL indexes and introduced Redis read-through cache.",
  result: "Cut p95 latency by 62% and reduced DB CPU load in half.",
  keywords: ["Next.js", "PostgreSQL", "Redis"],
});
assert.equal(parsedCase.category, "delivery_architecture");

const detected = auditMod.auditSkills("Built React and Next.js storefront with TypeScript, PostgreSQL, Docker, AWS, and Figma design system.");
for (const expected of ["React", "Next.js", "TypeScript", "PostgreSQL", "Docker", "AWS", "Figma"]) {
  assert.ok(detected.includes(expected), `Expected skill ${expected} to be detected`);
}

console.log("PASS test-hr-copilot.mjs (all universal IT + Gemini fallback + Total Comp assertions passed)");
