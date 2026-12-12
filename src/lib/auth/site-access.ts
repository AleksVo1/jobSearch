import { createHmac, timingSafeEqual } from "node:crypto";

export const SITE_ACCESS_COOKIE = "job-search-site-access-v1";

function getConfiguredPassword() {
  return process.env.SITE_ACCESS_PASSWORD?.trim() || null;
}

export function isSiteAccessPasswordConfigured() {
  return getConfiguredPassword() !== null;
}

function token() {
  const password = getConfiguredPassword();
  if (!password) return null;
  const secret =
    process.env.SITE_ACCESS_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    password;
  return createHmac("sha256", secret)
    .update(`site-access:v1:${password}`)
    .digest("hex");
}

export function isSiteAccessPassword(value: unknown) {
  const password = getConfiguredPassword();
  if (!password || typeof value !== "string") return false;
  const expected = Buffer.from(password);
  const received = Buffer.from(value);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function hasSiteAccess(value: string | undefined) {
  const expectedToken = token();
  if (!expectedToken || !value) return false;
  const expected = Buffer.from(expectedToken);
  const received = Buffer.from(value);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function siteAccessToken() {
  return token();
}
