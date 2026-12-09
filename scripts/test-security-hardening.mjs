import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import ts from "typescript";

const root = process.cwd();
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  const base = request.startsWith("@/")
    ? path.join(root, "src", request.slice(2))
    : request.startsWith(".") && parent
      ? path.resolve(path.dirname(parent.filename), request)
      : null;
  if (base) {
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    }
  }
  return originalResolve.call(this, request, parent, isMain, options);
};

Module._extensions[".ts"] = (mod, filename) => {
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: filename,
  }).outputText;
  mod._compile(code, filename);
};

const req = Module.createRequire(import.meta.url);
const { validateReadOnlyQuery, runSqlTrainerQuery } = req(
  path.join(root, "src/server/services/sql-trainer-service.ts")
);
const { sqlTrainerExercises } = req(path.join(root, "src/features/sql-trainer/exercises.ts"));
const { checkSlidingWindowRateLimit, resetApiRateLimitStore } = req(
  path.join(root, "src/lib/security/api-guard.ts")
);
const { safeSecretEqual } = req(path.join(root, "src/server/cron/auth.ts"));
const { redactPiiForAi, createBoundedTtlCache, hashAiCacheKey } = req(
  path.join(root, "src/lib/ai/pii-redaction.ts")
);

// 1. SQL Trainer hardening: all official exercises must still pass
for (const exercise of sqlTrainerExercises) {
  const result = runSqlTrainerQuery(exercise.id, exercise.expectedQuery);
  assert.equal(result.isCorrect, true, `Expected exercise ${exercise.id} to pass`);
}

// String literal containing reserved word should still be allowed
assert.equal(
  validateReadOnlyQuery("SELECT * FROM users WHERE status = 'into_review';"),
  "SELECT * FROM users WHERE status = 'into_review'"
);

// Malicious alasql payloads must be blocked
const maliciousQueries = [
  "SELECT * INTO TXT('/tmp/pwn.txt') FROM users",
  "SELECT * FROM JSON('https://evil.example/data.json')",
  "SELECT * FROM TXT('/etc/passwd')",
  "SELECT `global.process.exit(1)` FROM users",
  "SELECT users->constructor FROM users",
  "SELECT * FROM users; DROP TABLE users",
  "DELETE FROM users",
  "SELECT * FROM users WHERE url = 'https://evil.example'",
  "SELECT eval('1+1') FROM users",
];
for (const query of maliciousQueries) {
  assert.throws(
    () => validateReadOnlyQuery(query),
    `Expected malicious SQL query to be rejected: ${query}`
  );
}

// 2. Sliding window rate limit
resetApiRateLimitStore();
const t0 = 1_700_000_000_000;
assert.equal(checkSlidingWindowRateLimit({ key: "k1", limit: 2, windowMs: 10_000, now: t0 }).allowed, true);
assert.equal(checkSlidingWindowRateLimit({ key: "k1", limit: 2, windowMs: 10_000, now: t0 + 1000 }).allowed, true);
const blocked = checkSlidingWindowRateLimit({ key: "k1", limit: 2, windowMs: 10_000, now: t0 + 2000 });
assert.equal(blocked.allowed, false);
assert.equal(blocked.retryAfterSeconds, 8);
assert.equal(checkSlidingWindowRateLimit({ key: "k1", limit: 2, windowMs: 10_000, now: t0 + 10_001 }).allowed, true);

// 3. Timing-safe cron secret comparison
assert.equal(safeSecretEqual("Bearer super-secret", "Bearer super-secret"), true);
assert.equal(safeSecretEqual("Bearer wrong", "Bearer super-secret"), false);
assert.equal(safeSecretEqual(null, "Bearer super-secret"), false);

// 4. PII redaction & cache
const redacted = redactPiiForAi(
  "Contact alex.qa@example.com or +380 67 123-45-67. Portfolio: https://linkedin.com/in/alex. Worked 2021-2026 reducing bugs by 40% across 150 test cases."
);
assert(!redacted.includes("alex.qa@example.com"));
assert(!redacted.includes("123-45-67"));
assert(!redacted.includes("linkedin.com"));
assert(redacted.includes("2021-2026"));
assert(redacted.includes("40%"));
assert(redacted.includes("150"));

const cache = createBoundedTtlCache({ maxEntries: 2, ttlMs: 5000 });
const k1 = hashAiCacheKey("ns", { a: 1 });
const k2 = hashAiCacheKey("ns", { a: 2 });
const k3 = hashAiCacheKey("ns", { a: 3 });
cache.set(k1, "v1");
cache.set(k2, "v2");
assert.equal(cache.get(k1), "v1");
cache.set(k3, "v3");
assert.equal(cache.get(k1), null);
assert.equal(cache.get(k3), "v3");

console.log("All security & AI hardening checks passed!");
