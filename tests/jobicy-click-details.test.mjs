import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { createContext, runInContext } from "node:vm";

const root = new URL("../src/features/vacancies/", import.meta.url);
const vm = createContext({ Number, URL, URLSearchParams, AbortController, TextEncoder,
  fetch() { throw Error("Actual network is forbidden in this fixture"); } });
const modules = new Map();
function open(name) {
  if (modules.has(name)) return modules.get(name);
  assert.match(name, /^\.\/(jobicy-click-details|jobicy-snapshot-view|external-pilot-feed)$/);
  const file = new URL(name + ".ts", root);
  const exports = {};
  modules.set(name, exports);
  const code = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  runInContext(`(function(exports,require){${code}\n})`, vm)(exports, open);
  return exports;
}
const { createJobicyClickDetails, jobicyClickDetailsKey } = open("./jobicy-click-details");
const href = "https://jobicy.com/jobs/12-synthetic-qa?utm_source=fixture#apply";
const row = { freshness: "current", fetchedAt: null, job: {
  source: "jobicy", externalId: "12", detailsId: "12", applicationLink: href, attribution: { url: href },
} };
const scopeJob = { source: "jobicy", externalId: "12", sourceUrl: href, applicationUrl: href };
const good = (text = "Synthetic QA duties") => ({
  kind: "detail", row: { state: "unknown", job: scopeJob },
  detail: { ...scopeJob, state: "complete", blocks: [{ kind: "paragraph", text }] },
});
const signal = () => new AbortController().signal;
const inspect = result => [result.kind, result.detail?.description.state, result.detail?.job.applicationLink];
const fallback = ["detail", "unavailable", href];
const rowFor = (change = {}) => ({ ...row, job: { ...row.job, ...change } });
const defer = () => {
  let send;
  const promise = new Promise(resolve => { send = resolve; });
  return { promise, send };
};

test("no mount read or disabled/stale/invalid-bound call; current click only and frozen relative GET contract", async () => {
  const calls = [];
  const fetcher = async (...args) => { calls.push(args); return Response.json(good()); };
  const active = createJobicyClickDetails(row, "941", fetcher);
  assert.deepEqual(calls, []);
  for (const [candidate, fence] of [
    [row, null], [row, "0941"], [row, "9223372036854775808"], [row, "41&unexpected=1"],
    [{ ...row, freshness: "stale" }, "941"], [rowFor({ detailsId: "11" }), "941"],
    [rowFor({ applicationLink: "https://other.invalid/" }), "941"],
    [rowFor({ source: "himalayas" }), "941"],
  ]) {
    assert.equal(jobicyClickDetailsKey(candidate, fence), null);
    await createJobicyClickDetails(candidate, fence, fetcher)("jobicy", "12", signal());
  }
  await active("himalayas", "12", signal());
  await active("jobicy", "13", signal());
  const cancellation = new AbortController();
  cancellation.abort();
  await active("jobicy", "12", cancellation.signal);
  assert.deepEqual(calls, []);
  const trigger = signal();
  const shown = await active("jobicy", "12", trigger);
  assert.deepEqual(inspect(shown), ["detail", "complete", href]);
  assert.equal(shown.detail.description.blocks[0].text, "Synthetic QA duties");
  assert.equal(calls.length, 1);
  const [target, { signal: usedSignal, ...options }] = calls[0];
  assert.equal(target, "/api/sources/pilot/details?source=jobicy&id=12&fence=941");
  assert.equal(usedSignal, trigger);
  assert.deepEqual(options, {
    method: "GET", credentials: "same-origin", mode: "same-origin", cache: "no-store", redirect: "error",
  });
  await active("jobicy", "12", signal());
  assert.equal(calls.length, 1, "a completed same-snapshot description is already present");
  assert.notEqual(jobicyClickDetailsKey(row, "942"), jobicyClickDetailsKey(row, "941"));
});

test("unavailable, changed, removed, blocked, 429, malformed and transport results all retain the exact original", async () => {
  const cases = [
    [200, { kind: "unavailable", reason: "body_unavailable", row: { job: scopeJob } }],
    [409, { kind: "unavailable", reason: "snapshot_changed" }], [404, { code: "not_found" }],
    [401, { code: "auth_required" }], [429, { code: "backoff" }], [503, { code: "unavailable" }],
  ];
  for (const [status, payload] of cases) {
    let gets = 0;
    const click = createJobicyClickDetails(row, "941", async () => { gets++; return Response.json({ ...payload, message: "sealed" }, { status }); });
    assert.deepEqual(inspect(await click("jobicy", "12", signal())), fallback);
    assert.equal(gets, 1, "no automatic retry");
  }
  for (const get of [() => new Response("opaque gateway page", { status: 200 }), () => { throw Error("opaque network diagnostic"); }]) {
    const click = createJobicyClickDetails(row, "941", async () => get());
    assert.deepEqual(inspect(await click("jobicy", "12", signal())), fallback);
  }
});

