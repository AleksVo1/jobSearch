import { createHash } from "node:crypto";

// A per-owner namespace for client-side study data, never a credential. Do not
// expose an anonymous cookie value or share storage under the fallback owner.
export function getEnglishPracticeScope(ownerKey: string) {
  if (!ownerKey || ownerKey === "default") return undefined;
  return createHash("sha256").update(`english-learning:${ownerKey}`).digest("hex");
}
