// Against a local Next instance started with VERCEL_ENV=production or preview:
// SEO_TEST_ORIGIN=http://127.0.0.1:3020 SEO_TEST_MODE=production node --test tests/seo-http.test.mjs
import assert from "node:assert/strict";
import test from "node:test";

const origin = process.env.SEO_TEST_ORIGIN;
const mode = process.env.SEO_TEST_MODE;
const publicOrigin = "https://job-searches.vercel.app";

test("the SEO policy agrees across page headers, robots.txt and sitemap.xml", {
  skip: !origin,
}, async () => {
  const target = new URL(origin);
  assert.equal(target.protocol, "http:");
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname), "Use a local Next instance.");
  assert.ok(["production", "preview", "unconfigured"].includes(mode));

  const published = mode === "production";
  const get = (path) => fetch(new URL(path, target), {
    redirect: "manual",
    signal: AbortSignal.timeout(60_000),
  });

  const home = await get("/");
  assert.equal(home.status, 200);
  assert.equal(/\bnoindex\b/.test(home.headers.get("x-robots-tag") ?? ""), !published);
  await home.text();

  for (const [path, statuses] of [
    ["/auth", [200]],
    ["/auth/claim", [200, 307]],
    ["/account", [200, 307]],
    ["/saved", [200, 307]],
  ]) {
    const response = await get(path);
    // Next may send an HTML redirect for a streamed page instead of a 307.
    assert.ok(statuses.includes(response.status), `${path} returned ${response.status}`);
    assert.match(response.headers.get("x-robots-tag") ?? "", /\bnoindex\b/, path);
    await response.text();
  }

  const robots = await get("/robots.txt");
  assert.equal(robots.status, 200);
  assert.match(robots.headers.get("content-type") ?? "", /^text\/plain\b/);
  assert.equal(/\bnoindex\b/.test(robots.headers.get("x-robots-tag") ?? ""), !published);
  const robotsText = await robots.text();
  assert.match(robotsText, /^User-Agent: \*\r?$/im);
  assert.match(robotsText, /^Allow: \/\r?$/im);
  assert.doesNotMatch(robotsText, /^Disallow:/im);
  assert.deepEqual(
    [...robotsText.matchAll(/^Sitemap:\s*(\S+)\r?$/gim)].map((match) => match[1]),
    published ? [`${publicOrigin}/sitemap.xml`] : [],
  );

  const sitemap = await get("/sitemap.xml");
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get("content-type") ?? "", /^(?:application|text)\/xml\b/);
  assert.equal(/\bnoindex\b/.test(sitemap.headers.get("x-robots-tag") ?? ""), !published);
  const xml = await sitemap.text();
  assert.match(xml, /<urlset\s[^>]+>/);
  assert.deepEqual(
    [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]),
    published ? [`${publicOrigin}/`] : [],
  );
});
