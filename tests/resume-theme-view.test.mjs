import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
import * as resumeTypes from "../src/features/resume/types.ts";
import * as atsUiCopy from "../src/features/ats/ui-copy.ts";
import { emptyResumeBuilderData } from "../src/features/resume-builder/types.ts";

const require = createRequire(import.meta.url);
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const builder = "src/components/resume-builder/";
const resume = "src/components/resume/";
const css = read("src/app/globals.css");
const transformed = new Map();
const jsx = (type, props) => typeof type === "function" ? type(props) : { type, props };
const node = (type, props) => ({ type, props });
function find(el, check, matches = []) {
  if (Array.isArray(el)) { el.forEach(child => find(child, check, matches)); return matches; }
  if (el && typeof el === "object") {
    if (check(el)) matches.push(el);
    find(el.props?.children, check, matches);
  }
  return matches;
}
function texts(el) {
  if (Array.isArray(el)) return el.map(texts).join("");
  return el && typeof el === "object" ? texts(el.props?.children) : typeof el === "string" || typeof el === "number" ? String(el) : "";
}

function component(path, { language = "en", initialTab, reportState, focused, mutations, useState, localizeFeedback, hasOriginalFeedback, isPending } = {}) {
  if (!transformed.has(path)) transformed.set(path, ts.transpileModule(read(path), { fileName: path, compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText);
  const exports = {};
  const uk = {
    "Modern Two Column": "Сучасний у дві колонки", Comfortable: "Комфортна", Compact: "Компактна",
    "Download PDF": "Завантажити PDF",
  };
  const react = {
    useState: useState ?? (initial => [initial === "categories" && initialTab ? initialTab : initial, reportState ?? (() => {})]),
    useMemo: derive => derive(),
    useId: () => "mock-ats",
    useRef: current => ({ current: mutations?.file ? { files: [mutations.file] } : current }),
    useTransition: () => [Boolean(isPending), mutations?.transition ?? (() => assert.fail("No network transition"))],
    useEffect: () => {},
    useLayoutEffect: () => {},
  };
  const context = createContext({
    fetch: mutations?.fetch ?? (() => assert.fail("This fixture has no network")),
    FormData, Error,
    document: { getElementById: id => ({ focus: () => focused?.push(id) }) },
  });
  runInContext(`(function(exports,require){${transformed.get(path)}\n})`, context)(exports, name => {
    if (name === "react") return react;
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "fragment" };
    if (name === "next/link") return props => node("link", props);
    if (name === "next/navigation") return { useRouter: () => ({ refresh: mutations?.refresh ?? (() => assert.fail("Unexpected refresh")) }) };
    if (name === "@/components/common/job-text") return { JobText: props => props[language] };
    if (name === "@/components/providers/language-provider") return { useLanguage: () => {
      const locale = typeof language === "function" ? language() : language;
      return { language: locale, t: key => locale === "uk" ? uk[key] ?? key : key };
    } };
    if (name === "@/features/ats/ui-copy") return atsUiCopy;
    if (name === "@/features/ats/localize-feedback") return {
      localizeAtsFeedback: localizeFeedback ?? (value => value),
      hasOriginalAtsFeedback: hasOriginalFeedback ?? (() => false),
    };
    if (name === "@/features/resume/types") return resumeTypes;
    if (name === "@/features/resume/schemas") return component("src/features/resume/schemas.ts");
    if (name === "zod") return require("zod");
    if (name === "@/lib/utils") return { cn: (...values) => values.filter(Boolean).join(" ") };
    if (name.startsWith("@/components/") || name.startsWith("./") || name === "lucide-react" || name.startsWith("@/features/")) {
      return new Proxy({}, { get: (_target, key) => key === "buttonVariants" ? () => "" : key });
    }
    throw Error("Unexpected fixture import: " + name);
  });
  return exports;
}

test("builder toolbar has a themed surface, visible inactive template/density and localized action, without changing selections", () => {
  for (const language of ["en", "uk"]) {
    const select = [];
    const { ResumeBuilderTopBar } = component(builder + "resume-builder-top-bar.tsx", { language });
    const shell = ResumeBuilderTopBar({ title: "Synthetic qualification draft", templateId: "ats-classic", density: "compact",
      activeTab: "edit", onTemplateChange: id => select.push(id), onDensityChange: id => select.push(id) });
    assert.match(shell.props.className, /\bbg-card\b/);
    assert.doesNotMatch(shell.props.className, /bg-white/);
    const labels = language === "uk" ? ["Сучасний у дві колонки", "Комфортна"] : ["Modern Two Column", "Comfortable"];
    for (const label of labels) {
      const [button] = find(shell, x => x.type === "Button" && texts(x) === label);
      assert.equal(button.props["aria-pressed"], false);
      assert.equal(button.props.variant, "outline");
      assert.match(button.props.className, /\btext-foreground\b/);
      assert.match(button.props.className, /whitespace-normal/);
      button.props.onClick();
    }
    assert.deepEqual(select, ["modern-two-column", "comfortable"]);
    assert.equal(find(shell, el => el.type === "ActionMenu")[0].props.popupClassName, "bg-popover text-popover-foreground");
    assert(find(shell, el => el.props["aria-label"] === (language === "uk" ? "Завантажити PDF" : "Download PDF")).length === 1);
  }
});

test("mobile controls expose status, localized actions, tab associations and export locks", () => {
  for (const language of ["en", "uk"]) {
    const selected = [], focused = [];
    const { ResumeBuilderTopBar, BuilderActions, MobileAppearance } =
      component(builder + "resume-builder-top-bar.tsx", { language, focused });
    const busy = { title: "Synthetic draft", templateId: "ats-classic", density: "compact",
      activeTab: "edit", isExporting: true, saveState: "dirty", onTabChange: value => selected.push(value) };
    const shell = ResumeBuilderTopBar(busy);
    const [live] = find(shell, node => node.props["data-draft-state"] === "dirty");
    assert.equal(live.props.role, "status");
    assert.equal(texts(live), language === "uk" ? "Незбережені зміни" : "Unsaved changes");
    const tabs = find(shell, node => node.props.role === "tab");
    assert.equal(tabs.length, 4);
    assert.deepEqual(tabs.map(tab => tab.props.tabIndex), [0, -1, -1, -1]);
    assert.equal(texts(tabs[0]), language === "uk" ? "Редактор" : "Edit");
    for (const tab of tabs) assert.equal(tab.props["aria-controls"], tab.props.id.replace("-tab-", "-panel-"));
    for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) {
      tabs[0].props.onKeyDown({ key, preventDefault() {} });
    }
    assert.deepEqual(selected, ["preview", "ai", "edit", "ai"]);
    assert.deepEqual(focused, selected.map(value => "resume-tab-" + value));
    const actions = find(BuilderActions({ ...busy, mobile: true }), el => el.type === "button");
    assert.equal(actions.length, 5);
    assert.deepEqual(actions.map(item => Boolean(item.props.disabled)), [true, true, true, false, true]);
    assert.equal(texts(actions[4]), language === "uk" ? "Використати для порівняння" : "Use for comparisons");
    const appearance = find(MobileAppearance(busy), el => el.type === "NativeSelect");
    assert.equal(appearance.length, 2);
    assert(appearance.every(el => el.props.disabled));
    assert.deepEqual(appearance.map(el => el.props.value), ["ats-classic", "compact"]);
  }
});

