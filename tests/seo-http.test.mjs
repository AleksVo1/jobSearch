// Against a local Next instance started with VERCEL_ENV=production or preview:
// SEO_TEST_ORIGIN=http://127.0.0.1:3020 SEO_TEST_MODE=production node --test tests/seo-http.test.mjs
import assert from "node:assert/strict";
import test from "node:test";

const origin = process.env.SEO_TEST_ORIGIN;
const mode = process.env.SEO_TEST_MODE;
const publicOrigin = "https://job-searches.vercel.app";

const title = "JobSearch | Job Search and Application Tracker";
const description = "Browse job listings, check your resume for ATS readability, draft cover letters, track applications and prepare for interviews with English and SQL practice.";
const canonical = `${publicOrigin}/`;
const shareImage = `${publicOrigin}/jobsearch-mark.jpeg`;

function headTags(head, tag) {
  return [...head.matchAll(new RegExp(`<${tag}\\b[^>]*>`, "giu"))]
    .map(match => Object.fromEntries(
      [...match[0].matchAll(/([\w:-]+)="([^"]*)"/gu)].map(([, key, value]) => [key, value]),
    ));
}

function assertHomeMetadata(html) {
  const head = html.split(/<\/head>/iu, 1)[0];
  assert.match(head, /<html\b[^>]*\blang="en"/iu);
  assert.deepEqual([...head.matchAll(/<title>([^<]+)<\/title>/gu)].map(match => match[1]), [title]);
  const links = headTags(head, "link");
  assert.deepEqual(links.filter(link => link.rel === "canonical").map(link => link.href), [canonical]);
  assert.equal(links.some(link => link.hreflang), false, "There is no separately indexable locale URL");

  const meta = headTags(head, "meta");
  for (const [key, expected] of Object.entries({
    description,
    "og:type": "website",
    "og:url": canonical,
    "og:site_name": "JobSearch",
    "og:locale": "en_US",
    "og:title": title,
    "og:description": description,
    "og:image": shareImage,
    "og:image:width": "512",
    "og:image:height": "512",
    "og:image:alt": "JobSearch logo",
    "twitter:card": "summary",
    "twitter:title": title,
    "twitter:description": description,
    "twitter:image": shareImage,
    "twitter:image:alt": "JobSearch logo",
  })) {
    assert.deepEqual(
      meta.filter(item => item.property === key || item.name === key).map(item => item.content),
      [expected],
      key,
    );
  }
}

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
  assertHomeMetadata(await home.text());

  const campaign = await get("/?utm_source=seo-check");
  assert.equal(campaign.status, 200);
  assert.equal(/\bnoindex\b/.test(campaign.headers.get("x-robots-tag") ?? ""), !published);
  assertHomeMetadata(await campaign.text());

  for (const [path, title] of [
    ["/about", "About JobSearch | How It Works"],
    ["/guide", "How JobSearch Works | User Guide"],
    ["/faq", "Frequently Asked Questions | JobSearch"],
    ["/contact", "Contact Us | JobSearch"],
    ["/terms", "Terms of Use | JobSearch"],
    ["/privacy", "Privacy Policy | JobSearch"],
  ]) {
    const response = await get(path + "?utm_source=seo-check");
    assert.equal(response.status, 200);
    assert.equal(/\bnoindex\b/.test(response.headers.get("x-robots-tag") ?? ""), !published);
    const html = await response.text();
    const head = html.split(/<\/head>/iu, 1)[0];
    assert.deepEqual([...head.matchAll(/<title>([^<]+)<\/title>/gu)].map(match => match[1]), [title]);
    const links = headTags(head, "link");
    assert.deepEqual(links.filter(link => link.rel === "canonical").map(link => link.href), [publicOrigin + path]);
    assert.equal(links.some(link => link.hreflang), false);
    const meta = headTags(head, "meta");
    assert.deepEqual(meta.filter(item => item.property === "og:url").map(item => item.content), [publicOrigin + path]);
    assert.equal(meta.find(item => item.name === "twitter:title")?.content, title);
    assert.equal(html.match(/<main\b/g)?.length, 1);
    assert.equal(html.match(/<h1\b/g)?.length, 1);
    assert.doesNotMatch(html, /\/preview\/landing|draft privacy policy|prototype includes|contact channel has not been confirmed/iu);
  }

  const cardImage = await get("/jobsearch-mark.jpeg");
  assert.equal(cardImage.status, 200);
  assert.match(cardImage.headers.get("content-type") ?? "", /^image\/jpeg\b/);
  const jpeg = new Uint8Array(await cardImage.arrayBuffer());
  assert.deepEqual([...jpeg.subarray(0, 2)], [0xff, 0xd8]);
  assert.ok(jpeg.length > 1024);

  for (const [path, statuses] of [
    ["/auth", [200]],
    ["/auth/claim", [200, 307]],
    ["/account", [200, 307]],
    ["/saved", [200, 307]],
    ["/istqb", [200, 307]],
    ["/sql-trainer", [200, 307]],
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
    published
      ? [
          `${publicOrigin}/`,
          `${publicOrigin}/about`,
          `${publicOrigin}/guide`,
          `${publicOrigin}/faq`,
          `${publicOrigin}/contact`,
          `${publicOrigin}/terms`,
          `${publicOrigin}/privacy`,
        ]
      : [],
  );
});
