// No network, real auth, database, recordings, API credentials or third-party inference.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { build } from "esbuild";
import { consentVersion, encodePcm, localEnglishVoice, maxTurnSeconds, sampleRate } from "../src/features/english-learning/live-speaking.ts";

const owner = "11111111-1111-4111-8111-111111111111";
const secondOwner = "22222222-2222-4222-8222-222222222222";
const project = "previewvoices0000001";
const anotherProject = "productiondb00000001";
const host = "job-searches-git-pilot-speaking-team.vercel.app";
const origin = "https://" + host;
const scope = createHash("sha256").update("english-learning:" + owner).digest("hex");
const fixtureEnv = {
  SPEAKING_CF_ACCOUNT_ID: "c".repeat(32), SPEAKING_CF_API_TOKEN: "not-a-real-credential",
  SPEAKING_FREE_ACCOUNT_CONFIRMED: "true", SPEAKING_ACCESS_MODE: "preview-one",
  SPEAKING_PILOT_OWNER_ID: owner, SPEAKING_PILOT_PROJECT_REF: project, SPEAKING_PILOT_ORIGIN: origin,
  VERCEL: "1", NODE_ENV: "production", VERCEL_ENV: "preview", VERCEL_TARGET_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "pilot/speaking", VERCEL_BRANCH_URL: host,
  VERCEL_PROJECT_PRODUCTION_URL: "job-searches.vercel.app",
  NEXT_PUBLIC_SUPABASE_URL: "https://" + project + ".supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "mock-public-key",
  DATABASE_URL: "postgresql://postgres." + project + ":synthetic@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true",
  SPEAKING_PILOT_BUDGET_URL: "postgresql://jobsearch_voice_budget_writer." + project + ":synthetic@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true",
};
const productionHost = "job-searches.vercel.app";
const productionOrigin = "https://" + productionHost;
const productionHeaders = { host: productionHost, origin: productionOrigin };
const productionEnv = {
  ...fixtureEnv,
  SPEAKING_ACCESS_MODE: "production-signed-in", SPEAKING_PILOT_OWNER_ID: undefined,
  SPEAKING_PILOT_ORIGIN: productionOrigin,
  VERCEL_ENV: "production", VERCEL_TARGET_ENV: "production",
  VERCEL_GIT_PROVIDER: "github", VERCEL_GIT_REPO_ID: "1273185192",
  VERCEL_GIT_COMMIT_REF: "main", VERCEL_BRANCH_URL: "job-searches-git-main-team.vercel.app",
};
const permanentUser = id => ({ authenticated: true, user: { id, is_anonymous: false }, ownerKey: id });
const productionPage = { env: productionEnv, identity: permanentUser(owner), requestHeaders: new Headers(productionHeaders) };
const productionFixture = (overrides = {}) => fixture({ env: productionEnv, identity: permanentUser(owner), ...overrides });

const route = (await build({
  entryPoints: ["src/app/api/english/live-speaking/route.ts"], bundle: true, write: false,
  platform: "node", format: "cjs", target: "node22",
  plugins: [{ name: "fakes", setup(ctx) {
    const files = {
      "server-only": "",
      "@/server/services/live-speaking-budget": "export const reserveVoicePilotAttempt = async (_, actor) => (await fixture.reserve(actor))[0]?.reservation;",
      "@/lib/auth/identity": "export const getCurrentIdentity = () => fixture.identity;",
      "@/lib/security/api-guard": "export const guardApiRoute = () => fixture.rejected;",
    };
    ctx.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(files, path) ? { path, namespace: "test" } : undefined);
    ctx.onLoad({ filter: /.*/, namespace: "test" }, ({ path }) => ({ contents: files[path] }));
  } }],
})).outputFiles[0].text;
const page = (await build({
  entryPoints: ["src/app/english-learning/page.tsx"], bundle: true, write: false, jsx: "automatic",
  platform: "node", format: "cjs", target: "node22",
  plugins: [{ name: "page-fakes", setup(ctx) {
    const files = {
      "server-only": "",
      "next/headers": "export const headers = async () => fixture.requestHeaders;",
      "react/jsx-runtime": "export const jsx = (_component, props, key) => ({ props, key });",
      "@/lib/auth/identity": "export const getCurrentIdentity = () => fixture.identity;",
      "@/components/english-learning/english-hub-client": "export const EnglishHubClient = () => null;",
      "@/features/english-learning/grammar": "export const getGrammarCatalog = () => [];",
    };
    ctx.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(files, path) ? { path, namespace: "test" } : undefined);
    ctx.onLoad({ filter: /.*/, namespace: "test" }, ({ path }) => ({ contents: files[path] }));
  } }],
})).outputFiles[0].text;

