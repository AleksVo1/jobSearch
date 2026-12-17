import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import * as orm from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import ts from "typescript";
import * as schema from "../src/lib/db/schema.ts";
import * as timeout from "../src/server/services/displayed-run-status.ts";

// Only a freshly generated, explicitly named local fixture may be written to.
const dsn = process.env.JOB_SEARCH_STAGE1_PG_DSN;
const cluster = process.env.JOB_SEARCH_STAGE1_CLUSTER;
test("native parser reservation is atomic per source across cron/manual, recoverable after deadline, and fenced on completion", {
  skip: !dsn && !cluster ? "requires a disposable local PostgreSQL fixture" : false,
}, async t => {
  const uri = new URL(dsn);
  assert.ok(uri.protocol === "postgresql:" && uri.hostname === "127.0.0.1" && uri.username === "stage1_admin" &&
    /^[a-f0-9]{48}$/u.test(uri.password) && /^stage1_[a-f0-9]{16}$/u.test(cluster ?? "") &&
    uri.pathname === "/" + cluster && /^\d{2,5}$/u.test(uri.port) && !uri.search && !uri.hash);
  const pool = postgres(uri.href, { max: 7, ssl: false, prepare: false, connect_timeout: 2 });
  t.after(() => pool.end({ timeout: 2 }));
  const [identity] = await pool`select current_database() as db, current_setting('cluster_name') as cluster,
    current_user as role, to_regclass('public.parser_runs') is null as fresh`;
  assert.deepEqual(identity, { db: cluster, cluster, role: "stage1_admin", fresh: true });
  const base = readFileSync(new URL("../drizzle/0000_last_mentor.sql", import.meta.url), "utf8")
    .split("--> statement-breakpoint").map(s => s.trim());
  for (const prefix of ['CREATE TYPE "public"."parser_run_status"', 'CREATE TYPE "public"."vacancy_source"', 'CREATE TABLE "parser_runs"']) {
    const statement = base.find(part => part.startsWith(prefix));
    assert.ok(statement);
    await pool.unsafe(statement);
  }
  const db = drizzle(pool);
  const deps = {
    "drizzle-orm": orm, "@/lib/db": { getDb: () => db }, "@/lib/db/schema": schema,
    "./displayed-run-status": timeout,
    "@/server/services/vacancy-retention-service": { deleteExpiredVacancies() { assert.fail("no retention in fixture"); } },
  };
  const methods = {};
  const source = readFileSync(new URL("../src/server/services/parser-run-service.ts", import.meta.url), "utf8");
  runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports: methods, Date, require: name => { assert.ok(Object.hasOwn(deps, name), name); return deps[name]; },
  });
  const acquire = (source, trigger) => methods.createParserRun(source, trigger);
  const attempts = await Promise.all(Array.from({ length: 12 }, (_, i) => acquire("dou", i % 2 ? "manual" : "cron")));
  const claimed = attempts.filter(Boolean);
  assert.equal(claimed.length, 1);
  const neighbor = await acquire("djinni", "manual");
  assert.ok(neighbor?.id);
  assert.equal(await acquire("djinni", "cron"), null);
  const completed = { status: "success", fetchedCount: 0, acceptedCount: 0, createdCount: 0, updatedCount: 0, duplicateCount: 0, errorCount: 0 };
  const finish = id => methods.completeParserRun(id, completed, { skipRetention: true });
  await finish(neighbor.id);
  assert.ok((await acquire("djinni", "cron"))?.id);
  const old = claimed[0].id;
  await pool`update parser_runs set started_at = clock_timestamp() - interval '5 minutes' where id=${old}`;
  const replacement = await acquire("dou", "manual");
  assert.ok(replacement?.id && replacement.id !== old);
  await finish(old);
  const [stale] = await pool`select status, details from parser_runs where id=${old}`;
  assert.equal(stale.status, "failed"); assert.equal(stale.details.errorCode, "sync_stale_timeout");
  assert.equal(await acquire("dou", "cron"), null);
});
