import assert from "node:assert/strict";

export function loopbackTarget(value) {
  const target = new URL(value);
  assert.equal(target.protocol, "http:", "Browser QA only uses a local fixture server.");
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(target.hostname)
    && !target.username && !target.password, "Browser QA only uses an unauthenticated loopback origin.");
  return target;
}
export const browserFixtureArgs = [
  "--no-sandbox",
  "--disable-background-networking",
  "--disable-component-update",
  "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost, EXCLUDE ::1",
];
