#!/usr/bin/env node
// Invoke only against the local synthetic Next fixture, with no production .env files.
import { spawnSync } from "node:child_process";
import { accessSync, constants, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = realpathSync(join(dirname(fileURLToPath(import.meta.url)), ".."));
const [profile, input, executable] = process.argv.slice(2);
const argsByProfile = {
  landing: [ ["tests/landing-localization.test.mjs", "--test"] ],
  theme: [ ["scripts/test-workspace-theme-ui.mjs", "hr"] ],
  hr: [
    ["scripts/test-hr-agent-recruiting-ui.mjs", "hr"],
    ["scripts/test-hr-agent-tailoring-ui.mjs", "hr"],
    ["scripts/test-hr-agent-tracking-ui.mjs", "origin"],
  ],
  resume: [ ["scripts/test-resume-builder-ui.mjs", "standalone"] ],
};
function go() {
  if (!Object.hasOwn(argsByProfile, profile) || !input || !executable || process.argv.length !== 5) {
    throw Error("Usage: npm run qa:browser -- <landing|theme|hr|resume> <http://127.0.0.1:port> <chromium-executable>");
  }
  const origin = new URL(input);
  if (origin.protocol !== "http:" || !["localhost","127.0.0.1","[::1]"].includes(origin.hostname) ||
      origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
    throw Error("A loopback HTTP origin with no credentials/path is required.");
  }
  const chromium = realpathSync(executable);
  accessSync(chromium, constants.X_OK);
  const env = { LANG: "C.UTF-8", TZ: "UTC", BROWSER_EXECUTABLE_PATH: chromium, CHROME_PATH: chromium,
    LANDING_TEST_ORIGIN: origin.origin, LANDING_CHROMIUM_PATH: chromium };
  let failed = 0;
  for (const [file, mode] of argsByProfile[profile]) {
    const args = mode === "--test" ? ["--test", "--test-reporter=tap", file]
      : [file, ...(mode === "hr" ? [origin.origin+"/hr-agent"] : mode === "origin" ? [origin.origin] : [])];
    const result = spawnSync(process.execPath, args, { cwd: root, env, encoding: "utf8", timeout: 180000,
      maxBuffer: 8 * 1024 * 1024 });
    const output = result.stdout ?? "";
    if (output) process.stdout.write(output);
    if (result.stderr) process.stderr.write(result.stderr);
    const count = mode === "--test" ? Number(output.match(/^# tests (\d+)\s*$/m)?.[1]) : null;
    const passed = mode === "--test" ? Number(output.match(/^# pass (\d+)\s*$/m)?.[1]) : null;
    const skip = mode === "--test" ? Number(output.match(/^# skipped (\d+)\s*$/m)?.[1]) : 0;
    const todo = mode === "--test" ? Number(output.match(/^# todo (\d+)\s*$/m)?.[1]) : 0;
    if (result.error || result.status !== 0 || skip !== 0 || todo !== 0 || (mode==="--test"&&!(count>0&&passed===count))) {
      console.error("FAIL "+file+" — "+(result.error?.message??result.signal??"failed, skipped, or missing required tests"));
      failed++;
    } else console.log("PASS "+file);
  }
  console.log("Chromium profile "+profile+" — "+(failed?"FAIL":"PASS")+"; other profiles/full release regression NOT RUN by this command.");
  return failed ? 1 : 0;
}
try { process.exitCode = go(); }
catch (error) { console.error("Chromium gate: "+error.message); process.exitCode=1; }
