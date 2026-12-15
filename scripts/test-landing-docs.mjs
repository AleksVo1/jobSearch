import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function readTs(relPath) {
  const mod = { exports: {} };
  const source = readFileSync(new URL(`../src/${relPath}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  vm.runInNewContext(outputText, { module: mod, exports: mod.exports });
  return mod.exports;
}

const docsMod = readTs("components/public-landing/public-docs");
const themeMod = readTs("lib/workspace-theme");

const slugs = ["guide", "contact", "terms", "privacy"];

test("all missing landing pages exist as real App Router routes and are registered in publicPagePaths", () => {
  for (const slug of slugs) {
    const pagePath = new URL(`../src/app/${slug}/page.tsx`, import.meta.url);
    assert.ok(existsSync(pagePath), `Missing App Router page for /${slug}`);
    assert.ok(themeMod.publicPagePaths.includes(`/${slug}`), `/${slug} missing from publicPagePaths`);
  }
});

test("published bilingual docs have matching section structure and zero draft/review disclaimers", () => {
  const forbidden = /draft for review|not in effect|проєкт для погодження|не чинна редакція|prototype includes|канал зв’язку ще не підтверджено/iu;
  for (const slug of slugs) {
    const en = docsMod.publishedDocs.en[slug];
    const uk = docsMod.publishedDocs.uk[slug];
    assert.ok(en && uk, `Missing locale doc for ${slug}`);
    assert.equal(en.sections.length, uk.sections.length, `Section count mismatch on ${slug}`);
    assert.ok(en.sections.length >= 4, `Too few sections on ${slug}`);
    assert.doesNotMatch(JSON.stringify(en), forbidden, `Draft copy leaked into EN ${slug}`);
    assert.doesNotMatch(JSON.stringify(uk), forbidden, `Draft copy leaked into UK ${slug}`);
  }
});

test("published privacy policy transparently discloses OpenAI, Gemini, Cloudflare, Supabase, and Vercel Blob", () => {
  for (const locale of ["en", "uk"]) {
    const serialized = JSON.stringify(docsMod.publishedDocs[locale].privacy);
    for (const provider of ["OpenAI", "Google Gemini", "Cloudflare Workers AI", "Supabase", "Vercel Blob"]) {
      assert.ok(serialized.includes(provider), `${locale} privacy missing ${provider}`);
    }
  }
});
