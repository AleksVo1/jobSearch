import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { features, featureTiles } from "../src/components/dashboard/landing-v2-content.ts";
const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const ui = read("src/components/dashboard/landing-v2.tsx");

test("all four feature documents have useful paired text, self canonical metadata and actual separate tool paths", () => {
  assert.deepEqual(features.map(f => f.href), ["/vacancies", "/resume-builder", "/applications", "/hr-agent"]);
  assert.equal(featureTiles.length, 4);
  for (const [i, feature] of features.entries()) {
    const page = read(`src/app/features/${feature.slug}/page.tsx`);
    assert.match(page, new RegExp(`features\\[${i}\\]`));
    assert.match(page, /alternates: \{ canonical:/);
    assert.match(page, /isProductionIndexingEnabled/);
    assert.match(page, /<LandingV2 feature=\{feature.slug\}/);
    assert(feature.steps.length >= 2);
    for (const label of [feature.heading, feature.intro, feature.description]) assert(label.every(x => x.length > 20));
  }
  assert.doesNotMatch(read("src/app/sitemap.ts"), /features/);
});

test("public copy is inclusive, anchors work, and no unapproved demo ships", () => {
  for (const id of ["problem", "features", "workflow", "faq"]) assert(ui.includes(`id="${id}"`));
  assert.match(ui, /href="#landing-v2-content"/);
  assert.doesNotMatch(ui, /<video|<iframe|useEffect|fetch\(/);
  assert.match(ui, /lang=\{language\}/);
  assert.match(ui, /authEnabled \? <Link[^>]+href="\/auth"/);
  const allCopy = ui + JSON.stringify([features, featureTiles]) + read("src/app/page.tsx");
  assert.doesNotMatch(allCopy, /\bQA\b|\bIT\b|\.mp4|\.vtt/u);
  assert.doesNotMatch(allCopy, /save (?:a vacancy|the roles|interesting roles)|зберіга[йє]те цікаві вакансії|збережіть вакансію/iu);
  assert.match(read("src/components/dashboard/landing-v2.module.css"), /prefers-reduced-motion:no-preference/);
  assert(!existsSync(new URL("../public/landing-v2", import.meta.url)));
});
