// Run against a local Next server only; no auth cookie is sent.
// LANDING_PREVIEW_ORIGIN=http://127.0.0.1:3000 LANDING_PREVIEW_STATE=enabled node --test tests/landing-preview-http.test.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const origin = process.env.LANDING_PREVIEW_ORIGIN;
const state = process.env.LANDING_PREVIEW_STATE;
const pages = ["", "/about", "/contact", "/faq", "/terms", "/privacy"];

async function get(path, init) {
  const url = new URL(origin);
  assert.equal(url.protocol, "http:");
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
  assert.equal(url.href, url.origin + "/");
  const response = await fetch(url.origin + "/preview/landing/" + path, {
    ...init,
    redirect: "manual",
    signal: AbortSignal.timeout(30_000),
  });
  assert.match(response.headers.get("x-robots-tag") || "", /noindex/);
  assert.match(response.headers.get("cache-control") || "", /no-store/);
  return response;
}

test("the same private gate covers documents and direct file URLs", { skip: !origin }, async () => {
  assert.ok(["enabled", "disabled"].includes(state));
  const enabled = state === "enabled";
  for (const locale of ["uk", "en"]) {
    for (const page of pages) {
      const response = await get(locale + page);
      assert.equal(response.status, enabled ? 200 : 404, locale + page);
      const html = await response.text();
      if (!enabled) {
        assert.equal(html, "");
        continue;
      }

      assert.equal(response.headers.get("content-language"), locale);
      assert.match(response.headers.get("content-security-policy"), /form-action 'none'/);
      assert.ok(html.includes('<html lang="' + locale + '">'));
      assert.equal(html.match(/<h1\b/g)?.length, 1);
      assert.equal(html.match(/<main\b/g)?.length, 1);
      assert.match(html, /<meta name="robots" content="noindex,nofollow/);
      assert.doesNotMatch(html, /base64,|rel="canonical"|property="og:url"|href="#\//);
      const footer = html.slice(html.indexOf("<footer"));
      assert.doesNotMatch(footer, /href="\/(?:vacancies|applications|resume-builder|hr-agent)"/);
      for (const target of pages.slice(1)) {
        assert.ok(footer.includes('href="/preview/landing/' + locale + target + '"'), target);
      }

      if (!page) {
        for (const anchor of ["problem", "features", "workflow", "faq"]) {
          assert.ok(html.includes('id="' + anchor + '"'), anchor);
        }
        assert.equal(html.match(/<article\b/g)?.length, 5);
        assert.equal(html.match(/<li>/g)?.length, 7);
        assert.ok(html.includes("/story-" + locale + ".mp4"));
        assert.ok(!html.includes(locale === "uk" ? "/story-en." : "/story-uk."));
        assert.doesNotMatch(html, /<video\b|<source\b|as="video"|autoplay/i);
      } else if (page === "/faq") {
        assert.equal(html.match(/<details>/g)?.length, 12);
      } else if (page === "/contact") {
        assert.match(html, /<form[^>]+method="dialog"/);
        assert.match(html, /<fieldset disabled/);
        assert.doesNotMatch(html, /<form[^>]* action=|<(?:input|select|textarea|button)[^>]* name=/);
      }
    }

    const file = "media/story-" + locale + ".mp4";
    for (const extension of ["jpg", "vtt", "mp4"]) {
      const head = await get("media/story-" + locale + "." + extension, { method: "HEAD" });
      assert.equal(head.status, enabled ? 200 : 404);
    }
    const probe = await get(file, { headers: { Range: "bytes=0-1" } });
    assert.equal(probe.status, enabled ? 206 : 404);
    if (!enabled) continue;
    const fixture = await readFile(new URL("../src/components/landing-preview/assets/story-" + locale + ".mp4", import.meta.url));
    assert.equal(probe.headers.get("content-type"), "video/mp4");
    assert.equal(probe.headers.get("content-range"), "bytes 0-1/" + fixture.length);
    assert.deepEqual(Buffer.from(await probe.arrayBuffer()), fixture.subarray(0, 2));
    const suffix = await get(file, { headers: { Range: "bytes=-13" } });
    assert.equal(suffix.status, 206);
    assert.deepEqual(Buffer.from(await suffix.arrayBuffer()), fixture.subarray(-13));
    const bad = await get(file, { headers: { Range: "bytes=" + fixture.length + "-" } });
    assert.equal(bad.status, 416);
    assert.equal(bad.headers.get("content-range"), "bytes */" + fixture.length);
  }
  for (const path of ["uk/home", "en/faq/extra", "fr", "media/wrong.mp4", "media/extra/file"]) {
    assert.equal((await get(path)).status, 404);
  }
});