async function pageProps(overrides = {}, searchParams = { tab: "speaking" }) {
  const f = {
    env: { ...fixtureEnv },
    identity: { authenticated: true, user: { id: owner }, ownerKey: owner },
    requestHeaders: new Headers({ host }),
    ...overrides,
  };
  const exports = {};
  const pageModule = { exports };
  vm.runInNewContext(page, {
    require: createRequire(import.meta.url), URL, module: pageModule, exports, fixture: f, process: { env: f.env },
  });
  return pageModule.exports.default({ searchParams: Promise.resolve(searchParams) });
}

const speak = (value = "I checked our release.") => Response.json({ success: true, result: { text: value } });
const answer = (value = "How did the release go?", finish_reason = "stop") => Response.json({
  choices: [{ finish_reason, message: { role: "assistant", content: value, reasoning_content: "private" } }],
  usage: { total_tokens: 100 }, provider: "untrusted",
});
const payload = () => ({
  history: [], consent: consentVersion, pcm: Buffer.alloc(sampleRate, 1).toString("base64"),
});
function fixture(overrides = {}) {
  const events = [];
  const provider = [];
  const f = {
    env: { ...fixtureEnv },
    identity: { authenticated: true, user: { id: owner }, ownerKey: owner },
    reserve(actor) { events.push({ actor }); return [{ reservation: "granted" }]; },
    ...overrides,
  };
  const exports = {};
  const routeModule = { exports };
  vm.runInNewContext(route, {
    require: createRequire(import.meta.url), Buffer, Response, Request, AbortSignal, TextDecoder, URL,
    module: routeModule, exports, fixture: f, process: { env: f.env },
    fetch: async (url, options) => {
      events.push({ url, options });
      const next = provider.shift();
      if (typeof next === "function") return next();
      if (next) return next;
      throw Error("Unexpected network request");
    },
  });
  async function post(body = payload(), headers = {}, signal, requestOrigin = origin) {
    const response = await routeModule.exports.POST(new Request(requestOrigin + "/api/english/live-speaking", {
      method: "POST", signal,
      headers: { host, origin, "Content-Type": "application/json", "X-Practice-Scope": scope, ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }));
    assert.match(response.headers.get("cache-control"), /no-store/);
    return { status: response.status, data: await response.json() };
  }
  return { events, provider, post, fixture: f };
}

test("only local English voices qualify, even if a remote voice is the default", () => {
  const remote = { lang: "en-US", default: true, localService: false };
  const foreign = { lang: "uk-UA", default: true, localService: true };
  const local = { lang: "en-GB", localService: true };
  assert.equal(localEnglishVoice([remote, foreign]), null);
  assert.equal(localEnglishVoice([{ lang: "en" }, { lang: "english", localService: true }]), null);
  assert.equal(localEnglishVoice([remote, foreign, local]), local);
  assert.equal(localEnglishVoice([local, { lang: "en", localService: true, default: true }]).lang, "en");
});

test("PCM: bounded duration, signed little-endian, stereo mixed and wrong rate rejected", () => {
  const frames = maxTurnSeconds * sampleRate + 1;
  const left = Float32Array.of(-1, 1, 0.5);
  const right = Float32Array.of(-1, 1, -0.5);
  const audio = { sampleRate, length: 3, numberOfChannels: 2, getChannelData: i => i ? right : left };
  assert.deepEqual([...Buffer.from(encodePcm(audio), "base64")], [0,128,255,127,0,0]);
  assert.throws(() => encodePcm({ ...audio, sampleRate: 44100 }));
  const longer = { ...audio, length: frames, getChannelData: () => new Float32Array(frames) };
  assert.equal(Buffer.from(encodePcm(longer), "base64").length, 2 * (frames - 1));
});

test("no verified free-only configuration, no route or cloud call", async () => {
  for (const name of Object.keys(fixtureEnv)) {
    const f = fixture({ env: { ...fixtureEnv, [name]: "" } });
    assert.equal((await f.post()).status, 503);
    assert.equal(f.events.length, 0);
  }
  const f = fixture({ env: { ...fixtureEnv, SPEAKING_FREE_ACCOUNT_CONFIRMED: "paid" } });
  assert.equal((await f.post()).status, 503);
  assert.equal(f.events.length, 0);
});

test("production, other branches, foreign origins and unknown deployment metadata cannot arm preview-one", async () => {
  const wrongEnv = [
    { VERCEL_ENV: "production" }, { VERCEL_TARGET_ENV: "production" }, { VERCEL_TARGET_ENV: "test" },
    { VERCEL_ENV: "development" }, { NODE_ENV: "development" }, { VERCEL: "0" },
    { VERCEL_GIT_COMMIT_REF: "main" }, { VERCEL_GIT_COMMIT_REF: "pilot/speaking-old" },
    { SPEAKING_ACCESS_MODE: "all" }, { SPEAKING_PILOT_OWNER_ID: "*" }, { SPEAKING_PILOT_OWNER_ID: owner + "," + secondOwner },
    { SPEAKING_PILOT_ORIGIN: origin + "/" }, { SPEAKING_PILOT_ORIGIN: "http://" + host },
    { SPEAKING_PILOT_ORIGIN: origin + ":443" }, { SPEAKING_PILOT_ORIGIN: origin + "/path" },
    { SPEAKING_PILOT_ORIGIN: "https://example.test", VERCEL_BRANCH_URL: "example.test" },
    { SPEAKING_PILOT_ORIGIN: "https://job-searches.vercel.app", VERCEL_BRANCH_URL: "job-searches.vercel.app",
      VERCEL_PROJECT_PRODUCTION_URL: "another.vercel.app" },
    { VERCEL_PROJECT_PRODUCTION_URL: host },
    { VERCEL_BRANCH_URL: "wrong.vercel.app" },
  ];
  for (const env of wrongEnv) {
    const f = fixture({ env: { ...fixtureEnv, ...env } });
    assert.deepEqual(await f.post(), { status: 503, data: { code: "disabled" } }, Object.keys(env).join(","));
    assert.deepEqual(f.events, []);
  }
  const f = fixture();
  assert.equal((await f.post(payload(), { host: "another.test" })).status, 403);
  assert.equal((await f.post(payload(), { host: "another.test", "x-forwarded-host": host })).status, 403);
  assert.equal((await f.post(payload(), { origin: "https://some-alias.vercel.app" }, undefined, "https://some-alias.vercel.app")).status, 403);
  assert.deepEqual(f.events, []);
});

test("production-signed-in requires explicit server opt-in, GitHub main, canonical app, verified Free and scoped storage", async () => {
  const wrong = [
    ...Object.keys(productionEnv).filter(key => !["VERCEL_BRANCH_URL", "SPEAKING_PILOT_OWNER_ID"].includes(key)).map(key => ({ [key]: undefined })),
    { SPEAKING_ACCESS_MODE: "preview-one" }, { SPEAKING_ACCESS_MODE: "all" },
    { SPEAKING_FREE_ACCOUNT_CONFIRMED: "false" },
    { VERCEL_ENV: "preview" }, { VERCEL_TARGET_ENV: "preview" }, { VERCEL: "0" },
    { VERCEL_GIT_PROVIDER: "gitlab" }, { VERCEL_GIT_REPO_ID: "1273185193" },
    { VERCEL_GIT_COMMIT_REF: "dev" }, { VERCEL_GIT_COMMIT_REF: "pilot/speaking" },
    { VERCEL_PROJECT_PRODUCTION_URL: host }, { SPEAKING_PILOT_ORIGIN: origin },
    { SPEAKING_PILOT_ORIGIN: productionOrigin + "/" }, { SPEAKING_PILOT_ORIGIN: productionOrigin + ":443" },
    { SPEAKING_PILOT_OWNER_ID: "*" }, { SPEAKING_PILOT_OWNER_ID: owner },
    { SPEAKING_PILOT_BUDGET_URL: productionEnv.DATABASE_URL },
    { SPEAKING_PILOT_BUDGET_URL: productionEnv.SPEAKING_PILOT_BUDGET_URL.replace(project, anotherProject) },
    { NEXT_PUBLIC_SUPABASE_URL: "https://" + anotherProject + ".supabase.co" },
    { DATABASE_URL: productionEnv.DATABASE_URL.replace(project, anotherProject) },
    { SPEAKING_PILOT_DB_CA_PEM: "not-a-certificate" },
  ];
  for (const changes of wrong) {
    const env = { ...productionEnv, ...changes };
    const f = productionFixture({ env });
    assert.equal((await pageProps({ ...productionPage, env })).props.liveSpeaking, false, Object.keys(changes).join(","));
    assert.deepEqual(await f.post(payload(), productionHeaders, undefined, productionOrigin),
      { status: 503, data: { code: "disabled" } });
    assert.deepEqual(f.events, []);
  }
});

test("production-signed-in does not serve a branch alias or accept a different POST origin", async () => {
  const f = productionFixture();
  for (const alias of [host, productionEnv.VERCEL_BRANCH_URL, "unrelated.vercel.app"]) {
    const aliasOrigin = "https://" + alias;
    const requestHeaders = new Headers({ host: alias });
    assert.equal((await pageProps({ ...productionPage, requestHeaders })).props.liveSpeaking, false);
    for (const [headers, url] of [[{ host: alias }, productionOrigin], [{ origin: aliasOrigin }, productionOrigin],
      [{}, aliasOrigin], [{ "sec-fetch-site": "cross-site" }, productionOrigin]]) {
      assert.equal((await f.post(payload(), { ...productionHeaders, ...headers }, undefined, url)).status, 403);
    }
  }
  assert.deepEqual(f.events, []);
});

test("guests, anonymous Auth sessions, missing account type and stale scopes never reserve or send in production", async () => {
  for (const identity of [
    { authenticated: false, ownerKey: "anonymous:guest", user: null },
    { authenticated: true, ownerKey: owner, user: { id: owner, is_anonymous: true } },
    { authenticated: true, ownerKey: owner, user: { id: owner } },
    { ...permanentUser(owner), ownerKey: secondOwner }, { ...permanentUser(secondOwner), ownerKey: owner },
    permanentUser("default"), permanentUser("anonymous:guest"),
  ]) {
    const f = productionFixture({ identity });
    const currentScope = createHash("sha256").update("english-learning:" + identity.ownerKey).digest("hex");
    for (const tab of ["speaking", "dashboard"]) {
      assert.equal((await pageProps({ ...productionPage, identity }, { tab })).props.liveSpeaking, false);
    }
    const result = await f.post(payload(), { ...productionHeaders, "X-Practice-Scope": currentScope }, undefined, productionOrigin);
    assert.equal(result.status, identity.authenticated ? 403 : 401);
    assert.deepEqual(f.events, []);
  }
  const stale = productionFixture();
  assert.equal((await stale.post(payload(), { ...productionHeaders, "X-Practice-Scope": "old" }, undefined, productionOrigin)).status, 403);
  assert.deepEqual(stale.events, []);
});

test("production allows both permanent accounts on their own scopes, with different counters and no shared context", async () => {
  const claims = new Set();
  for (const [id, otherId] of [[owner, secondOwner], [secondOwner, owner]]) {
    const identity = permanentUser(id);
    const current = { ...productionPage, identity };
    const currentScope = createHash("sha256").update("english-learning:" + id).digest("hex");
    const otherScope = createHash("sha256").update("english-learning:" + otherId).digest("hex");
    for (const tab of ["speaking", "dashboard"]) {
      const shown = await pageProps(current, { tab });
      assert.equal(shown.props.liveSpeaking, true);
      assert.equal(shown.props.practiceScope, currentScope);
      assert.doesNotMatch(JSON.stringify(shown), /synthetic@|not-a-real-credential|previewvoices0000001/);
    }
    assert.equal((await pageProps(current, { tab: "speaking", practice: "review" })).props.liveSpeaking, false);
    const f = productionFixture({ identity });
    const headers = { ...productionHeaders, "X-Practice-Scope": currentScope };
    assert.equal((await f.post(payload(), { ...headers, "X-Practice-Scope": otherScope }, undefined, productionOrigin)).status, 403);
    for (const consent of ["", "cloudflare-voice-v1"]) {
      assert.equal((await f.post({ ...payload(), consent }, headers, undefined, productionOrigin)).status, 400);
    }
    assert.deepEqual(f.events, []);
    f.provider.push(speak(), answer());
    const result = await f.post(payload(), headers, undefined, productionOrigin);
    assert.deepEqual(result, { status: 200, data: { transcript: "I checked our release.", reply: "How did the release go?" } });
    assert.equal(f.events.length, 3);
    assert.match(f.events[0].actor, /^[a-f0-9]{64}$/);
    claims.add(f.events[0].actor);
    for (const event of f.events.slice(1)) {
      assert.equal(new URL(event.url).origin, "https://api.cloudflare.com");
      for (const secret of [id, otherId, currentScope, otherScope, productionEnv.SPEAKING_CF_API_TOKEN, productionEnv.SPEAKING_PILOT_BUDGET_URL]) {
        assert.ok(!event.options.body.includes(secret));
      }
    }
    assert.deepEqual(JSON.parse(JSON.parse(f.events[2].options.body).messages[1].content).recent, []);
  }
  assert.equal(claims.size, 2);
});

test("signed identity keeps Supabase permanent/anonymous status server-side and fails closed for missing status", async () => {
  const source = (await build({
    entryPoints: ["src/lib/auth/proxy-identity-header.ts"], bundle: true, write: false,
    platform: "node", format: "cjs", target: "node22",
  })).outputFiles[0].text;
  const exports = {};
  const service = { exports };
  vm.runInNewContext(source, {
    module: service, exports, require: createRequire(import.meta.url), Buffer,
    process: { env: { CRON_SECRET: "synthetic-offline-signing-only" } },
  });
  const { createProxyUserHeader, verifyProxyUserHeader } = service.exports;
  for (const is_anonymous of [true, false, undefined]) {
    const verified = verifyProxyUserHeader(createProxyUserHeader({ id: owner, is_anonymous }));
    assert.equal(verified.is_anonymous, is_anonymous);
    const identity = { authenticated: true, user: verified, ownerKey: owner };
    assert.equal((await pageProps({ ...productionPage, identity })).props.liveSpeaking, is_anonymous === false);
  }
});

test("production-signed-in stops on reservation failure, exhausted quota or unavailable provider; no paid fallback", async () => {
  for (const [reservation, status] of [["quota", 429], ["busy", 429], ["disabled", 503], [null, 503]]) {
    const f = productionFixture({ reserve: () => [{ reservation }] });
    assert.equal((await f.post(payload(), productionHeaders, undefined, productionOrigin)).status, status);
    assert.deepEqual(f.events, []);
  }
  const f = productionFixture();
  f.provider.push(new Response(null, { status: 429 }));
  assert.equal((await f.post(payload(), productionHeaders, undefined, productionOrigin)).status, 429);
  assert.equal(f.events.length, 2);
});

test("require the same isolated Supabase project for Auth and active database DSN", async () => {
  for (const env of [
    { SPEAKING_PILOT_PROJECT_REF: anotherProject },
    { NEXT_PUBLIC_SUPABASE_URL: "https://" + anotherProject + ".supabase.co" },
    { NEXT_PUBLIC_SUPABASE_URL: fixtureEnv.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1" },
    { DATABASE_URL: fixtureEnv.DATABASE_URL.replace(project, anotherProject) },
    { DATABASE_URL: "postgresql://postgres:synthetic@db." + anotherProject + ".supabase.co:5432/postgres" },
    { DATABASE_URL: fixtureEnv.DATABASE_URL.replace("pooler.supabase.com", "pooler.supabase.com.example.test") },
    { DATABASE_URL: fixtureEnv.DATABASE_URL.replace("6543", "8888") },
    { DATABASE_URL: fixtureEnv.DATABASE_URL + "&sslmode=disable" },
    { DATABASE_URL: fixtureEnv.DATABASE_URL + "&pgbouncer=true" },
    { DATABASE_URL: "wrong", POSTGRES_URL: fixtureEnv.DATABASE_URL },
    { SPEAKING_PILOT_BUDGET_URL: fixtureEnv.DATABASE_URL },
    { SPEAKING_PILOT_BUDGET_URL: fixtureEnv.SPEAKING_PILOT_BUDGET_URL.replace(project, anotherProject) },
    { SPEAKING_PILOT_DB_CA_PEM: "not a certificate" },
    { SPEAKING_PILOT_DB_CA_PEM: "-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----" },
  ]) {
    const f = fixture({ env: { ...fixtureEnv, ...env } });
    assert.equal((await f.post()).status, 503);
    assert.deepEqual(f.events, []);
  }
  for (const env of [{}, {
    DATABASE_URL: undefined,
    POSTGRES_URL: "postgresql://postgres:synthetic@db." + project + ".supabase.co:5432/postgres?sslmode=require",
  }]) {
    const f = fixture({ env: { ...fixtureEnv, ...env }, reserve: () => [{ reservation: "quota" }] });
    assert.deepEqual(await f.post(), { status: 429, data: { code: "quota" } });
    assert.deepEqual(f.events, []);
  }
});

test("the budget port always uses the restricted connection with verified TLS and no app DB fallback", async () => {
  const calls = [];
  const source = (await build({
    entryPoints: ["src/server/services/live-speaking-budget.ts"], bundle: true, write: false,
    platform: "node", format: "cjs", target: "node22",
    plugins: [{ name: "budget-fixture", setup(ctx) {
      ctx.onResolve({ filter: /^(server-only|postgres)$/ }, ({ path }) => ({ path, namespace: "test" }));
      ctx.onLoad({ filter: /.*/, namespace: "test" }, ({ path }) => ({ contents: path === "server-only"
        ? "" : "export default fakePostgres;" }));
    } }],
  })).outputFiles[0].text;
  const exports = {};
  const service = { exports };
  vm.runInNewContext(source, {
    module: service, exports, URL,
    fakePostgres(url, options) {
      calls.push({ url, options });
      return { begin: run => run((parts, ...params) => {
        calls.push({ statement: [...parts].join("$"), params });
        return [{ reservation: "granted" }];
      }) };
    },
  });
  const reserve = service.exports.reserveVoicePilotAttempt;
  const target = { budgetUrl: fixtureEnv.SPEAKING_PILOT_BUDGET_URL + "&sslmode=require", ca: "synthetic-tested-CA" };
  assert.equal(await reserve(target, "hex-actor"), "granted");
  const sent = new URL(calls[0].url);
  const configured = new URL(target.budgetUrl);
  assert.equal(sent.searchParams.has("pgbouncer"), false);
  configured.searchParams.delete("pgbouncer");
  assert.equal(sent.href, configured.href);
  assert.equal(calls[0].options.ssl.rejectUnauthorized, true);
  assert.equal(calls[0].options.ssl.ca, target.ca);
  assert.equal(calls[0].options.prepare, false);
  assert.match(calls[1].statement, /'statement_timeout', '1500ms'/);
  assert.match(calls[2].statement, /jobsearch_voice_private\.reserve/);
  assert.deepEqual(calls[2].params, ["hex-actor"]);
  assert.equal(await reserve({ ...target, budgetUrl: fixtureEnv.DATABASE_URL }, "other"), "disabled");
  assert.equal(calls.length, 3);
});

test("a second authenticated account or inconsistent owner is denied before reservation even when scope matches", async () => {
  // Identity is the verified server-side session, never a browser-provided UUID.
  const secondScope = createHash("sha256").update("english-learning:" + secondOwner).digest("hex");
  for (const identity of [
    { authenticated: true, ownerKey: secondOwner, user: { id: secondOwner } },
    { authenticated: true, ownerKey: owner, user: { id: secondOwner } },
    { authenticated: true, ownerKey: secondOwner, user: { id: owner } },
  ]) {
    const f = fixture({ identity });
    assert.equal((await f.post(payload(), { "x-practice-scope": secondScope, "x-jobsearch-verified-user": owner })).status, 403);
    assert.equal((await f.post(payload(), { "x-practice-scope": scope })).status, 403);
    assert.deepEqual(f.events, []);
  }
});

test("authenticated same-origin, scoped consent; origin, session and abuse failures precede reservation", async () => {
  const f = fixture();
  for (const headers of [{ origin: "null" }, { origin: "https://another.test" }, { "sec-fetch-site": "cross-site" }, { "x-practice-scope": "another-owner" }]) {
    assert.equal((await f.post(payload(), headers)).status, 403);
  }
  for (const headers of [{ "Content-Type": "text/plain" }, { "Content-Encoding": "gzip" }]) {
    assert.equal((await f.post(payload(), headers)).status, 415);
  }
  assert.equal(f.events.length, 0);
  assert.equal((await fixture({ identity: { authenticated: false } }).post()).status, 401);
  assert.equal((await fixture({ rejected: { status: 429 } }).post()).status, 429);
});

test("the server page shares the API gate, preserves account scope, and offers existing review or guest UX", async () => {
  for (const params of [{ tab: "speaking" }, { tab: "dashboard" }]) {
    const shown = await pageProps({}, params);
    assert.equal(shown.props.liveSpeaking, true);
    assert.equal(shown.props.practiceScope, scope);
    assert.equal(shown.key, scope);
    assert.doesNotMatch(JSON.stringify(shown), /synthetic@|not-a-real-credential|previewvoices0000001/);
  }
  for (const params of [{ tab: "speaking", practice: "review" }, { tab: "words", practice: "1" }, { tab: "grammar" }]) {
    assert.equal((await pageProps({}, params)).props.liveSpeaking, false);
  }
  assert.equal((await pageProps({ env: { ...fixtureEnv, VERCEL_ENV: "production" } })).props.liveSpeaking, false);
  assert.equal((await pageProps({ requestHeaders: new Headers({ host: "unrelated.test", "x-forwarded-host": host }) })).props.liveSpeaking, false);
  const second = await pageProps({ identity: { authenticated: true, ownerKey: secondOwner, user: { id: secondOwner } } });
  assert.equal(second.props.liveSpeaking, false);
  assert.notEqual(second.props.practiceScope, scope);
  const guest = await pageProps({ identity: { authenticated: false, ownerKey: "anonymous:guest", user: null } });
  assert.equal(guest.props.liveSpeaking, false);
  assert.equal(guest.props.userId, undefined);
  assert.equal(guest.props.guestId, guest.props.practiceScope);
});

test("bounded body, PCM validity, consent version, allowed turn fields and history length before charging", async () => {
  const f = fixture();
  const history = Array(3).fill({ transcript: "hi", reply: "hello" });
  for (const obj of [{ consent: "" }, { pcm: "invalid" }, { pcm: "aaa=" + "a" }, { pcm: "AAAA" }, { history },
    { pcm: Buffer.alloc(640002, 1).toString("base64") },
    { history: [{ ...history[0], role: "system" }] }, { model: "paid" },
    { history: [{ transcript: "a".repeat(361), reply: "hello" }] }]) {
    assert.equal((await f.post({ ...payload(), ...obj })).status, 400);
  }
  assert.equal((await f.post("{")).status, 400);
  assert.equal((await f.post("A".repeat(875000), { "Content-Length": "1" })).status, 413);
  assert.equal((await f.post({ ...payload(), pcm: Buffer.alloc(16000).toString("base64") })).status, 422);
  assert.equal(f.events.length, 0);
});

test("quota, busy, missing/malformed database gate and pre-cancellation fail closed", async () => {
  for (const [reservation, status] of [["quota", 429], ["busy", 429], ["disabled", 503], [true, 503], [null, 503]]) {
    const f = fixture({ reserve: () => [{ reservation }] });
    assert.equal((await f.post()).status, status);
    assert.equal(f.events.length, 0);
  }
  const f = fixture({ reserve: () => { throw Error("sensitive DSN"); } });
  assert.deepEqual(await f.post(), { status: 503, data: { code: "unavailable" } });
  assert.equal(f.events.length, 0);
  const cancelled = fixture();
  assert.equal((await cancelled.post(payload(), {}, AbortSignal.abort())).status, 503);
  assert.equal(cancelled.events.length, 0);
});

test("one reservation, bounded WAV, ephemeral two-turn context and no profile/credentials in model inputs or reply", async () => {
  const f = fixture();
  f.provider.push(speak(), answer());
  const history = [{ transcript: "A bug.", reply: "What happened?" }, { transcript: "A crash.", reply: "What did you do?" }];
  const request = { ...payload(), history, pcm: Buffer.alloc(640000, 1).toString("base64") };
  assert.deepEqual(await f.post(request), { status: 200, data: { transcript: "I checked our release.", reply: "How did the release go?" } });
  assert.equal(f.events.length, 3);
  const [claim, asr, chat] = f.events;
  assert.match(claim.actor, /^[a-f0-9]{64}$/);
  assert.equal(asr.url, "https://api.cloudflare.com/client/v4/accounts/" + fixtureEnv.SPEAKING_CF_ACCOUNT_ID + "/ai/run/@cf/openai/whisper-large-v3-turbo");
  assert.ok(chat.url.endsWith("/ai/v1/chat/completions"));
  for (const event of [asr, chat]) {
    assert.equal(event.options.redirect, "error");
    assert.equal(event.options.cache, "no-store");
    assert.equal(event.options.credentials, "omit");
    assert.equal(event.options.headers.Authorization, "Bearer " + fixtureEnv.SPEAKING_CF_API_TOKEN);
    for (const key of [owner, scope, claim.actor, fixtureEnv.SPEAKING_CF_API_TOKEN]) assert.ok(!event.options.body.includes(key));
  }
  const speech = JSON.parse(asr.options.body);
  assert.equal(speech.vad_filter, true);
  assert.equal(speech.history, undefined);
  const wav = Buffer.from(speech.audio, "base64");
  assert.equal(wav.length, 640044);
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  assert.equal(wav.readUInt32LE(24), 16000);
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt32LE(40), wav.length - 44);
  const model = JSON.parse(chat.options.body);
  assert.equal(model.model, "@cf/openai/gpt-oss-20b");
  assert.equal(model.max_tokens, 384);
  assert.deepEqual(model.messages.map(m => m.role), ["system", "user"]);
  assert.deepEqual(JSON.parse(model.messages[1].content).recent, history);
  assert.equal(model.audio, undefined);
  assert.equal(model.tools, undefined);
});

test("provider failures, empty speech, truncated output, markup and hidden data are not echoed or retried", async () => {
  const scenarios = [
    [[new Response("private", { status: 429 })], 429],
    [[new Response("private", { status: 500 })], 503],
    [[new Response("X".repeat(65537))], 503],
    [[speak("  ")], 422], [[speak("a".repeat(361))], 422],
    [[speak(), answer("internal", "length")], 503],
    [[speak(), answer("<think>private</think> reply")], 503],
    [[speak(), answer("https://example.org")], 503],
    [[speak(), answer("a".repeat(225))], 503],
    [[speak(), new Response("private", { status: 429 })], 429],
  ];
  for (const [sequence, status] of scenarios) {
    const f = fixture();
    f.provider.push(...sequence);
    const response = await f.post();
    assert.equal(response.status, status);
    assert.deepEqual(Object.keys(response.data), ["code"]);
    assert.ok(!JSON.stringify(response.data).includes("private"));
    assert.equal(f.events.length, 1 + sequence.length);
  }
});

test("cancel during transcription prevents the second inference", async () => {
  const controller = new AbortController();
  const f = fixture();
  f.provider.push(() => { controller.abort(); return speak(); });
  assert.equal((await f.post(payload(), {}, controller.signal)).status, 503);
  assert.equal(f.events.length, 2);
});
