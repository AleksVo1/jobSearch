#!/usr/bin/env node
// Mandatory local fixture gate; a green result is NOT a full release regression.
import { spawnSync } from "node:child_process";
import { accessSync, existsSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = resolveRoot();
const useLegacy = process.argv[2] === "--legacy";
const suites = [
  ["Node fixture contracts", [
    "tests/djinni-sync.test.mjs", "tests/settings-sync-summary.test.mjs", "tests/displayed-run-status.test.mjs",
    "tests/vacancy-description.test.mjs", "tests/vacancy-feed-empty.test.mjs", "tests/vacancy-list-navigation.test.mjs",
    "tests/workspace-theme.test.mjs", "tests/istqb-exam-session.test.mjs", "tests/qa-lead-outreach.test.mjs",
    "tests/qa-lead-search-batches.test.mjs"], true],
  ...[
    "scripts/test-vacancy-parser.mjs",
    "scripts/test-hr-agent.mjs",
    "scripts/test-hr-agent-cases.mjs",
    "scripts/test-hr-agent-recruiting.mjs",
    "scripts/test-hr-agent-resume-audit.mjs",
    "scripts/test-hr-agent-tailoring.mjs",
    "scripts/test-hr-agent-tailor-repository.mjs",
    "scripts/test-hr-agent-submissions.mjs",
    "scripts/test-hr-agent-submission-dedupe.mjs",
    "scripts/test-hr-agent-skills.mjs",
    "scripts/test-hr-agent-interview-prep.mjs",
  ].map(file => [file, [file], false]),
];
const legacy = ["Legacy application history (diagnostic, not a smoke pass)", ["scripts/test-application-history.mjs"], false];

function resolveRoot() {
  return realpathSync(join(dirname(fileURLToPath(import.meta.url)), ".."));
}
function assertReady() {
  if (Number(process.versions.node.split(".")[0]) < 24) throw Error("QA smoke requires Node 24+.");
  if (process.argv.length > 3 || (process.argv[2] && !useLegacy)) throw Error("Use npm run qa:smoke or npm run qa:legacy.");
  const tests = useLegacy ? [legacy] : suites;
  const missing = tests.flatMap(([, args]) => args.filter(arg => !arg.startsWith("--")))
    .filter(filename => !existsSync(join(root, filename)));
  if (missing.length) throw Error("Required test file(s) missing: " + missing.join(", "));
  try { accessSync(join(root, "node_modules/typescript/package.json")); }
  catch { throw Error("Dependencies not installed. Use npm ci with the checked-in lockfile first."); }
}
const deny = "data:text/javascript," + encodeURIComponent([
  'import net from "node:net"; import dgram from "node:dgram"; import dns from "node:dns";',
  'import { syncBuiltinESMExports } from "node:module";',
  'const blocked = () => { throw new Error("External networking is disabled in offline QA"); };',
  'globalThis.fetch = blocked; net.Socket.prototype.connect = blocked; dgram.createSocket = blocked;',
  'for (const name of Object.keys(dns)) if (/^(lookup|resolve|reverse)/.test(name) && typeof dns[name] === "function") dns[name] = blocked;',
  'for (const name of Object.keys(dns.promises)) if (/^(lookup|resolve|reverse)/.test(name) && typeof dns.promises[name] === "function") dns.promises[name] = async () => blocked();',
  'syncBuiltinESMExports();',
].join("\n"));
function settings() {
  const deps = realpathSync(join(root, "node_modules"));
  const readOnly = ["scripts", "tests", "src", "public", "package.json", "tsconfig.json", "node_modules"]
    .filter(path => existsSync(join(root, path))).map(path => "--allow-fs-read=" + join(root, path));
  return {
    flags: ["--permission", ...readOnly, "--allow-fs-read=" + deps, "--import", deny],
    // Whitelist, not a blacklist: no auth token, database URL, AI key, HOME or NODE_OPTIONS inherited.
    options: { cwd: root, env: { LANG: "C.UTF-8", TZ: "UTC" }, encoding: "utf8", timeout: 40000, maxBuffer: 5 * 1024 * 1024 },
  };
}
function run([name, args, tap], { flags, options }) {
  const started = performance.now();
  const invocation = tap ? ["--test-reporter=tap", "--input-type=module", "--eval",
    args.filter(arg => !arg.startsWith("--"))
      .map(file => "await import(" + JSON.stringify(pathToFileURL(join(root, file)).href) + ");").join("\n")
  ] : args;
  const result = spawnSync(process.execPath, [...flags, ...invocation], options);
  const text = result.stdout ?? "";
  if (text) process.stdout.write(text);
  if (result.stderr) process.stderr.write(result.stderr);
  const duration = ((performance.now() - started) / 1000).toFixed(2);
  let reason = result.error?.message || result.signal || (result.status === 0 ? "" : "exit " + result.status);
  if (tap && !reason) {
    const count = Number(text.match(/^# tests (\d+)\s*$/m)?.[1]);
    const passed = Number(text.match(/^# pass (\d+)\s*$/m)?.[1]);
    const skipped = Number(text.match(/^# skipped (\d+)\s*$/m)?.[1]);
    const todo = Number(text.match(/^# todo (\d+)\s*$/m)?.[1]);
    if (!(count > 0 && passed === count && skipped === 0 && todo === 0)) {
      reason = "required TAP tests missing, skipped, todo or non-passing";
    }
  }
  console.log((reason ? "FAIL " : "PASS ") + name + " (" + duration + "s)" + (reason ? " — " + reason : ""));
  return !reason;
}
try {
  assertReady();
  const config = settings();
  const selfTest = ["QA isolation",
    ["--input-type=module", "--eval", [
      'import assert from "node:assert/strict"; import { join } from "node:path"; import net from "node:net";',
      'assert.deepEqual(Object.keys(process.env).sort(), ["LANG","TZ"]);',
      'for (const f of [".env",".env.local",".env.production",".env.production.local"]) assert.equal(process.permission.has("fs.read",join(process.cwd(),f)), false, f);',
      'assert.equal(process.permission.has("fs.write",join(process.cwd(),"scripts","qa-smoke.mjs")), false);',
      'assert.throws(()=>fetch("https://invalid.example"),/networking is disabled/);',
      'assert.throws(()=>new net.Socket().connect(9999,"127.0.0.1"),/networking is disabled/);',
    ].join("\n")], false];
  if (!run(selfTest, config)) throw Error("Unsafe or unsupported test environment; neither fixtures nor legacy ran.");
  if (useLegacy) {
    const passed = run(legacy, config);
    console.log("Diagnostic only. A legacy failure is a failure, not a skip or smoke pass.");
    process.exitCode = passed ? 0 : 1;
  } else {
    const passed = suites.map(test => run(test, config)).filter(Boolean).length;
    console.log("\n" + (passed === suites.length ? "SMOKE PASS" : "SMOKE FAIL") + " (" + passed + "/" + suites.length + " required groups)");
    console.log("NOT RUN by this command: browser suites, SEO HTTP, legacy application-history, full same-SHA QA, live integrations.");
    console.log("Release decision requires the independent matrix in scripts/QA-GATE.md.");
    process.exitCode = passed === suites.length ? 0 : 1;
  }
} catch (error) {
  console.error("QA gate: " + error.message);
  process.exitCode = 1;
}
