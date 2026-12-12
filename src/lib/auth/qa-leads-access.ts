import { createHmac, timingSafeEqual } from "node:crypto";

export const QA_LEADS_ACCESS_COOKIE = "qa-leads-access-v2";

function getConfiguredPassword() {
  return process.env.QA_LEADS_ACCESS_PASSWORD?.trim() || null;
}

export function isQaLeadsPasswordConfigured() {
  return getConfiguredPassword() !== null;
}

function token() {
  const password = getConfiguredPassword();
  if (!password) return null;
  const secret =
    process.env.QA_LEADS_ACCESS_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    password;
  return createHmac("sha256", secret)
    .update(`qa-leads-access:v2:${password}`)
    .digest("hex");
}

export function isQaLeadsPassword(value: unknown) {
  const password = getConfiguredPassword();
  if (!password || typeof value !== "string") return false;
  const expected = Buffer.from(password);
  const received = Buffer.from(value);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function hasQaLeadsAccess(value: string | undefined) {
  const expectedToken = token();
  if (!expectedToken || !value) return false;
  const expected = Buffer.from(expectedToken);
  const received = Buffer.from(value);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function qaLeadsAccessToken() {
  return token();
}
