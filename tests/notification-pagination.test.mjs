import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const type = "new_relevant_vacancy";
function load(path, mocks = {}) {
  const fileName = fileURLToPath(new URL("../src/" + path, import.meta.url));
  const exports = {};
  const { outputText } = ts.transpileModule(readFileSync(fileName, "utf8"), {
    fileName, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  runInNewContext(outputText, { exports, Date, Error, URL, URLSearchParams, require(name) {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    assert.ok(["drizzle-orm", "drizzle-orm/pg-core", "react/jsx-runtime"].includes(name), name);
    return require(name);
  } }, { filename: fileName });
  return exports;
}

const schema = load("lib/db/schema.ts");
function service(getDb, current = owner) {
  return load("server/services/notification-service.ts", {
    "@/lib/db": { getDb }, "@/lib/db/schema": schema,
    "@/lib/auth/identity": { resolveOwnerKey: async key => key ?? current },
  });
}

function renderPage(api, language, params) {
  const native = load("components/ui/native-select.tsx", {
    "lucide-react": { ChevronDownIcon: () => null },
    "@/lib/utils": { cn: (...classes) => classes.filter(Boolean).join(" ") },
  });
  const filter = load("components/common/get-filter-select.tsx", {
    react: require("react"),
    "@/components/ui/native-select": native,
    "@/components/common/custom-select": { CustomSelect: () => assert.fail("GET controls must work before hydration") },
  });
  const controls = load("components/notifications/notification-controls.tsx", {
    "next/link": { default: "a" },
    "@/components/common/get-filter-select": filter,
    "@/components/providers/language-provider": { useLanguage: () => ({ language }) },
    "@/components/common/page-intro": { PageIntro: ({ meta }) => meta },
    "@/components/notifications/styles": load("components/notifications/styles.ts"),
    "@/components/ui/button": { buttonVariants: () => "fixture" },
  });
  const Page = load("app/notifications/page.tsx", {
    "next/cache": {}, "@/components/notifications/notification-controls": controls,
    "@/components/notifications/notification-card": { NotificationCard: ({ notification }) => notification.title },
    "@/server/services/notification-service": api,
  }).default;
  return Page({ searchParams: Promise.resolve(params) }).then(renderToStaticMarkup);
}

test("UA/EN controls keep only supported filters and never drop the final page", async () => {
  for (const language of ["uk", "en"]) {
    const uk = language === "uk";
    const search = "100% & QA";
    const params = { search, status: "unread", sort: "oldest", type, ownerKey: other };
    const api = { NOTIFICATION_SEARCH_LIMIT: 200, listNotifications: async filters => {
      assert.deepEqual({ ...filters }, { search, status: "unread", type, sort: "oldest", page: filters.page });
      return { search, total: 67, unreadCount: 30, items: [{ id: "1", title: "QA" }], page: filters.page, totalPages: 3 };
    } };
    for (const page of [1, 2, 3]) {
      const html = await renderPage(api, language, { ...params, page: String(page) });
      assert.ok(html.includes((uk ? "Сторінка " : "Page ") + page + " / 3"));
      assert.ok(html.includes(uk ? "Непрочитані: 30 · Усього: 67" : "30 unread · 67 total"));
      assert.equal(html.includes(uk ? "Попередня сторінка" : "Previous page"), page > 1);
      assert.equal(html.includes(uk ? "Наступна сторінка" : "Next page"), page < 3);
      assert.ok(html.includes('name="type" value="' + type + '"'));
      for (const [name, value, label] of [
        ["status", "unread", uk ? "Стан" : "Status"],
        ["sort", "oldest", uk ? "Сортування" : "Sort"],
      ]) {
        assert.equal(html.split('name="' + name + '"').length - 1, 1);
        const select = html.match(new RegExp('<select[^>]*name="' + name + '"[^>]*>[\\s\\S]*?</select>'))?.[0];
        assert.ok(select?.includes('aria-label="' + label + '"'));
        assert.match(select, new RegExp('<option[^>]*value="' + value + '"[^>]*selected=""'));
      }
      assert.ok(!html.includes(other), "Do not round-trip an unsupported query key");
      const links = Array.from(html.matchAll(/href="(\/notifications\?[^"]+)"/g), m => new URL(m[1].replaceAll("&amp;", "&"), "https://fixture.invalid"));
      assert.deepEqual(links.map(url => Number(url.searchParams.get("page"))), [page - 1, page + 1].filter(p => p > 0 && p <= 3));
      for (const url of links) {
        assert.equal(url.hash, "#notification-list");
        assert.deepEqual(Object.fromEntries(url.searchParams), { page: url.searchParams.get("page"), search, status: "unread", sort: "oldest", type });
      }
    }
  }
});

test("the shared fallback never consults storage for inbox reads or changes", async () => {
  const noDb = () => assert.fail("default must return before getDb()");
  const fallback = service(noDb, "default");
  const empty = await fallback.listNotifications({ page: 6, status: "unread", ownerKey: owner });
  assert.deepEqual([empty.total, empty.unreadCount, empty.filteredCount, empty.items.length, empty.page, empty.totalPages],
    [0, 0, 0, 0, 1, 1]);
  assert.equal(await fallback.getUnreadNotificationsCount(), 0);
  await fallback.markNotificationRead(owner);
  await fallback.hideNotification(owner);
  const explicit = service(noDb);
  assert.equal(await explicit.getUnreadNotificationsCount("default"), 0);
  await explicit.markNotificationRead(owner, "default");
  await explicit.hideNotification(owner, "default");
});

test("missing storage is empty; unexpected query errors are not swallowed", async () => {
  const missing = service(() => { throw Error("DATABASE_URL is not configured."); });
  assert.equal((await missing.listNotifications()).total, 0);
  assert.equal(await missing.getUnreadNotificationsCount(), 0);
  await assert.rejects(service(() => { throw Error("offline"); }).listNotifications(), /offline/);
});

// Run via scripts/test-external-source-stage1-local-pg.sh notifications, never an app DSN.
const dsn = process.env.JOB_SEARCH_STAGE1_PG_DSN;
const cluster = process.env.JOB_SEARCH_STAGE1_CLUSTER;
test("notification inbox on disposable PostgreSQL 17.12", { skip: !dsn && !cluster ? "local PG fixture not configured" : false }, async t => {
  const url = new URL(dsn);
  assert.ok(url.protocol === "postgresql:" && url.hostname === "127.0.0.1" && url.username === "stage1_admin" &&
    /^[a-f0-9]{48}$/.test(url.password) && /^stage1_[a-f0-9]{16}$/.test(cluster ?? "") &&
    url.pathname === "/" + cluster && /^\d{2,5}$/.test(url.port) && !url.search && !url.hash, "only a generated fixture DSN");
  const client = postgres(url.href, { max: 2, prepare: false, ssl: false, connect_timeout: 2, onnotice() {},
    connection: { statement_timeout: 5000, lock_timeout: 1000, timezone: "UTC" } });
  t.after(() => client.end({ timeout: 2 }));
  const [server] = await client`select current_database() as db, current_setting('cluster_name') as cluster,
    current_setting('server_version_num')::int as version, to_regclass('public.notifications') is null as clean`;
  assert.deepEqual(server, { db: cluster, cluster, version: 170012, clean: true });
  const db = drizzle(client);
  const api = service(() => db);
  await t.test("a clean fixture without the notifications table retains the missing-storage fallback", async () => {
    assert.equal((await api.listNotifications()).total, 0);
    assert.equal(await api.getUnreadNotificationsCount(), 0);
  });
  await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
  const second = service(() => db, other);
  const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
  const ids = result => Array.from(result.items, row => row.id);

  await t.test("empty inbox and invalid searches are distinct in both languages", async () => {
    assert.equal((await api.listNotifications({ page: 3 })).page, 1);
    assert.match(await renderPage(api, "uk", {}), /Сповіщень поки немає/);
    assert.match(await renderPage(api, "en", {}), /No notifications yet/);
    assert.match(await renderPage(api, "uk", { search: ["one", "two"] }), /Некоректний запит/);
    assert.match(await renderPage(api, "en", { search: "x".repeat(201) }), /Invalid search/);
  });

  // The newest 50 are read; #11 is exactly 51st. Tied dates straddle page boundaries.
  await client`insert into vacancies (id, source, external_id, title, company_name, description, vacancy_url, content_hash)
    select md5(n::text)::uuid, 'dou', n::text, 'QA', 'Fixture', '', 'https://fixture.invalid/', n::text
    from generate_series(1, 64) as n`;
  await client`insert into notifications (id, vacancy_id, owner_key, type, title, message, vacancy_url, is_read, is_hidden, created_at)
    select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, md5(n::text)::uuid,
      case when n <= 62 then ${owner} else ${other} end, case when n = 1 then 'legacy' else ${type} end,
      case when n in (11, 62, 63) then 'Вакансія 100%_' else 'QA ' || n end,
      case when n in (11, 62, 63) then 'A new matching vacancy was found at O''Brien.' else 'Fixture' end,
      'https://fixture.invalid/', n between 12 and 61, n in (62, 64),
      '2026-01-01 00:00Z'::timestamptz + (case when n > 11 then n / 7 + 12 else n end) * interval '1 minute'
    from generate_series(1, 64) as n`;

  await t.test("legacy rows remain private and unchanged while a unique guest can manage their own inbox", async () => {
    const guestKey = "anonymous:33333333-3333-4333-8333-333333333333";
    const guest = service(() => db, guestKey);
    const fallback = service(() => db, "default");
    await client`insert into notifications (id, vacancy_id, title, message, vacancy_url)
      select ('00000000-0000-4000-8000-' || lpad((100 + n)::text, 12, '0'))::uuid,
        md5(n::text)::uuid, 'Legacy row', 'Fixture', 'https://fixture.invalid/' from generate_series(1, 61) as n`;
    await client`insert into notifications (id, vacancy_id, owner_key, title, message, vacancy_url)
      values (${id(201)}, md5('11')::uuid, ${guestKey}, 'Guest row', 'Fixture', 'https://fixture.invalid/')`;
    assert.equal(await fallback.getUnreadNotificationsCount(), 0);
    assert.deepEqual(ids(await fallback.listNotifications({ search: "Legacy row", page: 6 })), []);
    assert.doesNotMatch(await renderPage(fallback, "en", { ownerKey: owner }), /Legacy row|Guest row|QA 61/);
    await fallback.markNotificationRead(id(101));
    await fallback.hideNotification(id(161));
    await guest.hideNotification(id(101));
    await api.markNotificationRead(id(161));
    const [legacy] = await client`select count(*)::int as untouched from notifications where owner_key = 'default'
      and not is_read and read_at is null and not is_hidden and hidden_at is null`;
    assert.equal(legacy.untouched, 61);
    assert.deepEqual(ids(await guest.listNotifications()), [id(201)]);
    assert.equal(await guest.getUnreadNotificationsCount(), 1);
    assert.match(await renderPage(guest, "uk", {}), /Непрочитані: 1 · Усього: 1/);
    await guest.markNotificationRead(id(201));
    assert.equal(await guest.getUnreadNotificationsCount(), 0);
    assert.deepEqual(ids(await guest.listNotifications({ status: "read" })), [id(201)]);
    await guest.hideNotification(id(201));
    assert.equal((await guest.listNotifications()).total, 0);
    assert.equal((await api.listNotifications()).total, 61);
  });

  await t.test("owner totals, unread, type and literal search include the 51st item but not hidden/other rows", async () => {
    assert.equal(await api.getUnreadNotificationsCount(), 11);
    assert.equal(await second.getUnreadNotificationsCount(), 1);
    assert.deepEqual(ids(await second.listNotifications()), [id(63)]);
    const first = await api.listNotifications({ status: "unread", ownerKey: other });
    assert.deepEqual([first.total, first.unreadCount, first.filteredCount, first.totalPages], [61, 11, 11, 2]);
    assert.equal(first.items[0].id, id(11));
    assert.deepEqual(ids(await api.listNotifications({ status: "unread", page: 2 })), [id(1)]);
    const byType = await api.listNotifications({ status: "unread", type });
    assert.deepEqual([byType.filteredCount, byType.totalPages], [10, 1]);
    assert.equal((await api.listNotifications({ status: "read" })).filteredCount, 50);
    for (const search of ["  ВАКАНСІЯ ", "o'BRIEN", "%", "_", "100%_ A new"]) {
      assert.deepEqual(ids(await api.listNotifications({ search, type, status: "unread" })), [id(11)]);
    }
    const filtered = await api.listNotifications({ search: "вакансія", status: "read", page: 99 });
    assert.deepEqual([filtered.total, filtered.unreadCount, filtered.filteredCount, filtered.page, filtered.items.length], [61, 11, 0, 1, 0]);
    for (const search of ["x".repeat(201), "\0", ["one", "two"]]) {
      const rejected = await api.listNotifications({ search });
      assert.deepEqual([rejected.invalidSearch, rejected.filteredCount, rejected.search], [true, 0, ""]);
    }
    assert.equal((await api.listNotifications({ search: "x".repeat(200) })).invalidSearch, false);
    assert.match(await renderPage(api, "uk", { search: "nothing" }), /За цими фільтрами/);
    assert.match(await renderPage(api, "en", { search: "nothing" }), /No notifications match/);
  });

  await t.test("both date orders cover 61 rows exactly once with deterministic tie breaks and bounded offsets", async () => {
    const stamp = n => n > 11 ? Math.floor(n / 7) + 12 : n;
    for (const sort of ["newest", "oldest"]) {
      const expected = Array.from({ length: 61 }, (_, i) => i + 1)
        .sort((a, b) => (sort === "oldest" ? 1 : -1) * (stamp(a) - stamp(b)) || a - b);
      const actual = [];
      for (let page = 1; page <= 7; page++) {
        const result = await api.listNotifications({ sort, page });
        assert.deepEqual([result.page, result.totalPages, result.items.length], [page, 7, page === 7 ? 1 : 10]);
        actual.push(...ids(result));
      }
      assert.deepEqual(actual, expected.map(id));
    }
    assert.equal((await api.listNotifications({ page: Number.MAX_SAFE_INTEGER })).page, 7);
    for (const page of [-1, 0, 2.5, Number.NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      assert.equal((await api.listNotifications({ page })).page, 1);
    }
  });

  await t.test("a concurrent write cannot split counts from rows within one request", async () => {
    const concurrent = service(() => ({
      transaction: (read, options) => db.transaction(async tx => {
        const [mode] = await tx.execute(sql`select current_setting('transaction_read_only') as readonly,
          current_setting('transaction_isolation') as isolation, count(*) from notifications`);
        assert.equal(mode.readonly, "on");
        assert.equal(mode.isolation, "repeatable read");
        await client`update notifications set is_read = true where id = ${id(11)}`;
        return read(tx);
      }, options),
    }));
    const snapshot = await concurrent.listNotifications({ status: "unread", search: "Вакансія" });
    assert.deepEqual([snapshot.unreadCount, snapshot.filteredCount, ...ids(snapshot)], [11, 1, id(11)]);
    assert.equal(await api.getUnreadNotificationsCount(), 10);
    await client`update notifications set is_read = false where id = ${id(11)}`;
  });

  await t.test("read/hide actions stay scoped and moving off the final filtered page clamps back", async () => {
    await second.markNotificationRead(id(1));
    await second.hideNotification(id(11));
    assert.equal(await api.getUnreadNotificationsCount(), 11);
    await api.markNotificationRead(id(1));
    const read = await api.listNotifications({ status: "unread", page: 2 });
    assert.deepEqual([read.total, read.unreadCount, read.page, read.items.length], [61, 10, 1, 10]);
    await api.hideNotification(id(11));
    const hidden = await api.listNotifications({ page: 7 });
    assert.deepEqual([hidden.total, hidden.unreadCount, hidden.page, hidden.totalPages], [60, 9, 6, 6]);
    assert.equal(await second.getUnreadNotificationsCount(), 1);
  });

  // Exercise the actual parser → persistence → inbox path in this disposable
  // cluster. No provider, application database, resume, or live delivery.
  const normalization = load("server/services/vacancy-normalization.ts", {
    "node:crypto": require("node:crypto"),
    "@/lib/constants/vacancy": load("lib/constants/vacancy.ts"),
    "@/lib/dates/normalize-date": load("lib/dates/normalize-date.ts"),
  });
  const { persistVacancy } = load("server/services/vacancy-persistence.ts", {
    "node:util": require("node:util"), "@/lib/db": { getDb: () => db }, "@/lib/db/schema": schema,
    "@/server/services/notification-service": api,
    "@/server/services/vacancy-normalization": normalization,
    "@/server/services/resume-service": { getActiveResume: () => assert.fail("No resume reads") },
    "@/server/services/resume-match-service": {},
  });
  const job = (externalId, title, description = "") => normalization.normalizeVacancy({
    source: "djinni", externalId, title, description, companyName: "Fixture", technologies: [],
    vacancyUrl: "https://fixture.invalid/" + externalId,
  });
  const write = vacancy => persistVacancy(vacancy, { skipUnchanged: true, precomputeMatch: false });
  const recipients = async vacancyId => Array.from(await client`select owner_key from notifications
    where vacancy_id = ${vacancyId} and type = ${type} order by owner_key`, row => row.owner_key);
  await client`insert into user_vacancy_sources(owner_key, source) values
    (${owner}, 'djinni'), (${other}, 'djinni'), ('excluded', 'dou'), ('default', 'djinni')`;

  await t.test("only newly qualifying roles alert once per owner, even under concurrent sync", async () => {
    const initial = job("transition", "QA");
    const { vacancyId } = await write(initial);
    assert.deepEqual(await recipients(vacancyId), []);
    const improved = job("transition", "QA", "Write test cases. API testing with Postman.");
    assert.equal(improved.isRelevant, true);
    await Promise.all([write(improved), write(improved)]);
    assert.deepEqual(await recipients(vacancyId), [owner, other]);
    assert.equal((await write(improved)).action, "duplicate");
    await client`update notifications set is_hidden = true where owner_key = ${owner} and vacancy_id = ${vacancyId}`;
    await write(initial);
    await write(job("transition", "Senior SDET"));
    assert.deepEqual(await recipients(vacancyId), [owner, other]);
    const [original] = await client`select title, is_hidden from notifications
      where owner_key = ${owner} and vacancy_id = ${vacancyId}`;
    assert.deepEqual(original, { title: "QA", is_hidden: true });
  });

  await t.test("reclassification and hidden vacancies do not replay old alerts", async () => {
    const stale = job("stale", "Mobile QA");
    const { vacancyId } = await write({ ...stale, isRelevant: false, relevanceScore: 34 });
    assert.equal((await write(stale)).action, "updated");
    assert.deepEqual(await recipients(vacancyId), []);
    const hidden = await write(job("hidden", "Accountant"));
    await client`insert into hidden_vacancies(owner_key, vacancy_id) values (${other}, ${hidden.vacancyId})`;
    await write(job("hidden", "QA Lead"));
    assert.deepEqual(await recipients(hidden.vacancyId), [owner]);
  });

  await t.test("a private manually tracked DOU link never becomes a shared provider update", async () => {
    const url = "https://fixture.invalid/dou/same";
    const manual = await write({ ...job("manual-private", "Private"), source: "dou", vacancyUrl: url });
    const remote = await write({ ...job("remote", "QA Lead"), source: "dou", vacancyUrl: url });
    assert.notEqual(remote.vacancyId, manual.vacancyId);
    assert.deepEqual(await recipients(manual.vacancyId), []);
    assert.deepEqual(await recipients(remote.vacancyId), [owner, "excluded"]);
  });

  await t.test("delayed discoveries lead the first page; duplicate and edited imports cannot bump old jobs", async () => {
    const connection = { "@/lib/db": { getDb: () => db }, "@/lib/db/schema": schema };
    const feed = load("server/services/vacancy-query-service.ts", {
      ...connection, "node:crypto": require("node:crypto"),
      "@/features/vacancies/types": load("features/vacancies/types.ts"),
      "@/lib/auth/identity": { resolveOwnerKey: async () => owner },
      "@/server/services/vacancy-access": load("server/services/vacancy-access.ts", connection),
      "@/server/services/vacancy-library-service": { listHiddenVacancyIds: async () => [] },
    });
    // Publication and discovery are opposite. Two discovery dates tie
    // across the page boundary; only id, never last update, resolves that tie.
    const fixtures = [];
    for (let n = 0; n < 13; n++) {
      const role = {
        ...job("late-" + n, "Mobile QA " + n), isRelevant: n !== 8,
        publishedAt: new Date(Date.UTC(2026, 1, n + 1)),
      };
      const { vacancyId } = await write(role);
      const discovery = new Date(Date.UTC(2026, 2, 19 - (n === 10 ? 9 : n)));
      await client`update vacancies set discovered_at = ${discovery.toISOString()} where id = ${vacancyId}`;
      await client`insert into user_vacancies(owner_key, vacancy_id) values (${n === 12 ? other : owner}, ${vacancyId})`;
      fixtures.push({ id: vacancyId, role, discovery });
    }
    const ids = rows => Array.from(rows, r => r.id);
    const expected = fixtures.slice(0, 12).sort((a, b) => b.discovery - a.discovery || a.id.localeCompare(b.id));
    for (const list of [feed.listVacancySummaries, feed.listVacancies]) {
      const filters = { source: "djinni", search: "Mobile QA", sort: "discovered", limit: 10, onlyRelevant: false };
      assert.deepEqual(ids(await list(filters)), ids(expected.slice(0, 10)));
      assert.deepEqual(ids(await list({ ...filters, offset: 10 })), ids(expected.slice(10)));
      assert.deepEqual(ids(await list({ ...filters, hiddenVacancyIds: [expected[0].id] })), ids(expected.slice(1, 11)));
      assert.deepEqual(ids(await list({ ...filters, onlyRelevant: true })), ids(expected.filter(f => f.role.isRelevant).slice(0, 10)));
      assert.equal((await list({ ...filters, sort: "newest" }))[0].id, fixtures[11].id);
      assert.equal((await list({ ...filters, sort: "oldest" }))[0].id, fixtures[0].id);
    }
    const stale = fixtures[11];
    assert.equal((await write(stale.role)).action, "duplicate");
    assert.equal((await write({ ...stale.role, publishedAt: new Date("2026-09-01") })).action, "updated");
    const page = await feed.listVacancySummaries({ sort: "discovered", limit: 12, onlyRelevant: false });
    assert.deepEqual(ids(page), ids(expected));
    assert.equal(page.at(-1).discoveredAt.toISOString(), stale.discovery.toISOString());
  });

  await t.test("a write error leaves a retryable transition; a missing optional inbox still saves the job", async () => {
    const initial = await write(job("retry", "Accountant"));
    const upgrade = job("retry", "QA Team Lead");
    await client`alter table notifications add constraint fixture_error check (title <> 'QA Team Lead')`;
    try {
      await assert.rejects(write(upgrade), error => error.cause?.code === "23514");
      const [row] = await client`select is_relevant from vacancies where id = ${initial.vacancyId}`;
      assert.equal(row.is_relevant, false);
    } finally {
      await client`alter table notifications drop constraint fixture_error`;
    }
    await write(upgrade);
    assert.deepEqual(await recipients(initial.vacancyId), [owner, other]);
    const noInbox = await write(job("missing-inbox", "Accountant"));
    await client`alter table notifications rename to fixture_inbox`;
    try {
      await write(job("missing-inbox", "Mobile QA"));
      const [row] = await client`select is_relevant from vacancies where id = ${noInbox.vacancyId}`;
      assert.equal(row.is_relevant, true);
    } finally {
      await client`alter table fixture_inbox rename to notifications`;
    }
  });
});
