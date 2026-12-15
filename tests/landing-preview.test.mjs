import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { parseRange } from "../src/lib/landing-preview/range.ts";

const resources = new URL("../src/components/landing-preview/", import.meta.url);

test("single ranges cover probing, seeking, suffixes and invalid ranges", () => {
  for (const [header, start, end] of [
    ["bytes=0-1", 0, 1], ["bytes=4-4", 4, 4], ["bytes=5-", 5, 9],
    ["bytes=-4", 6, 9], ["bytes=-15", 0, 9], ["bytes=6-99", 6, 9],
  ]) {
    assert.deepEqual(parseRange(header, 10), { start, end }, header);
  }
  for (const header of [
    "", "items=0-3", "bytes=3-1", "bytes=-", "bytes=-0", "bytes=10-", "bytes=1-2,4-5",
    "bytes=0-9007199254740992", "bytes=Infinity-", "bytes=1.5-4",
  ]) {
    assert.equal(parseRange(header, 10), null, header);
  }
  assert.equal(parseRange("bytes=0-", 0), null);
});

for (const [locale, digest] of [
  ["uk", "693d8f728b1697cd9ba7c53d6f38ee9fa338b2abe074d12d0233a6e81cbd1cf1"],
  ["en", "e259cc35f565a10e7447dc4b0b0c3812ab4c91da0a42a1b17bf34defb205452c"],
]) {
  test(locale + ": preserve the exact approved silent clip, captions and preview disclosures", async () => {
    const clip = await readFile(new URL("assets/story-" + locale + ".mp4", resources));
    // These hashes pin the two independently checked video-only H.264 exports.
    // Any new export requires checking the tracks again, not just adding muted.
    assert.equal(createHash("sha256").update(clip).digest("hex"), digest);
    const text = await readFile(new URL("assets/story-" + locale + ".vtt", resources), "utf8");
    assert.match(text, /^WEBVTT/);
    assert.equal(text.match(/-->/g)?.length, 7);
    assert.equal(/[а-яіїєґ]/iu.test(text), locale === "uk");
    const content = JSON.parse(await readFile(new URL(locale + ".json", resources), "utf8"));
    assert.equal(Object.keys(content.meta).length, 6);
    assert.deepEqual(Object.keys(content.services), ["search", "file", "track", "chat", "english", "practice"]);
    assert.equal(content.faqs.flatMap(group => group.questions).length, 24);
    assert.match(content.docs.contact.notice, /не надсилаються|not sent/);
    const voiceNotice = content.docs.privacy.sections.find(section => section.body.includes("Cloudflare Workers AI"));
    assert.match(voiceNotice.body, locale === "uk" ? /Надіслати.*лічильники.*UTC/u : /Send.*counters.*UTC/u);
    for (const name of ["privacy", "terms"]) {
      assert.match(content.docs[name].notice, /Не чинна|not (?:yet )?in effect|not (?:the )?current|not (?:yet )?effective/i);
    }
  });
}