test("only same source/id, exact URLs, fresh row and bounded complete text blocks are promoted", async () => {
  const a = good();
  for (const payload of [
    { ...a, fence: "942" }, { ...a, scope: { country: "PL" } },
    { ...a, row: { ...a.row, state: "stale" } },
    { ...a, row: { ...a.row, job: { ...scopeJob, externalId: "13" } } },
    { ...a, row: { ...a.row, job: { ...scopeJob, sourceUrl: "https://jobicy.com/jobs/13-other" } } },
    { ...a, detail: { ...a.detail, source: "himalayas" } },
    { ...a, detail: { ...a.detail, externalId: "13" } },
    { ...a, detail: { ...a.detail, applicationUrl: "https://jobicy.com/jobs/13-other" } },
    { ...a, detail: { ...a.detail, blocks: [{ kind: "html", text: "unsupported" }] } },
    good("<span>non-text markup marker</span>"), good(" "),
    { ...a, detail: { ...a.detail, blocks: Array(2).fill({ kind: "paragraph", text: "Ї".repeat(28_000) }) } },
  ]) {
    const click = createJobicyClickDetails(row, "941", async () => Response.json(payload));
    assert.deepEqual(inspect(await click("jobicy", "12", signal())), fallback);
  }
});

test("close/unmount aborts the same request; late response can't become the reopened or changed-fence details", async () => {
  const old = defer();
  const controllers = [];
  const click = createJobicyClickDetails(row, "941", async (_url, { signal }) => {
    controllers.push(signal);
    return controllers.length === 1 ? old.promise : Response.json(good("Reopened synthetic description"));
  });
  const closed = new AbortController();
  const abandoned = click("jobicy", "12", closed.signal);
  closed.abort();
  old.send(Response.json(good("Obsolete synthetic copy")));
  assert.deepEqual(inspect(await abandoned), fallback);
  assert.equal(controllers[0].aborted, true);
  const reopened = await click("jobicy", "12", signal());
  assert.equal(reopened.detail.description.blocks[0].text, "Reopened synthetic description");
  const newFence = createJobicyClickDetails(row, "942", async () => Response.json(good("New fence")));
  assert.equal((await newFence("jobicy", "12", signal())).detail.description.blocks[0].text, "New fence");
});

test("actual modal open/close callback carries cancellation to the loader and switches sessions by fence", async () => {
  const part = new URL("../src/components/vacancies/external-pilot-vacancy-card.tsx", import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(part, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } });
  const exports = {}, initial = [], requests = [];
  let cleanup;
  const react = {
    useState(value) { const i = initial.length; initial.push(value); return [value, next => { initial[i] = next; }]; },
    useRef: value => ({ current: value }),
    useEffect: perform => { cleanup = perform(); },
  };
  const element = (type, props, key) => ({ type, props, key });
  runInContext(`(function(exports,require){${outputText}\n})`, vm)(exports, specifier => {
    if (specifier === "react") return react;
    if (specifier === "react/jsx-runtime") return { jsx: element, jsxs: element, Fragment: "Fragment" };
    if (specifier === "@base-ui/react/dialog") return { Dialog: { Root: "Root", Trigger: "Trigger" } };
    if (specifier.startsWith("@/features/vacancies/")) return open("./" + specifier.split("/").at(-1));
    if (specifier === "@/components/providers/language-provider") return { useLanguage: () => ({ language: "en" }) };
    if (specifier === "@/lib/utils") return { cn: () => "" };
    return new Proxy({}, { get: (_obj, key) => key === "buttonVariants" ? () => "" : key });
  });
  const valid = { ...row, job: { ...row.job, salary: {}, eligibility: { reviewReasons: [] } } };
  const a = defer(), b = defer();
  const root = exports.ExternalPilotVacancyCard({ row: valid, loadDetails: (_source, _id, abortSignal) => {
    requests.push(abortSignal);
    return (requests.length === 1 ? a : b).promise;
  } });
  assert.equal(requests.length, 0);
  root.props.onOpenChange(true);
  assert.equal(requests.length, 1);
  root.props.onOpenChange(false);
  assert(requests[0].aborted);
  root.props.onOpenChange(true);
  assert.equal(requests.length, 2);
  a.send({ kind: "closed" });
  await Promise.resolve();
  assert.equal(initial[1], "loading", "old close response must not replace reopened state");
  cleanup();
  assert(requests[1].aborted);
  b.send({ kind: "closed" });
  const first = exports.JobicySnapshotCard({ row: valid, description: null, detailFence: "941" });
  const second = exports.JobicySnapshotCard({ row: valid, description: null, detailFence: "942" });
  const off = exports.JobicySnapshotCard({ row: valid, description: null, detailFence: null });
  assert.notEqual(first.key, second.key);
  assert.notEqual(second.key, off.key);
  assert.equal(off.props.detailFence, null);
});