test("personal form labels are explicit in both locales; footer width, anchor ids and photo chrome stay scoped", () => {
  const resumeData = { ...emptyResumeBuilderData, personalInfo: { ...emptyResumeBuilderData.personalInfo, firstName: "Fixture name", photoUrl: "data:image/png;base64,AA==" } };
  for (const language of ["en", "uk"]) {
    const { ResumeBuilderEditorPanel } = component(builder + "resume-builder-editor-panel.tsx", { language });
    const rendered = ResumeBuilderEditorPanel({ resume: resumeData, documentId: "synthetic-unused", validationMessages: [], vacancyKeywords: [],
      onChange() {}, onAddVacancyKeyword() {} });
    const [card] = find(rendered, el => el.props.id === "resume-section-personal-info");
    const title = language === "uk" ? "Особиста інформація" : "Personal Information";
    assert(texts(card).includes(title));
    assert.match(card.props.className, /bg-card/);
    const label = language === "uk" ? "Ім’я" : "First name";
    const [input] = find(card, el => el.type === "Input" && el.props.placeholder === label);
    assert.equal(input.props["aria-label"], label);
    assert.equal(input.props.value, "Fixture name");
    const [file] = find(card, el => el.type === "input" && el.props.type === "file");
    assert.match(file.props.className, /min-w-0 max-w-full/);
    assert.match(file.props.className, /bg-background/);
  }
  const workspace = read(builder + "resume-builder-workspace.tsx");
  assert.match(workspace, /<fieldset disabled=\{isExporting\} className="mx-auto w-full min-w-0/);
  assert.match(workspace, /grid min-w-0 grid-cols-2 gap-1.5/);
  assert.match(workspace, /sm:grid sm:grid-cols-4 lg:hidden/);
  assert.match(workspace, /<section \{\.\.\.panelProps\("edit"\)\}>[\s\S]*?<nav aria-label=\{sectionsLabel\}/);
  assert.doesNotMatch(workspace, /overflow-x-auto/);
});

const atsCheck = { score: 79, status: "good", summary: "Synthetic ATS summary", issues: [{ title: "Synthetic warning", code: "test" }],
  detectedSkills: ["Synthetic".repeat(20)], improvements: [{ title: "Synthetic recommendation" }],
  analysis: {
    categories: [{ id: "structure", label: "Synthetic category", score: 2, passedChecks: 0, totalChecks: 1 }],
    checks: [{ id: "x", category: "structure", status: "warning", label: "Synthetic check", message: "Synthetic explanation" }],
    metrics: { wordCount: 25, estimatedPages: 1, quantifiedBulletCount: 1, bulletCount: 2 },
  },
  parsedDataPreview: { profile: { links: [], timeline: [] }, bulletInspection: [] }, goodPoints: [],
};
test("ATS uses a wrapping tab grid, one selected tab, associated panels and arrow/end focus", () => {
  const selected = [], focused = [];
  const { AtsAnalysisReport } = component(resume + "ats-analysis-report.tsx", { reportState: el => selected.push(el), focused });
  const result = AtsAnalysisReport({ atsCheck });
  const [group] = find(result, el => el.props.role === "tablist");
  const tabs = find(group, el => el.props.role === "tab");
  const panels = find(result, el => el.props.role === "tabpanel");
  assert.match(group.props.className, /grid-cols-2 sm:grid-cols-4/);
  assert.doesNotMatch(group.props.className, /overflow-x/);
  assert.equal(tabs.length, 4);
  assert.equal(tabs.filter(el => el.props.tabIndex === 0).length, 1);
  assert.equal(panels.filter(el => !el.props.hidden).length, 1);
  for (const tab of tabs) assert(panels.some(panel => panel.props.id === tab.props["aria-controls"]));
  let prevented = 0;
  tabs[0].props.onKeyDown({ key: "ArrowLeft", preventDefault: () => { prevented++; } });
  tabs[3].props.onKeyDown({ key: "Home", preventDefault: () => { prevented++; } });
  tabs[0].props.onKeyDown({ key: "End", preventDefault: () => { prevented++; } });
  assert.deepEqual(selected, ["strengths", "categories", "strengths"]);
  assert.deepEqual(focused, ["mock-ats-strengths", "mock-ats-categories", "mock-ats-strengths"]);
  assert.equal(prevented, 3);
});

test("ATS heading, controls, upload and populated cards use semantic surfaces; selected vacancy options stay intact", () => {
  const { ResumeAtsCheckCard } = component(resume + "resume-ats-check-card.tsx");
  const fixture = { id: "synthetic", fileUrl: "/local-fixture.pdf", fileName: "Synthetic".repeat(20), fileSizeBytes: 999_999 };
  const markup = ResumeAtsCheckCard({ initialResume: fixture, initialAtsCheck: atsCheck,
    vacancies: [{ id: "vac-fixture", title: "Synthetic".repeat(30), companyName: "Fixture employer" }] });
  assert.match(find(markup, el => el.type === "h1")[0].props.className, /\btext-foreground\b/);
  const [select] = find(markup, el => el.type === "NativeSelect");
  assert.equal(select.props.containerClassName, "w-full");
  assert.equal(find(select, el => el.props.value === "vac-fixture").length, 1);
  assert(texts(markup).includes("Synthetic summary") || texts(markup).includes("Synthetic ATS summary"));
  assert(texts(markup).includes("Synthetic recommendation"));
  assert(!find(markup, el => /\bbg-white\b/.test(el.props.className ?? "")).length);
});

test("upload and ATS recheck invalidate client navigation only after a successful response", async () => {
  for (const language of ["en", "uk"]) {
    const uk = language === "uk";
    const initialResume = { id: "synthetic", fileName: "test.txt", fileSizeBytes: 10, fileUrl: "/synthetic.txt" };
    const calls = [];
    let receipt, pending;
    const { ResumeAtsCheckCard } = component(resume + "resume-ats-check-card.tsx", {
      language,
      mutations: {
        file: new File(["synthetic"], "test.txt"),
        transition: callback => { pending = callback(); },
        async fetch(url, request) {
          calls.push(url);
          assert.equal(request.method, "POST");
          if (url === "/api/resume/upload") assert.equal(request.body.get("resume").name, "test.txt");
          return receipt;
        },
        refresh: () => calls.push("refresh"),
      },
    });
    const render = (file, check) => ResumeAtsCheckCard({ initialResume: file, initialAtsCheck: check, vacancies: [] });
    const button = (markup, label) => find(markup, item => item.type === "Button" && texts(item) === label)[0];
    const first = render(initialResume, null);
    const checked = render(initialResume, atsCheck);
    const empty = render(null, null);
    assert.ok(button(first, uk ? "Перевірити резюме" : "Check resume"));
    assert.ok(button(checked, uk ? "Перевірити ще раз" : "Check again"));
    assert.ok(button(empty, uk ? "Завантажити резюме" : "Upload resume"));
    assert.match(texts(first), uk ? /Запустіть перевірку/ : /Run a check/);

    for (const [control, url, payload] of [
      [button(first, uk ? "Перевірити резюме" : "Check resume"), "/api/resume/synthetic/ats-check?force=1", { atsCheck }],
      [button(empty, uk ? "Підтвердити завантаження" : "Confirm upload"), "/api/resume/upload", { resume: initialResume }],
    ]) {
      for (const unsuccessful of [new Response(JSON.stringify(payload), { status: 500 }), new Response("{}"), new Response("not JSON")]) {
        receipt = unsuccessful;
        control.props.onClick();
        await pending;
        assert.deepEqual(calls.splice(0), [url]);
      }
      receipt = new Response(JSON.stringify(payload));
      control.props.onClick();
      await pending;
      assert.deepEqual(calls.splice(0), [url, "refresh"]);
    }
  }
});

function persistentState() {
  const values = [];
  let next = 0;
  return {
    reset() { next = 0; },
    useState(initial) {
      const index = next++;
      if (!(index in values)) values[index] = initial;
      return [values[index], value => { values[index] = typeof value === "function" ? value(values[index]) : value; }];
    },
  };
}

test("ATS page switches language in place, preserving scores, private content, and comparison language", async () => {
  let language = "en", pending;
  const state = persistentState();
  const calls = [];
  const named = { ...atsCheck, detectedSkills: ["Add application", "SQL"] };
  const { ResumeAtsCheckCard } = component(resume + "resume-ats-check-card.tsx", {
    language: () => language,
    useState: state.useState,
    localizeFeedback: (value, locale) => ({ ...value, summary: locale === "en" ? "Example summary" : "Тестовий підсумок" }),
    mutations: {
      transition: callback => { pending = callback(); },
      async fetch(url, request) {
        calls.push([url, JSON.parse(request.body)]);
        return new Response(JSON.stringify({ result: {
          matchPercentage: 79, strongMatches: ["Написання SQL-запитів"], possibleGaps: ["Досвід не знайдено"],
          recommendation: "maybe_apply", tailoredResume: { keywordsToAddIfTrue: ["Playwright"] },
        } }));
      },
    },
  });
  const render = () => {
    state.reset();
    return ResumeAtsCheckCard({
      initialResume: { id: "synthetic", fileName: "New vacancies.pdf", fileSizeBytes: 2 ** 20, fileUrl: "/fixture.pdf" },
      initialAtsCheck: named, vacancies: [{ id: "job", title: "Apply now", companyName: "Active resume" }],
    });
  };
  const before = render();
  assert.equal(before.props["data-native-i18n"], true);
  assert.match(texts(before), /Resume ATS check.*1\.00 MB.*ATS score.*79.*Good.*Example summary/);
  assert.match(texts(before), /New vacancies\.pdf/);
  assert.match(texts(before), /Add application/);
  const [select] = find(before, item => item.type === "NativeSelect");
  assert.equal(select.props["aria-label"], "Choose a vacancy");
  assert.match(texts(select), /Apply now · Active resume/);
  select.props.onChange({ target: { value: "job" } });
  find(render(), item => item.type === "Button" && texts(item) === "Check vacancy match")[0].props.onClick();
  await pending;
  assert.deepEqual(calls, [["/api/resume/synthetic/match-vacancy", { vacancyId: "job" }]]);
  assert.match(texts(render()), /Comparison details \(in Ukrainian\).*Написання SQL-запитів/);
  language = "uk";
  const switched = render();
  assert.match(texts(switched), /ATS-перевірка резюме.*1,00.?.?МБ.*ATS-оцінка.*79.*Добре.*Тестовий підсумок/);
  assert.match(texts(switched), /New vacancies\.pdf/);
  assert.match(texts(switched), /Деталі порівняння.*Написання SQL-запитів/);
  assert.match(texts(switched), /Add application.*Apply now · Active resume/);
  assert.equal(find(switched, item => item.type === "NativeSelect")[0].props.value, "job");
  assert.equal(calls.length, 1, "Switching language does not rerun comparisons or ATS");
  assert.equal(named.summary, atsCheck.summary);
});

test("only unrecognized stored ATS feedback shows the localized original-language notice", () => {
  for (const language of ["en", "uk"]) {
    const { ResumeAtsCheckCard } = component(resume + "resume-ats-check-card.tsx", {
      language, hasOriginalFeedback: raw => raw.createdAt === "historic-fixture",
    });
    const input = { initialResume: { id: "fixture", fileSizeBytes: 1 }, vacancies: [] };
    const notice = language === "en" ? "Some saved feedback is shown in its original language." : "Деякі збережені пояснення показано мовою оригіналу.";
    const known = { ...atsCheck, extractedTextPreview: "Untranslated private content" };
    assert.ok(!texts(ResumeAtsCheckCard({ ...input, initialAtsCheck: known })).includes(notice));
    assert.ok(texts(ResumeAtsCheckCard({ ...input, initialAtsCheck: { ...known, createdAt: "historic-fixture" } })).includes(notice));
  }
});

test("ATS report switches all tabs and empty/filled panels without translating resume evidence", () => {
  let language = "en";
  const state = persistentState();
  const { AtsAnalysisReport } = component(resume + "ats-analysis-report.tsx", {
    language: () => language,
    useState: state.useState,
  });
  const result = {
    ...atsCheck, extractedTextPreview: "Apply now", goodPoints: ["Fixture strength"],
    parsedDataPreview: {
      profile: { name: "Active resume", email: "fixture@example.invalid", links: ["https://test.invalid"], timeline: [
        { title: "New applications", company: "Apply now", period: "2018 – 2020", bulletCount: 1 },
      ] },
      bulletInspection: [{ index: 1, text: "Apply immediately", wordCount: 21, hasActionVerb: true, hasMetric: false,
        isDuplicate: true, contextKeywords: ["SQL"], weakPhrases: ["assisted with"] }],
    },
  };
  const render = (check = result, showExtractedText = false) => {
    state.reset();
    return AtsAnalysisReport({ atsCheck: check, showExtractedText });
  };
  const tabs = markup => find(markup, item => item.props.role === "tab");
  const en = render();
  assert.deepEqual(tabs(en).map(texts), ["Categories (1)", "Experience bullets", "ATS preview", "Strengths"]);
  assert.equal(find(en, item => item.props.role === "tablist")[0].props["aria-label"], "ATS report sections");
  assert.match(texts(en), /Structure.*1 issue.*Synthetic check · Review/);
  tabs(en)[1].props.onClick();
  const bullets = render();
  assert.match(texts(bullets), /Apply immediately.*Uses an action verb.*No measurable result.*21 words.*SQL.*assisted with.*Duplicate/);
  language = "uk";
  const bulletsUk = render();
  assert.deepEqual(tabs(bulletsUk).map(texts), ["Категорії (1)", "Аналіз пунктів досвіду", "Як ATS читає резюме", "Сильні сторони"]);
  assert.equal(tabs(bulletsUk)[1].props["aria-selected"], true);
  assert.match(texts(bulletsUk), /Apply immediately.*Є дієслово дії.*Без результату в цифрах.*21 слово.*SQL.*assisted with.*Повтор/);
  tabs(bulletsUk)[2].props.onClick();
  const parsed = render(result, true);
  assert.match(texts(parsed), /Знайдені контактні дані.*Active resume.*fixture@example.invalid.*Хронологія досвіду.*New applications.*Apply now.*2018 – 2020.*Сховати витягнутий текст/);
  assert.equal(texts(find(parsed, el => el.type === "pre")[0]), "Apply now");
  assert.equal(find(parsed, el => el.props["aria-expanded"] === true)[0].props["aria-controls"], "mock-ats-extracted-text");
  assert(!find(render(), el => el.type === "pre").length);
  tabs(parsed)[3].props.onClick();
  assert.match(texts(render()), /Fixture strength/);
  assert.match(texts(render({ ...result, goodPoints: [] })), /Сильних сторін поки не виявлено/);
  language = "en";
  assert.equal(tabs(render())[3].props["aria-selected"], true);
  assert.match(texts(render({ ...result, goodPoints: [] })), /No strengths were identified/);
});

test("upload validation and provider failures use bilingual, actionable errors, not raw exceptions", async () => {
  let language = "en", pending, response;
  const state = persistentState();
  const mutations = {
    file: undefined,
    transition: callback => { pending = callback(); },
    fetch: async () => {
      assert.ok(response, "Client-side validation must run before a network upload");
      return response;
    },
  };
  const { ResumeAtsCheckCard } = component(resume + "resume-ats-check-card.tsx", {
    language: () => language, useState: state.useState, mutations,
  });
  const render = () => {
    state.reset();
    return ResumeAtsCheckCard({ initialResume: null, initialAtsCheck: null, vacancies: [] });
  };
  const button = (label) => find(render(), el => el.type === "Button" && texts(el) === label)[0];
  button("Upload resume").props.onClick();
  const content = find(render(), el => el.type === "SheetContent")[0];
  assert.equal(content.props["data-native-i18n"], true);
  assert.equal(find(content, el => el.type === "SheetClose")[0].props["aria-label"], "Close");
  const alert = () => {
    const body = render();
    const [element] = find(find(body, el => el.type === "SheetContent")[0], el => el.props.role === "alert");
    assert.ok(element, "The upload error must remain inside the modal’s focus trap");
    return texts(element);
  };
  for (const [file, expected] of [
    [undefined, /Choose a resume file first/],
    [new File([], "empty.pdf"), /The file is empty/],
    [new File([new Uint8Array(2621441)], "big.txt"), /exceeds 2\.5 MB/],
    [new File(["x"], "bad.exe"), /Choose a PDF, DOCX, or TXT file/],
    [new File(["x"], "x".repeat(201) + ".txt"), /1 to 200 characters/],
  ]) {
    mutations.file = file;
    button("Confirm upload").props.onClick();
    assert.match(alert(), expected);
    assert.equal(pending, undefined);
  }
  mutations.file = new File(["x"], "ok.txt");
  for (const [status, message, expected] of [
    [401, "Authentication is required", /Sign in to continue/],
    [429, "rateError>", /Too many requests/],
    [400, "Could not extract text from the uploaded PDF.", /couldn’t read the file/],
    [500, "PRIVATE-DATABASE DETAIL", /couldn’t upload your resume/],
  ]) {
    response = new Response(JSON.stringify({ error: message }), { status });
    button("Confirm upload").props.onClick();
    await pending;
    assert.match(alert(), expected);
    assert.doesNotMatch(alert(), /PRIVATE-DATABASE/);
  }
  language = "uk";
  assert.match(alert(), /Не вдалося завантажити резюме/);
  assert.equal(find(render(), el => el.type === "SheetClose")[0].props["aria-label"], "Закрити");
  assert.ok(button("Підтвердити завантаження"));
});

test("pending ATS operations and route loading expose the selected language", () => {
  for (const language of ["en", "uk"]) {
    const { default: ResumeLoading } = component("src/app/resume/loading.tsx", { language });
    const loader = ResumeLoading();
    assert.equal(loader.props.label, language === "en" ? "Loading your resume ATS check…" : "Завантажуємо ATS-перевірку резюме…");
    const { ResumeAtsCheckCard } = component(resume + "resume-ats-check-card.tsx", { language, isPending: true });
    const card = ResumeAtsCheckCard({ initialResume: { id: "fixture", fileSizeBytes: 1 }, initialAtsCheck: atsCheck, vacancies: [] });
    const labels = find(card, el => el.type === "Button" && el.props.disabled).map(texts);
    assert.deepEqual(labels, language === "en" ? ["Checking…", "Uploading…", "Comparing…"] : ["Перевіряємо…", "Завантажуємо…", "Порівнюємо…"]);
  }
});

test("Resume Builder ATS projects the whole panel once and keeps raw draft evidence untouched", () => {
  let language = "en";
  const localized = [];
  const scanned = [];
  const raw = Object.freeze({
    ...atsCheck, score: 0, status: "high_risk", summary: "Original summary", goodPoints: Object.freeze(["Original strength"]),
    detectedSkills: Object.freeze(["Active resume", "GitHub Actions"]),
    issues: Object.freeze([{ code: "fixture", title: "Original title", description: "Original description" }]),
    improvements: Object.freeze([{ issueCode: "fixture", title: "Original tip", howToFix: "Original instructions", example: "Raw candidate sample" }]),
  });
  const { ResumeBuilderAtsPanel } = component(builder + "resume-builder-ats-panel.tsx", {
    language: () => language,
    hasOriginalFeedback: (result, options) => { scanned.push([result, options?.mode]); return result === raw; },
    localizeFeedback: (result, locale) => {
      localized.push([result, locale]);
      const uk = locale === "uk";
      return {
        ...result,
        summary: uk ? "Підсумок чернетки" : "Draft summary",
        goodPoints: result.goodPoints.length ? [uk ? "Сильна структура" : "Clear structure"] : [],
        issues: result.issues.map(issue => ({ ...issue, title: uk ? "Назва зауваження" : "Issue title", description: uk ? "Опис зауваження" : "Issue description" })),
        improvements: result.improvements.map(item => ({ ...item, howToFix: uk ? "Рекомендована дія" : "Recommended action" })),
      };
    },
  });
  const panel = (result = raw, checking = false) => ResumeBuilderAtsPanel({ result, isChecking: checking });
  const en = panel();
  assert.equal(en.props["data-native-i18n"], true);
  assert.match(texts(en), /ATS check.*High risk.*0\/100.*Draft summary.*Some saved feedback.*Clear structure.*Active resume.*GitHub Actions.*Issue title.*Issue description.*Recommended action.*Example: Raw candidate sample/);
  const shared = find(en, node => node.type === "AtsAnalysisReport")[0];
  assert.equal(shared.props.compact, true);
  assert.equal(shared.props.atsCheck.summary, "Draft summary");
  assert.equal(shared.props.atsCheck.detectedSkills, raw.detectedSkills);
  language = "uk";
  const uk = panel();
  assert.match(texts(uk), /Перевірка ATS.*Високий ризик.*0\/100.*Підсумок чернетки.*Деякі збережені пояснення.*Сильна структура.*Active resume.*GitHub Actions.*Назва зауваження.*Опис зауваження.*Рекомендована дія.*Приклад: Raw candidate sample/);
  assert.deepEqual(localized, [[raw, "en"], [raw, "uk"]]);
  assert.deepEqual(scanned, [[raw, "builder"], [raw, "builder"]]);
  assert.equal(raw.improvements[0].howToFix, "Original instructions");
  assert.match(texts(panel(null, true)), /Перевіряємо резюме/);
  assert.match(texts(panel(null)), /Запустіть перевірку/);
  assert.doesNotMatch(texts(panel(null)), /Деякі збережені пояснення/);
  const empty = panel({ ...raw, detectedSkills: [], goodPoints: [], issues: [], improvements: [] });
  assert.match(texts(empty), /Сильних сторін поки не виявлено.*Ключових слів із QA ще не знайдено.*Порад щодо покращення поки немає/);
  language = "en";
  assert.match(texts(panel(null, true)), /Checking the resume/);
  assert.match(texts(panel(null)), /Run the check/);
  assert.match(texts(panel({ ...raw, detectedSkills: [], goodPoints: [], issues: [], improvements: [] })), /No strengths were identified.*No QA keywords found yet.*No improvement tips were provided/);
});

test("paired theme tokens meet 4.5:1 for core text in both modes; paper alone keeps light surface", () => {
  const block = selector => css.match(new RegExp(selector + " \\{([\\s\\S]*?)\\n\\}"))[1];
  const tokens = body => Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+)/g)].map(([, name, value]) => [name, value]));
  function luminance(color) {
    if (color.startsWith("#")) {
      return [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
        .reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0);
    }
    const [l, c, degrees] = color.slice(6, -1).split(" ").map(Number);
    const h = degrees * Math.PI / 180, a = c * Math.cos(h), b = c * Math.sin(h);
    const [L, M, S] = [(l + .3963377774 * a + .2158037573 * b) ** 3, (l - .1055613458 * a - .0638541728 * b) ** 3,
      (l - .0894841775 * a - 1.2914855480 * b) ** 3];
    const rgb = [4.0767416621 * L - 3.3077115913 * M + .2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - .3413193965 * S,
      -.0041960863 * L - .7034186147 * M + 1.7076147010 * S].map(x => Math.max(0, Math.min(1, x)));
    return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
  }
  for (const mode of [":root", "\\.dark"]) {
    const palette = tokens(block(mode));
    for (const [fg, bg] of [["foreground", "background"], ["card-foreground", "card"], ["muted-foreground", "card"],
      ["muted-foreground", "muted"], ["accent-foreground", "accent"], ["primary-foreground", "primary"], ["primary", "card"],
      ["success-foreground", "success"], ["warning-foreground", "warning"], ["info-foreground", "info"], ["popover-foreground", "popover"]]) {
      const [a, b] = [luminance(palette[fg]), luminance(palette[bg])].sort((a, b) => b - a);
      assert((a + .05) / (b + .05) >= 4.5, `${mode}: ${fg}/${bg}`);
    }
  }
  const preview = read(builder + "resume-builder-preview-panel.tsx");
  assert.equal([...preview.matchAll(/\bbg-white\b/g)].length, 2);
  assert.match(preview, /data-resume-paper\s+className="[^"]*\bbg-white\b/);
  assert.match(preview, /<Card className="bg-card">/);
});
