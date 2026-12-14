import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const repository = fileURLToPath(new URL("../", import.meta.url));
const sandbox = mkdtempSync(join(tmpdir(), "application-history-ui-"));
const evidence = process.env.APPLICATION_HISTORY_EVIDENCE_DIR ? resolve(process.env.APPLICATION_HISTORY_EVIDENCE_DIR) : null;
const browserPath = process.env.BROWSER_EXECUTABLE_PATH ||
  ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
const modeHeader = "x-application-history-fixture";
const diag = '[data-testid="pipeline-diagnostics"]';
const historySummary = '[data-testid="application-stage-history"]';
const outcomes = '[data-testid="application-outcomes"]';
const fixtureMarker = "QA invited only (history UI fixture v2)";
let next;

const serviceStub = `
import { headers } from "next/headers";
import { buildApplicationPipelineDiagnostics, type ApplicationPipelineDiagnostics, type ApplicationPipelineEvent, type ApplicationPipelineInput } from "@/features/applications/pipeline";

const date = new Date("2025-05-01T12:00:00.000Z");
const statusDate = new Date("2025-05-02T12:00:00.000Z");
const declared = [
  { id: "a", title: ${JSON.stringify(fixtureMarker)}, responseStatus: "interview_scheduled" },
  { id: "b", title: "QA screened (history UI fixture)", responseStatus: "interview_scheduled" },
  { id: "c", title: "QA confirmed offer (history UI fixture)", responseStatus: "offer" },
] as const;

async function mode() { return (await headers()).get(${JSON.stringify(modeHeader)}); }

async function records() {
  const selected = await mode();
  if (selected === "status-only") return [{ ...declared[0], responseStatus: "offer" as const }];
  if (["archived", "screening-only", "completed"].includes(selected ?? "")) return [
    ...Array.from({ length: 10 }, (_, i) => ({ id: "pending" + i, title: "Pending " + i, responseStatus: "no_response" as const })),
    { id: "archived-a", title: "Archived interview", responseStatus: "rejected" as const },
    { id: "archived-b", title: "Archived task", responseStatus: "offer" as const },
  ];
  return declared;
}

export async function listApplications() {
  return (await records()).map(item => ({
    id: item.id,
    vacancyId: "fixture-vacancy-" + item.id,
    applicationDate: date,
    responseDate: statusDate,
    responseStatus: item.responseStatus,
    notes: null,
    vacancy: {
      id: "fixture-vacancy-" + item.id,
      title: item.title,
      companyName: "Fixture employer",
      vacancyUrl: "https://example.invalid/" + item.id,
      source: "djinni",
      sourcePayload: null,
      workFormat: "remote",
    },
  }));
}

export async function listCachedResumeMatchesForVacancies(_vacancies: unknown[]) { return new Map(); }
export async function ensureApplicationsSchema() {}

export async function getApplicationPipelineSnapshot() {
  if ((await mode()) === "unavailable") throw new Error("Synthetic history source unavailable");
  const selected = await records();
  const input: ApplicationPipelineInput[] = selected.map(item => ({
    id: item.id, applicationDate: date, responseStatus: item.responseStatus,
  }));
  const events: ApplicationPipelineEvent[] = [];
  function add(applicationId: string, stage: ApplicationPipelineEvent["stage"], kind: ApplicationPipelineEvent["kind"], occurredAt: string) {
    events.push({ id: "synthetic-event-" + events.length, applicationId, stage, kind,
      fromStatus: null, toStatus: declared.find(item => item.id === applicationId)?.responseStatus ?? null,
      occurredAt, recordedAt: occurredAt });
  }
  for (const record of selected) {
    add(record.id, "applied", "created", date.toISOString());
    add(record.id, "technical", "status", statusDate.toISOString());
  }
  if (selected.length > 3) {
    const testMode = await mode();
    for (const [applicationId, toStatus] of [
      ["archived-a", "interview_scheduled"], ["archived-a", "test_task"],
      ["archived-a", "rejected"], ["archived-b", "test_task"], ["archived-b", "offer"],
    ] as const) {
      if (testMode === "screening-only" && toStatus === "interview_scheduled") continue;
      events.push({ id: "stage-" + events.length, applicationId, kind: "status", stage: null, fromStatus: null, toStatus,
        occurredAt: statusDate.toISOString(), recordedAt: statusDate.toISOString() });
    }
    if (["screening-only", "completed"].includes(testMode ?? "")) {
      add("archived-a", "screening", "milestone", "2025-05-03T11:00:00.000Z");
      add("archived-a", "screening", "milestone", "2025-05-03T11:30:00.000Z");
    }
    if (testMode === "completed") {
      add("archived-a", "technical", "milestone", "2025-05-03T12:00:00.000Z");
      add("archived-a", "technical", "milestone", "2025-05-04T12:00:00.000Z");
      add("archived-a", "test_task", "milestone", "2025-05-05T12:00:00.000Z");
    }
  } else if (selected.length > 1) {
    add("b", "screening", "milestone", "2025-05-04T12:00:00.000Z");
    add("b", "screening", "milestone", "2025-05-05T12:00:00.000Z");
    add("c", "screening", "milestone", "2025-05-04T12:00:00.000Z");
    add("c", "technical", "milestone", "2025-05-06T12:00:00.000Z");
    add("c", "offer", "milestone", "2025-05-07T12:00:00.000Z");
  }
  const diagnostics = buildApplicationPipelineDiagnostics(input, events, new Date("2025-12-01T12:00:00.000Z"));
  if ((await mode()) === "legacy-contract") {
    const { statusSignals: _removed, ...legacyWireShape } = diagnostics;
    return { diagnostics: legacyWireShape as ApplicationPipelineDiagnostics, events }; // Test-only wire shape for an incomplete rollout.
  }
  return { diagnostics, events };
}

export async function getApplicationPipelineDiagnostics() {
  return (await getApplicationPipelineSnapshot()).diagnostics;
}
`;

