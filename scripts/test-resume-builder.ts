import assert from "node:assert/strict";
import { writeFile, mkdir } from "node:fs/promises";
import { createSaveQueue } from "../src/features/resume-builder/save-queue";
import { resumeBuilderDataSchema } from "../src/features/resume-builder/schemas";
import { renderResumeBuilderPdfBuffer, getResumeBuilderPdfPageCount } from "../src/server/services/resume-builder-pdf-service";

async function checkUkrainianText(
  templateId: "ats-classic" | "modern-two-column",
  density: "compact" | "comfortable",
  directory: string,
) {
  const personalInfo = { firstName: "Ірина", lastName: "Коваль", jobTitle: "Менеджер проєктів" };
  // Warm the shared renderer with Cyrillic-only text. Composite glyphs must
  // not poison the mappings of later Latin letters, especially email addresses.
  await renderResumeBuilderPdfBuffer({
    templateId,
    resume: resumeBuilderDataSchema.parse({ personalInfo, skills: {} }),
  });
  const resume = resumeBuilderDataSchema.parse({
    personalInfo: { ...personalInfo, location: "Київ, Україна", email: "demo@example.invalid" },
    skills: { testing: ["Тестування"], tools: ["CSV", "Google Docs"] },
    // The mixed token falls exactly on a line boundary in ATS Classic.
    summary: [
      "Працюю з клієнтами в Україні. Обʼєкти, пам’ять, інтерв'ю, Лукʼян, ім’я, № 3, 50 000 ₴. ҐЄІЇ ґєії.",
      "Нерозривний дефіс: інтернет‑магазин. Відгуки — Дані, 2021–2026. Project Manager · API-тестування.",
      "АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ абвгґдеєжзиіїйклмнопрстуфхцчшщьюя.",
      "Ґрунтовно оцінюю обсяг завдань, строки, вимоги; впроваджую зміни на 20%.",
      "Середній час відповіді зменшився з 14 до 9 хвилин — у межах проєкту «Простір».",
    ].join(" "),
    workExperience: [{
      id: "uk", company: "Майстерня", position: "Керівниця",
      bullets: ["Перевіряла API та інтеграції."],
    }],
    layout: { density, showPhotoInPdf: false },
  });
  const pdf = await renderResumeBuilderPdfBuffer({ resume, templateId });
  await writeFile(`${directory}/uk-${templateId}-${density}.pdf`, pdf);
  assert.equal(await getResumeBuilderPdfPageCount(pdf), 1);
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: pdf });
  try {
    const text = (await parser.getText()).text.replace(/\s+/g, " ");
    for (const marker of [
      "Ірина Коваль", "Менеджер проєктів", "Київ, Україна", "ҐЄІЇ ґєії.",
      "Обʼєкти, пам’ять, інтерв'ю", "50 000 ₴", "Відгуки — Дані", "2021–2026",
      "API-тестування.", "інтернет‑магазин", "Project Manager",
      "Керівниця", "Майстерня", "Перевіряла API та інтеграції.",
      "demo@example.invalid", "Google Docs",
    ]) {
      assert.ok(text.includes(marker), `${templateId}/${density} lost ${marker}`);
    }
    assert.ok(!text.includes("\u0000") && !text.includes("\ufffd"));
    console.log(`${templateId}/${density}: Ukrainian and mixed-script text preserved`);
  } finally {
    await parser.destroy();
  }
}

async function main() {
  const queue = createSaveQueue();
  const events: string[] = [];
  const slow = queue.run(async () => { events.push("old-start"); await new Promise(resolve => setTimeout(resolve, 30)); events.push("old-end"); });
  const newer = queue.run(async () => { events.push("new-start"); events.push("new-end"); });
  await Promise.all([slow, newer]);
  assert.deepEqual(events, ["old-start", "old-end", "new-start", "new-end"]);
  await assert.rejects(queue.run(async () => { throw new Error("failed save"); }));
  assert.equal(await queue.run(async () => "export after failure"), "export after failure");

  const data = resumeBuilderDataSchema.parse({
    personalInfo: { firstName: "Alex", lastName: "Tester", jobTitle: "QA Engineer", email: "alex@example.com", phone: "+380501112233", location: "Kyiv, Ukraine" },
    summary: "Tested web applications, documented defects and maintained regression suites. ".repeat(8) + "SummaryEndMarker",
    skills: { tools: ["Postman", "Jira"], testing: ["Regression testing"] },
    workExperience: Array.from({ length: 7 }, (_, role) => ({ id: `role${role}`, company: `Company${role}`, position: "QA Engineer", startDate: "2020", endDate: "2021", bullets: Array.from({ length: 6 }, (_, bullet) => `Validated API responses and documented reproducible defects using Postman for FeatureR${role}B${bullet}.`) })),
    certifications: Array.from({ length: 9 }, (_, i) => ({ id: `cert${i}`, name: `CertificateMarker${i}`, issuer: "Training", date: "2024", credentialUrl: "https://example.com/cert" })),
    projects: Array.from({ length: 7 }, (_, i) => ({ id: `proj${i}`, name: `ProjectMarker${i}`, description: "Designed API checks and documented expected behavior." })),
    languages: [{ id: "en", language: "English", level: "B2" }, { id: "uk", language: "Ukrainian", level: "Native" }],
  });
  const directory = process.env.PDF_TEST_OUTPUT ?? "/tmp/job-search-builder-check";
  await mkdir(directory, { recursive: true });
  for (const templateId of ["ats-classic", "modern-two-column"] as const) {
    for (const density of ["compact", "comfortable"] as const) {
      const pdf = await renderResumeBuilderPdfBuffer({ resume: { ...data, layout: { density, showPhotoInPdf: false } }, templateId });
      await writeFile(`${directory}/${templateId}-${density}.pdf`, pdf);
      await getResumeBuilderPdfPageCount(pdf);
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: pdf });
      try {
        const output = await parser.getText();
        const text = output.text.replace(/-\s*\n\s*/g, "").replace(/\s+/g, " ");
        const markers = ["SummaryEndMarker", ...data.workExperience.flatMap((role, roleIndex) => role.bullets.map((_, index) => `FeatureR${roleIndex}B${index}`)), ...data.certifications.map(item => item.name), ...data.projects.map(item => item.name)];
        for (const marker of markers) {
          assert.ok(text.includes(marker), `${templateId}/${density} lost ${marker}`);
        }
        console.log(`${templateId}/${density}: full content preserved (${output.total} pages)`);
      } finally { await parser.destroy(); }
      await checkUkrainianText(templateId, density, directory);
    }
  }
  console.log("Builder save queue and PDF checks passed");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
