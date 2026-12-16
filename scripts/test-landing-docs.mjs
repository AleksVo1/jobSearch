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

test("both guides cover six steps and link to the same real, non-indexable workspace tools", () => {
  const { WORKSPACE_ROUTE_ROOTS } = readTs("lib/seo/indexing");
  const tools = [
    "/dashboard", "/vacancies", "/settings#sources", "/notifications", "/hidden",
    "/resume", "/resume-builder", "/applications", "/hr-agent", "/english-learning",
    "/english-learning?tab=speaking", "/sql-trainer", "/qa-knowledge-base", "/istqb",
  ];
  for (const locale of ["en", "uk"]) {
    const { sections } = docsMod.publishedDocs[locale].guide;
    assert.equal(sections.find(section => section.key === "workflow").steps.length, 6);
    const urls = Array.from(sections).flatMap(section =>
      Array.from(section.items ?? [], item => item.href).filter(Boolean));
    assert.deepEqual(urls, tools);
    for (const href of urls) {
      const root = new URL(href, "https://example.test").pathname.slice(1);
      assert.ok(WORKSPACE_ROUTE_ROOTS.includes(root), "Missing noindex for " + root);
      assert.ok(existsSync(new URL("../src/app/" + root + "/page.tsx", import.meta.url)), root);
    }
    assert.doesNotMatch(JSON.stringify(sections), /instant corrections|across devices|миттєвим виправленням|між пристроями/iu);
  }
});

test("marketing pages have no inherited loading UI; application routes keep their loading state", () => {
  const { WORKSPACE_ROUTE_ROOTS } = readTs("lib/seo/indexing");
  const app = new URL("../src/app/", import.meta.url);
  assert.ok(!existsSync(new URL("loading.tsx", app)), "A root loading boundary hides streamed public HTML without JS");
  for (const pathname of themeMod.publicPagePaths.filter(path => path !== "/")) {
    assert.ok(!existsSync(new URL(pathname.slice(1) + "/loading.tsx", app)), pathname);
  }
  for (const route of WORKSPACE_ROUTE_ROOTS) {
    if (!existsSync(new URL(route + "/page.tsx", app))) continue; // API handlers are not pages.
    const loader = readFileSync(new URL(route + "/loading.tsx", app), "utf8");
    if (route === "resume") {
      assert.match(loader, /import WorkspaceLoading from "@\/components\/layout\/workspace-loading"/);
      assert.match(loader, /<WorkspaceLoading label=\{atsUi\(language\)\("loading"\)\} \/>/);
    } else {
      assert.equal(loader.trim(), 'export { default } from "@/components/layout/workspace-loading";');
    }
  }
});
