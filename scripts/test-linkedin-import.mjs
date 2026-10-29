import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function compile(path) {
  return ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
}
const shared = { exports: {} };
vm.runInNewContext(compile("../src/features/hr-agent/linkedin.ts"), { module: shared, exports: shared.exports, URL });
const { normalizeLinkedInUrl } = shared.exports;
for (const url of ["http://linkedin.com/in/test", "https://linkedin.com.evil.test/in/test", "https://www.linkedin.com:8080/in/test", "https://secret@linkedin.com/in/test", "https://www.linkedin.com/in/test%2F..", "https://127.0.0.1/in/test", "https://www.linkedin.com/jobs/test"]) assert.equal(normalizeLinkedInUrl(url), null, url);
assert.equal(normalizeLinkedInUrl("linkedin.com/in/test?trk=public#about"), "https://www.linkedin.com/in/test/");
const profileUrl = "https://www.linkedin.com/in/test/";
function html(url = profileUrl) {
  return `<html><head><title>Jane - QA | LinkedIn</title><meta property="og:url" content="${url}"><script type="application/ld+json">${JSON.stringify({ "@type": "Person", url, name: "Jane Example", jobTitle: "QA Engineer", description: "SQL and API testing." })}</script></head><body><form action="/uas/login-submit"></form><section class="core-rail"><section class="summary">Actual About</section><section class="experience">Tested APIs in Example Team</section><section class="skills">SQL, Postman</section></section></body></html>`;
}
let calls = 0;
let responseFactory = async () => new Response(html(), { headers: { "content-type": "text/html" } });
const adapter = { exports: {} };
vm.runInNewContext(compile("../src/server/connectors/linkedin/public-profile.ts"), {
  module: adapter, exports: adapter.exports, Buffer, URL, AbortController,
  setTimeout: (callback, delay) => setTimeout(callback, delay === 10000 ? 100 : delay), clearTimeout,
  require: id => { assert.equal(id, "@/features/hr-agent/linkedin"); return shared.exports; },
  fetch: async (url, options) => { calls++; assert.equal(options.redirect, "manual"); assert(!options.headers.Cookie && !options.headers.Authorization); return responseFactory(url, options); },
});
const { importLinkedInPublicProfile, parseLinkedInPublicProfile } = adapter.exports;
const parsed = parseLinkedInPublicProfile(html(), profileUrl);
assert.equal(parsed.status, "imported", "Nested sections and embedded login widgets must not hide public data");
assert(parsed.text.includes("Actual About"));
assert(parsed.text.includes("Tested APIs"));
assert.equal(parseLinkedInPublicProfile(html("https://www.linkedin.com/in/someone-else/"), profileUrl), null);
const preview = parseLinkedInPublicProfile(`<meta property="og:url" content="${profileUrl}"><meta property="og:title" content="Jane - QA | LinkedIn"><meta property="og:description" content="Experience: API testing.">`, profileUrl);
assert.equal(preview.status, "partial");
assert(preview.text.includes("Public profile description"));
const imported = await importLinkedInPublicProfile(profileUrl);
assert.equal(imported.status, "imported");
assert(imported.fetchedAt);
assert.equal((await importLinkedInPublicProfile(profileUrl)).cached, true);
assert.equal(calls, 1);

responseFactory = async () => ({ status: 999, body: null });
const blocked = await importLinkedInPublicProfile("linkedin.com/in/blocked");
assert.equal(blocked.status, "blocked");
assert.equal(blocked.text, "");
assert.equal(blocked.fetchedAt, null);
responseFactory = async () => new Response("", { status: 302, headers: { location: "http://127.0.0.1/secrets" } });
const beforeRedirect = calls;
assert.equal((await importLinkedInPublicProfile("linkedin.com/in/redirect")).status, "blocked");
assert.equal(calls, beforeRedirect + 1, "Must never follow a redirect outside the validated profile");
responseFactory = async () => new Response("<title>Sign In | LinkedIn</title><form action='/login'></form>", { headers: { "content-type": "text/html" } });
assert.equal((await importLinkedInPublicProfile("linkedin.com/in/authwall")).reason, "login_required");
responseFactory = async () => new Response("", { status: 429 });
assert.equal((await importLinkedInPublicProfile("linkedin.com/in/rate-limit")).reason, "rate_limited");
responseFactory = async () => new Response(new Uint8Array(1_500_001), { headers: { "content-type": "text/html" } });
assert.equal((await importLinkedInPublicProfile("linkedin.com/in/oversized")).status, "unavailable");
responseFactory = async (_url, options) => new Promise((_resolve, reject) => options.signal.addEventListener("abort", () => reject(new Error("aborted"))));
assert.equal((await importLinkedInPublicProfile("linkedin.com/in/timeout")).reason, "timeout");
let release;
responseFactory = async url => { await new Promise(resolve => { release = resolve; }); return new Response(html(url), { headers: { "content-type": "text/html" } }); };
const beforeConcurrent = calls;
const concurrent = [1, 2, 3].map(() => importLinkedInPublicProfile("linkedin.com/in/shared"));
await Promise.resolve(); release();
await Promise.all(concurrent);
assert.equal(calls, beforeConcurrent + 1, "Concurrent imports must share one fetch");
console.log("LinkedIn import checks passed: URL/redirect safety, identity, nested public data, partial/authwall/blocked/rate-limit/timeout/size cases, caching and deduplication.");
