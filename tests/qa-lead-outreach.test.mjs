import assert from "node:assert/strict";
import { test } from "node:test";

import { gmailComposeUrl, outreachSettingsSchema } from "../src/features/qa-leads/outreach.ts";

test("Gmail draft uses the selected account and preserves the message", () => {
  const url = new URL(gmailComposeUrl("sender@gmail.com", "lead@example.com", "QA testing", "Hello!\n\nResume: https://example.com/cv"));
  assert.equal(url.origin, "https://mail.google.com");
  assert.equal(decodeURIComponent(url.pathname), "/mail/u/sender@gmail.com/");
  assert.equal(url.searchParams.get("to"), "lead@example.com");
  assert.equal(url.searchParams.get("su"), "QA testing");
  assert.equal(url.searchParams.get("body"), "Hello!\n\nResume: https://example.com/cv");
});

test("outreach settings reject malformed Gmail accounts", () => {
  assert.equal(outreachSettingsSchema.safeParse({ subject: "", message: "", resumeText: "", gmailAccount: "bad" }).success, false);
});