async function getOrigin() {
  if (process.env.APPLICATION_HISTORY_FIXTURE_URL) {
    const remote = new URL(process.env.APPLICATION_HISTORY_FIXTURE_URL);
    assert(remote.protocol === "http:" && remote.hostname === "127.0.0.1");
    const response = await fetch(remote.origin + "/applications", { signal: AbortSignal.timeout(10000) });
    assert.equal(response.status, 200);
    assert((await response.text()).includes(fixtureMarker), "Expected the current offline fixture revision.");
    return remote.origin;
  }
  const reservedServer = createServer();
  const desiredPort = Number(process.env.APPLICATION_HISTORY_FIXTURE_PORT || 0);
  assert(Number.isInteger(desiredPort) && desiredPort >= 0 && desiredPort <= 65535);
  await new Promise((done, reject) => {
    reservedServer.once("error", reject);
    reservedServer.listen(desiredPort, "127.0.0.1", done);
  });
  const { port } = reservedServer.address();
  await new Promise(done => reservedServer.close(done));

  for (const filename of ["src", "public", "package.json", "tsconfig.json", "next.config.ts", "next-env.d.ts", "postcss.config.mjs", "components.json"]) {
    if (existsSync(join(repository, filename))) cpSync(join(repository, filename), join(sandbox, filename), { recursive: true });
  }
  symlinkSync(join(repository, "node_modules"), join(sandbox, "node_modules"), "dir");
  writeFileSync(join(sandbox, "src/app/applications/_history-ui-fixture.ts"), serviceStub);
  for (const [filename, expected] of [["src/app/applications/page.tsx", 3], ["src/app/api/applications/diagnostics/route.ts", 2]]) {
    const path = join(sandbox, filename);
    const source = readFileSync(path, "utf8");
    const serviceImports = /^import\s+\{([\s\w,]+)\}\s+from\s+"@\/server\/services\/(application-service|resume-match-service|application-history-service)";$/gm;
    const matches = [...source.matchAll(serviceImports)];
    assert.equal(matches.length, expected, `Unrecognized fixture service imports in ${filename}`);
    assert(matches.every(match => !match[1].includes("getApplicationProgressCounts")), "Legacy mixed progress must not feed this page.");
    writeFileSync(path, source.replace(serviceImports, 'import {$1} from "@/app/applications/_history-ui-fixture";'));
  }

  const origin = `http://127.0.0.1:${port}`;
  let log = "";
  next = spawn(process.execPath, [join(repository, "node_modules/next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: sandbox, env: { HOME: process.env.HOME, PATH: process.env.PATH, NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [next.stdout, next.stderr]) stream.on("data", chunk => { log = (log + chunk).slice(-10000); });
  try {
    for (let i = 0; i < 100; i++) {
      if (next.exitCode !== null) throw new Error(`Next exited: ${next.exitCode}`);
      let response;
      try { response = await fetch(origin + "/applications", { signal: AbortSignal.timeout(60000) }); } catch {}
      if (response) {
        assert.equal(response.status, 200);
        assert((await response.text()).includes(fixtureMarker));
        return origin;
      }
      await new Promise(done => setTimeout(done, 250));
    }
    throw new Error("Fixture did not start");
  } catch (error) {
    console.error(log);
    throw error;
  }
}

const transitionIds = ["applied_screening", "screening_technical", "technical_offer"];
const stages = ["screening", "technical", "test_task", "offer"];
const copy = {
  en: { diagnostic: "Pipeline diagnostics", outcomes: "Current application statuses", invite: "Interview scheduled status",
    confirmed: "Completed technical interview", explainer: "A current status or an invitation does not mean the stage was completed.",
    error: "Application history is unavailable.", retry: "Retry" },
  uk: { diagnostic: "Діагностика воронки", outcomes: "Поточні статуси відгуків", invite: "Статус «Співбесіда запланована»",
    confirmed: "Проведена технічна співбесіда", explainer: "Поточний статус або запрошення не доводять, що етап відбувся.",
    error: "Історія відгуків недоступна.", retry: "Повторити" },
};

async function checkCopy(page, selector, expected) {
  try {
    await page.waitForFunction((selector, expected) => document.querySelector(selector)?.innerText.includes(expected), {}, selector, expected);
  } catch (error) {
    console.error({ selector, expected, state: await page.evaluate(selector => ({
      url: location.href, language: document.documentElement.lang, savedLanguage: localStorage.getItem("job-search-language"),
      text: document.querySelector(selector)?.textContent,
      heading: document.querySelector("main h2")?.textContent,
    }), selector) });
    throw error;
  }
}

async function runScenario(origin, width, language) {
  const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ["--no-sandbox", "--no-zygote", "--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    const page = await browser.newPage();
    const errors = [];
    const requests = [];
    page.setDefaultTimeout(20000);
    page.on("pageerror", error => errors.push(error.message));
    await page.setRequestInterception(true);
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.origin !== origin || (url.pathname.startsWith("/api/") && url.pathname !== "/api/applications/diagnostics") || request.method() !== "GET") {
        return void request.abort();
      }
      if (url.pathname === "/api/applications/diagnostics") requests.push(request.method());
      void request.continue();
    });
    await page.setViewport({ width, height: 900, deviceScaleFactor: 1, hasTouch: width < 500 });
    await page.evaluateOnNewDocument(language => {
      localStorage.setItem("job-search-theme", "light");
      localStorage.setItem("job-search-language", language);
    }, language);

    const local = copy[language];
    const record = (status) => page.$eval(`${outcomes} [data-current-status="${status}"] dd`, el => Number(el.innerText));
    const getHistory = () => page.$$eval(historySummary + " [data-history-stage]", nodes =>
      nodes.map(el => [el.dataset.historyStage, Number(el.querySelector("strong").innerText), Number(el.querySelector("b").innerText)]));
    const getStages = () => page.$$eval(`${diag} [data-confirmed-stage] dd`, nodes => nodes.map(el => Number(el.innerText)));
    const getTransitions = () => page.$$eval(`${diag} [data-transition]`, nodes => nodes.map(el => ({
      id: el.getAttribute("data-transition"),
      value: el.querySelector("p.tabular-nums").innerText.trim(),
    })));
    async function open(search = "") {
      await page.goto(origin + "/applications" + search, { waitUntil: "load" });
      await checkCopy(page, diag + " [data-slot=card-title]", local.diagnostic);
      await checkCopy(page, outcomes + " [data-slot=card-title]", local.outcomes);
      assert.equal(await page.evaluate(() => document.documentElement.lang), language);
    }
    async function shot(state) {
      if (evidence) await page.screenshot({ path: join(evidence, `history-${width}-${language}-${state}.png`), fullPage: true });
    }

    await open();
    const format = new Intl.NumberFormat(language === "uk" ? "uk-UA" : "en-US", { style: "percent", maximumFractionDigits: 2 });
    assert.deepEqual(await getTransitions(), transitionIds.map((id, i) => ({
      id, value: `${[2, 1, 1][i]} / ${[3, 2, 1][i]} · ${format.format([.6667, .5, 1][i])}`,
    })));
    assert.deepEqual(await getStages(), [2, 1, 0, 1]);
    assert.deepEqual(await page.$$eval(`${diag} [data-confirmed-stage]`, nodes => nodes.map(el => el.getAttribute("data-confirmed-stage"))), stages);
    await checkCopy(page, `${diag} [data-confirmed-stage="technical"] dt`, local.confirmed);
    assert.equal(await record("interview_scheduled"), 2);
    assert.equal(await record("screening"), 0);
    assert.equal(await record("offer"), 1);
    await checkCopy(page, `${outcomes} [data-current-status="interview_scheduled"] dt`, local.invite);
    assert.deepEqual(requests, [], "SSR diagnostics should not refetch on an ordinary language switch.");

    await page.$eval(diag + " summary", element => element.focus());
    await page.keyboard.press("Enter");
    await checkCopy(page, diag + " details[open] p", local.explainer);
    const overflow = await page.evaluate(({ diag, outcomes }) => {
      const boxes = [document.querySelector(diag), document.querySelector(outcomes), document.querySelector(diag + " details[open] p")];
      return { document: document.documentElement.scrollWidth - innerWidth, panels: boxes.map(el => el.scrollWidth - el.clientWidth) };
    }, { diag, outcomes });
    assert.equal(overflow.document, 0);
    assert(overflow.panels.every(value => value <= 1), "Analytics and the disclosure must not overflow horizontally.");
    await shot("positive");

    await open("?search=qa%20invited");
    await checkCopy(page, "table", fixtureMarker);
    assert.equal(await page.$$eval("table tbody tr", rows => rows.length), 1);
    assert.equal(await record("interview_scheduled"), 1, "Outcomes must follow the table filter.");
    assert.equal(await record("offer"), 0, "Excluded rows must not affect Outcomes.");
    assert.equal((await getTransitions())[0].value.startsWith("2 / 3"), true, "Filters must not affect confirmed conversion.");

    await page.setExtraHTTPHeaders({ [modeHeader]: "archived" });
    await open();
    assert.equal(await page.$$eval("table tbody tr", rows => rows.length), 10);
    assert.equal(await record("interview_scheduled"), 0);
    assert.equal(await record("test_task"), 0);
    assert.deepEqual(await getHistory(), [["interview", 1, 0], ["test_task", 2, 0]], "History includes filtered applications beyond page 1");
    assert.deepEqual(await getStages(), [0, 0, 0, 0], "Historical status does not prove completion");
    await checkCopy(page, historySummary, language === "uk" ? "Історія етапів" : "Application stage history");
    await open("?status=offer");
    assert.deepEqual(await getHistory(), [["interview", 0, 0], ["test_task", 1, 0]]);
    const trail = '[data-testid="application-progress-trail"]';
    await checkCopy(page, trail, language === "uk" ? "Тестове завдання отримано" : "Test task received");
    assert.equal(await page.$eval(trail, a => a.getAttribute("href")), "/applications/archived-b");
    await page.setExtraHTTPHeaders({ [modeHeader]: "screening-only" });
    await open("?visible=20");
    const getConfirmed = () => page.$eval(historySummary + " [data-confirmed=screening]", el => Number(el.innerText));
    assert.equal(await getConfirmed(), 1, "Two HR milestones on one application count once");
    assert.deepEqual(await getHistory(), [["interview", 1, 0], ["test_task", 2, 0]]);
    assert.deepEqual(await getStages(), [1, 0, 0, 0]);
    await checkCopy(page, trail, language === "uk" ? "HR-скринінг відбувся" : "HR screening completed");

    await page.setExtraHTTPHeaders({ [modeHeader]: "completed" });
    await open("?visible=20");
    assert.deepEqual(await getHistory(), [["interview", 1, 1], ["test_task", 2, 1]]);
    assert.equal(await getConfirmed(), 1);
    assert.deepEqual(await getStages(), [1, 1, 1, 0]);
    const archivedTrail = 'a[href="/applications/archived-a"]' + trail;
    await checkCopy(page, archivedTrail, language === "uk" ? "Технічна співбесіда відбулася" : "Technical interview completed");
    await checkCopy(page, trail, language === "uk" ? "Тестове завдання виконано" : "Test task completed");
    assert.equal(await page.$eval(trail, a => a.getAttribute("href")), "/applications/archived-a");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await shot("archived-progress");

    await page.setExtraHTTPHeaders({ [modeHeader]: "status-only" });
    await open();
    assert.equal(await record("offer"), 1);
    assert.deepEqual(await getStages(), [0, 0, 0, 0]);
    const statusOnly = await getTransitions();
    assert.equal(statusOnly[0].value, `0 / 1 · ${format.format(0)}`);
    assert.deepEqual(statusOnly.slice(1).map(row => row.value), ["0 / 0 · —", "0 / 0 · —"]);
    assert.equal(await page.$$eval(`${diag} [data-transition] [aria-hidden="true"]`, rows => rows.length), 1, "A null denominator must render no bar or zero percent.");
    if (width === 390) await shot("zero-denominator");

    if (width === 390) {
      await page.setExtraHTTPHeaders({ [modeHeader]: "legacy-contract" });
      await open();
      await checkCopy(page, diag + ' [role="alert"]', local.error);
      assert.deepEqual(await getTransitions(), [], "An old response without the status/event split must not be shown as confirmed.");
    }

    await page.setExtraHTTPHeaders({ [modeHeader]: "unavailable" });
    await open();
    await checkCopy(page, diag + ' [role="alert"]', local.error);
    assert.deepEqual(await getHistory(), [], "Do not display a false historical zero during an outage");
    await checkCopy(page, historySummary + ' [role="alert"]', language === "uk" ? "Оновити сторінку" : "Reload page");
    assert.deepEqual(await getStages(), []);
    assert.deepEqual(await getTransitions(), []);
    assert.equal(await page.$$eval("table tbody tr", rows => rows.length), 3);
    assert.equal(await record("interview_scheduled"), 2, "Statuses remain available if conversion source fails.");
    const response = await page.evaluate(async () => {
      const result = await fetch("/api/applications/diagnostics");
      const body = await result.json();
      return { status: result.status, code: body.code, cache: result.headers.get("Cache-Control") };
    });
    assert.deepEqual(response, { status: 503, code: "source_unavailable", cache: "no-store" });
    if (width === 390) await shot("source-unavailable");

    await page.setExtraHTTPHeaders({});
    await checkCopy(page, diag + " button", local.retry);
    await page.locator(diag + " button").click();
    await page.waitForSelector(diag + " [data-transition]");
    assert.equal((await getTransitions())[0].value.startsWith("2 / 3"), true);
    assert.equal(await page.$(diag + ' [role="alert"]'), null);
    await page.setExtraHTTPHeaders({ [modeHeader]: "unavailable" });
    await open("?status=interview_scheduled&visible=20");
    const retryHistory = historySummary + ' [role="alert"] a';
    assert.equal(await page.$eval(retryHistory, a => a.getAttribute("href")), "/applications?status=interview_scheduled&visible=20");
    await page.setExtraHTTPHeaders({});
    await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.click(retryHistory)]);
    await checkCopy(page, historySummary, language === "uk" ? "Історія етапів" : "Application stage history");
    assert.deepEqual(await getHistory(), [["interview", 2, 0], ["test_task", 0, 0]]);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ width, language, result: "PASS", expected: ["2/3", "1/2", "1/1"], browser: await browser.version(), diagnosticsGets: requests.length }));
  } finally {
    await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 2500).unref())]);
    browser.process()?.kill();
  }
}

try {
  const origin = await getOrigin();
  if (process.argv.includes("--serve")) {
    console.log(`APPLICATION_HISTORY_FIXTURE_READY ${origin}/applications`);
    await new Promise(done => {
      process.once("SIGINT", done);
      process.once("SIGTERM", done);
      next?.once("exit", done);
    });
  } else {
    assert(browserPath, "Set BROWSER_EXECUTABLE_PATH.");
    if (evidence) mkdirSync(evidence, { recursive: true });
    const widths = process.env.APPLICATION_HISTORY_WIDTH ? [Number(process.env.APPLICATION_HISTORY_WIDTH)] : [320, 390, 1440];
    const languages = process.env.APPLICATION_HISTORY_LANGUAGE ? [process.env.APPLICATION_HISTORY_LANGUAGE] : ["uk", "en"];
    for (const width of widths) for (const language of languages) await runScenario(origin, width, language);
  }
} finally {
  if (next && next.exitCode === null) {
    await new Promise(done => {
      next.once("exit", done);
      next.kill();
      setTimeout(done, 3000).unref();
    });
  }
  rmSync(sandbox, { recursive: true, force: true });
}
