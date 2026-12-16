import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildApplicationKpis,
  buildSelectedWeekActivity,
  kyivCalendarDaysBetween,
  toKyivDateKey,
} from "../src/features/applications/metrics.ts";
import { readFileSync } from "node:fs";
import { formatItDomainLabel } from "../src/features/vacancies/domains.ts";
import { APPLICATION_CHANNELS, applicationChannelLabels } from "../src/features/applications/constants.ts";

test("Kyiv timezone bucketing handles midnight boundaries accurately", () => {
  // 2026-12-14 00:30 Kyiv (UTC+2) == 2026-12-13 22:30Z (Sunday UTC, Monday Kyiv)
  const mondayKyiv = new Date("2026-12-13T22:30:00.000Z");
  assert.equal(toKyivDateKey(mondayKyiv), "2026-12-14");

  const now = new Date("2026-12-16T10:00:00.000Z"); // Wednesday 2026-12-16 in Kyiv
  const activity = buildSelectedWeekActivity(
    [
      { applicationDate: mondayKyiv },
      { applicationDate: new Date("2026-12-15T14:00:00.000Z") },
    ],
    0,
    now,
  );

  assert.equal(activity.days[0].dateKey, "2026-12-14");
  assert.equal(activity.days[0].count, 1); // Monday Kyiv, NOT previous week Sunday!
  assert.equal(activity.days[1].count, 1); // Tuesday Kyiv
  assert.equal(activity.days[2].isFuture, false); // Wednesday
  assert.equal(activity.days[3].isFuture, true); // Thursday
  assert.equal(activity.weekTotal, 2);
});

test("buildApplicationKpis handles withdrawn denominators and Kyiv response calendar days", () => {
  const kpis = buildApplicationKpis([
    {
      // 2026-12-16 01:00 Kyiv == 2026-12-15 23:00Z, response same Kyiv day 12:00Z -> 0 days
      applicationDate: new Date("2026-12-15T23:00:00.000Z"),
      responseStatus: "screening",
      responseDate: new Date("2026-12-16T12:00:00.000Z"),
    },
    {
      applicationDate: new Date("2026-12-10T10:00:00.000Z"),
      responseStatus: "rejected",
      responseDate: new Date("2026-12-13T12:00:00.000Z"), // 3 days
    },
    {
      applicationDate: new Date("2026-12-09T10:00:00.000Z"),
      responseStatus: "no_response",
      responseDate: null,
    },
    {
      applicationDate: new Date("2026-12-08T10:00:00.000Z"),
      responseStatus: "withdrawn",
      responseDate: null,
    },
  ]);

  assert.equal(kyivCalendarDaysBetween("2026-12-15T23:00:00.000Z", "2026-12-16T12:00:00.000Z"), 0);
  assert.equal(kpis.applicationsSent, 4);
  assert.equal(kpis.activeApplications, 3);
  assert.equal(kpis.withdrawnCount, 1);
  assert.equal(kpis.repliesReceived, 2);
  assert.equal(kpis.responseRate, 67); // 2 / 3
  assert.equal(kpis.averageResponseTime, "1.5"); // (0 + 3) / 2
});

test("formatItDomainLabel safely handles null, undefined, and unknown values", () => {
  assert.equal(formatItDomainLabel(null, true, true), "Загальне IT");
  assert.equal(formatItDomainLabel(undefined, false, true), "General IT");
  assert.equal(formatItDomainLabel("", true), "Загальне IT");
  assert.equal(formatItDomainLabel("qa", true, true), "QA");
});

test("ApplicationsPage reads channel labels from server-safe constants module", () => {
  for (const ch of APPLICATION_CHANNELS) {
    assert.ok(Array.isArray(applicationChannelLabels[ch]));
    assert.equal(applicationChannelLabels[ch].length, 2);
  }
  const pageSource = readFileSync(new URL("../src/app/applications/page.tsx", import.meta.url), "utf8");
  assert.ok(!pageSource.includes('from "@/components/applications/application-tracking-fields"'));
  assert.ok(pageSource.includes('from "@/features/applications/constants"'));
});
