import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const file = new URL("../src/server/connectors/external-source-stage3/jobicy-transport.ts", import.meta.url);
const js = ts.transpileModule(readFileSync(file, "utf-8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { createJobicyTransport, JOBICY_PAGE_BYTES, JOBICY_PAGE_TIMEOUT_MS } =
  await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));

const scope = { provider: "jobicy", country: "UA", filter: "qa", version: 1 };
const tag = "qa,qc,aqa,sdet,testing,tester,test cases,test automation,quality assurance,selenium,appium,postman,тестувальник,тестувальниця,тестування";
const envelope = JSON.stringify({ success: true, statusCode: 200, jobs: [], jobCount: 0, hasMore: false, nextCursor: null });
const input = (cursor = null, signal = new AbortController().signal) => ({
  scope: { ...scope },
  query: { count: 16, order: "newest", geo: "ukraine,anywhere", tag, cursor },
  signal,
});
const json = (body = envelope, headers = {}) =>
  new Response(body, { headers: { "content-type": "application/json; charset=UTF-8", ...headers } });
const code = (name) => ({ name: "JobicyTransportError", code: name });

test("one anonymous fixed HTTPS GET with first-page row cap and raw bytes", async () => {
  let calls = 0;
  const request = createJobicyTransport(async (url, init) => {
    calls++;
    assert.equal(url.origin, "https://jobicy.com");
    assert.equal(url.pathname, "/api/jobs");
    assert.equal(url.username + url.password + url.hash, "");
    assert.deepEqual(Object.fromEntries(url.searchParams), { count: "16", order: "newest", geo: "ukraine,anywhere", tag });
    assert.ok(tag.length <= 140);
    assert.equal(init.method, "GET");
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    assert.equal(init.referrerPolicy, "no-referrer");
    assert.equal(init.cache, "no-store");
    assert.deepEqual([...new Headers(init.headers).entries()], [["accept", "application/json"]]);
    assert.ok(init.signal instanceof AbortSignal);
    return json();
  });
  const result = await request(input());
  assert.equal(calls, 1);
  assert.deepEqual(result, { scope, cursor: null, httpStatus: 200, retryAfter: null, body: new TextEncoder().encode(envelope) });
});

test("opaque supplied cursor changes only cursor and is preserved exactly", async () => {
  const cursor = "k+_/=%@тест";
  const request = createJobicyTransport(async (url) => {
    assert.equal(url.origin + url.pathname, "https://jobicy.com/api/jobs");
    assert.deepEqual(Object.fromEntries(url.searchParams), { count: "16", order: "newest", geo: "ukraine,anywhere", tag, cursor });
    return json();
  });
  assert.equal((await request(input(cursor))).cursor, cursor);
});

test("invalid scope, alternate filters, or extra destination/request fields do not request", async () => {
  let calls = 0;
  const request = createJobicyTransport(async () => { calls++; return json(); });
  for (const change of [
    { scope: { ...scope, provider: "himalayas" } },
    { scope: { ...scope, country: "US" } },
    { scope: { ...scope, filter: "all" } },
    { scope: { ...scope, version: 2 } },
    { scope: { ...scope, accountId: "fixture" } },
    { query: { ...input().query, count: 100 } },
    { query: { ...input().query, order: "match" } },
    { query: { ...input().query, geo: "europe" } },
    { query: { ...input().query, tag: "developer" } },
    { query: { ...input().query, industry: "engineering" } },
    { url: "https://fixture.invalid/other" },
    { headers: { authorization: "fixture" } },
  ]) await assert.rejects(request({ ...input(), ...change }), code("scope"));
  assert.equal(calls, 0);
});

test("cursor is validated without transforming provider data", async () => {
  let calls = 0;
  const request = createJobicyTransport(async (url) => {
    calls++;
    assert.equal(url.searchParams.get("cursor")?.length, 2048);
    return json();
  });
  for (const cursor of ["", "x".repeat(2049), "line\nbreak", "\ud800", 17]) {
    await assert.rejects(request(input(cursor)), code("cursor"));
  }
  assert.equal(calls, 0);
  assert.equal((await request(input("x".repeat(2048)))).cursor.length, 2048);
  assert.equal(calls, 1);
});

test("429 returns valid Retry-After delta and HTTP date as metadata without retries", async () => {
  const date = "Wed, 21 Oct 2026 07:28:00 GMT";
  for (const retryAfter of ["120", "0", date]) {
    let calls = 0;
    const request = createJobicyTransport(async () => {
      calls++;
      return new Response("<html>fixture throttle</html>", {
        status: 429,
        headers: { "content-type": "text/html", "retry-after": retryAfter },
      });
    });
    const result = await request(input("opaque"));
    assert.deepEqual(result, { scope, cursor: "opaque", httpStatus: 429, retryAfter, body: null });
    assert.equal(calls, 1);
  }
});

test("huge numeric Retry-After remains bounded without shortening a Stage 3 hold", async () => {
  const huge = "9007199254740993";
  for (const [inputDelay, expected] of [
    [huge, huge],
    ["8".repeat(128), "8".repeat(128)],
    ["9".repeat(129), "9".repeat(128)],
    ["0".repeat(130) + "120", "120"],
    ["0".repeat(130), "0"],
  ]) {
    let calls = 0;
    const request = createJobicyTransport(async () => {
      calls++;
      return new Response(null, { status: 429, headers: { "retry-after": inputDelay } });
    });
    const result = await request(input());
    assert.equal(result.retryAfter, expected);
    assert.equal(result.body, null);
    assert.equal(calls, 1);
  }
});

