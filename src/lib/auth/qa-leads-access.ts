import { createHmac, timingSafeEqual } from "node:crypto";

export const QA_LEADS_ACCESS_COOKIE = "qa-leads-access-v2";
const password = "198669";

function token() {
  return createHmac("sha256", password).update("qa-leads-access:v1").digest("hex");
}

export function isQaLeadsPassword(value: unknown) {
  if (typeof value !== "string") return false;
  const expected = Buffer.from(password);
  const received = Buffer.from(value);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function hasQaLeadsAccess(value: string | undefined) {
  if (!value) return false;
  const expected = Buffer.from(token());
  const received = Buffer.from(value);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function qaLeadsAccessToken() {
  return token();
}