test("malformed or absent headers do not invent a Retry-After", async () => {
  for (const raw of [null, "-2", "1.5", "soon", "Mon, 21 Oct 2026 07:28:00 GMT"]) {
    const request = createJobicyTransport(async () =>
      new Response(null, { status: 429, headers: raw === null ? {} : { "retry-after": raw } }));
    assert.equal((await request(input())).retryAfter, null);
  }
});

test("other upstream failures retain status but discard unread success data", async () => {
  for (const status of [400, 401, 403, 500, 503]) {
    let cancelled = false;
    const response = new Response(new ReadableStream({ cancel() { cancelled = true; } }), { status });
    assert.deepEqual(await createJobicyTransport(async () => response)(input()), {
      scope, cursor: null, httpStatus: status, retryAfter: null, body: null,
    });
    assert.equal(cancelled, true);
  }
});

test("3xx and already-followed responses are rejected without a second fetch", async () => {
  let calls = 0;
  const request = createJobicyTransport(async () => {
    calls++;
    return new Response(null, { status: 302, headers: { location: "https://fixture.invalid" } });
  });
  await assert.rejects(request(input()), code("redirect"));
  assert.equal(calls, 1);
  const followed = json();
  Object.defineProperty(followed, "redirected", { value: true });
  await assert.rejects(createJobicyTransport(async () => followed)(input()), code("redirect"));
});

test("a 200 HTML, missing content type, or non-UTF-8 JSON media type is rejected", async () => {
  for (const headers of [{}, { "content-type": "text/html" }, { "content-type": "application/json; charset=latin1" }]) {
    let cancelled = false;
    const response = new Response(new ReadableStream({ cancel() { cancelled = true; } }), { headers });
    await assert.rejects(createJobicyTransport(async () => response)(input()), code("content-type"));
    assert.equal(cancelled, true);
  }
});

test("missing or invalid UTF-8 success data is not a valid empty page", async () => {
  for (const response of [json(null), json(""), json(new Uint8Array([0xc3, 0x28]))]) {
    await assert.rejects(createJobicyTransport(async () => response)(input()), code("body"));
  }
});

test("byte-exact cap is accepted, an oversized Content-Length or stream is cancelled", async () => {
  const size = JOBICY_PAGE_BYTES;
  const boundary = JSON.stringify("a".repeat(size - 2));
  const page = await createJobicyTransport(async () => json(boundary))(input());
  assert.equal(page.body.byteLength, size);

  for (const contentLength of [String(size + 1), "7", undefined]) {
    let cancelled = false;
    let pulls = 0;
    const stream = new ReadableStream({
      pull(controller) { controller.enqueue(new Uint8Array(pulls++ === 0 ? size : 1)); },
      cancel() { cancelled = true; },
    }, { highWaterMark: 0 });
    const response = json(stream, contentLength === undefined ? {} : { "content-length": contentLength });
    await assert.rejects(createJobicyTransport(async () => response)(input()), code("too-large"));
    assert.equal(cancelled, true);
    assert.equal(pulls, contentLength === String(size + 1) ? 0 : 2);
  }
});

test("UTF-8 can span chunks; syntax classification stays at the Stage 3 seam", async () => {
  const bytes = new TextEncoder().encode('{"note":"Я"}');
  const unicodeIndex = bytes.indexOf(0xd0);
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.slice(0, unicodeIndex + 1));
      controller.enqueue(bytes.slice(unicodeIndex + 1));
      controller.close();
    },
  });
  assert.deepEqual((await createJobicyTransport(async () => json(stream))(input())).body, bytes);
  assert.equal(new TextDecoder().decode((await createJobicyTransport(async () => json("{"))(input())).body), "{");
});

test("a pre-aborted caller does not fetch; in-flight caller abort stops even a hanging mock", async () => {
  const controller = new AbortController();
  controller.abort("private fixture");
  let calls = 0;
  let signal;
  const request = createJobicyTransport((_, init) => {
    calls++;
    signal = init.signal;
    return new Promise(() => {});
  });
  await assert.rejects(request(input(null, controller.signal)), code("aborted"));
  assert.equal(calls, 0);
  const running = new AbortController();
  const rejected = assert.rejects(request(input(null, running.signal)), code("aborted"));
  running.abort("private fixture");
  await rejected;
  assert.equal(calls, 1);
  assert.equal(signal.aborted, true);
  assert.doesNotMatch(signal.reason.message, /private fixture/);
});

test("timeout aborts a hanging injected fetch at the fixed deadline, with no retry", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  let signal;
  const request = createJobicyTransport((_, init) => {
    calls++;
    signal = init.signal;
    return new Promise(() => {});
  });
  const rejected = assert.rejects(request(input()), code("timeout"));
  t.mock.timers.tick(JOBICY_PAGE_TIMEOUT_MS - 1);
  assert.equal(signal.aborted, false);
  t.mock.timers.tick(1);
  await rejected;
  assert.equal(calls, 1);
  assert.equal(signal.aborted, true);
});

test("the same timeout covers a hanging response stream and cancels its reader", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let cancelled = false;
  let markStarted;
  const started = new Promise((resolve) => { markStarted = resolve; });
  const response = json(new ReadableStream({
    pull() { markStarted(); return new Promise(() => {}); },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 }));
  const rejected = assert.rejects(createJobicyTransport(async () => response)(input()), code("timeout"));
  await started;
  t.mock.timers.tick(JOBICY_PAGE_TIMEOUT_MS);
  await rejected;
  assert.equal(cancelled, true);
});

test("network failure is safe to report without raw exception text", async () => {
  const request = createJobicyTransport(async () => { throw new Error("private fixture"); });
  await assert.rejects(request(input()), { ...code("network"), message: "Jobicy transport: network" });
  await assert.rejects(createJobicyTransport(async () => Response.error())(input()), code("network"));
});
