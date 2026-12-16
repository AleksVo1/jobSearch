import type { ApplicationResponseStatus } from "./constants";

export const APPLICATION_TIMEZONE = "Europe/Kyiv";

const kyivDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APPLICATION_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export interface ApplicationMetricItem {
  applicationDate: Date | string;
  responseStatus: ApplicationResponseStatus;
  responseDate?: Date | string | null;
}

export function toKyivDateKey(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) {
    return "";
  }
  return kyivDateFormatter.format(date);
}

function parseDateKeyUtcMs(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Date.UTC(year, (month || 1) - 1, day || 1);
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const shifted = new Date(parseDateKeyUtcMs(dateKey) + deltaDays * 86_400_000);
  return shifted.toISOString().slice(0, 10);
}

export function dateFromKyivKey(dateKey: string): Date {
  return new Date(`${dateKey}T12:00:00.000Z`);
}

export function kyivCalendarDaysBetween(
  startValue: Date | string,
  endValue: Date | string,
): number | null {
  const startKey = toKyivDateKey(startValue);
  const endKey = toKyivDateKey(endValue);
  if (!startKey || !endKey) return null;
  return Math.round((parseDateKeyUtcMs(endKey) - parseDateKeyUtcMs(startKey)) / 86_400_000);
}

export function buildApplicationKpis(items: ApplicationMetricItem[]) {
  const applicationsSent = items.length;
  const eligible = items.filter((item) => item.responseStatus !== "withdrawn");
  const activeApplications = eligible.length;
  const withdrawnCount = applicationsSent - activeApplications;
  const repliesReceived = eligible.filter(
    (item) => item.responseStatus !== "no_response",
  ).length;
  const scheduledInterviews = items.filter(
    (item) => item.responseStatus === "interview_scheduled",
  ).length;
  const offerStatus = items.filter((item) => item.responseStatus === "offer").length;
  const responseRate =
    activeApplications > 0
      ? Math.round((repliesReceived / activeApplications) * 100)
      : null;

  const responseTimes = eligible
    .filter((item) => item.responseStatus !== "no_response" && item.responseDate)
    .map((item) => kyivCalendarDaysBetween(item.applicationDate, item.responseDate!))
    .filter((value): value is number => value !== null && Number.isFinite(value) && value >= 0);

  const averageResponseTime =
    responseTimes.length > 0
      ? Number(
          (
            responseTimes.reduce((sum, value) => sum + value, 0) /
            responseTimes.length
          ).toFixed(1),
        ).toString()
      : null;

  return {
    applicationsSent,
    activeApplications,
    withdrawnCount,
    repliesReceived,
    scheduledInterviews,
    offerStatus,
    responseRate,
    averageResponseTime,
  };
}

export function buildSelectedWeekActivity(
  items: Pick<ApplicationMetricItem, "applicationDate">[],
  weekOffset: number,
  now = new Date(),
) {
  const todayKey = toKyivDateKey(now);
  const todayUtc = new Date(parseDateKeyUtcMs(todayKey));
  const dayOfWeek = todayUtc.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const currentMondayKey = addDaysToDateKey(todayKey, -daysSinceMonday);
  const weekMondayKey = addDaysToDateKey(currentMondayKey, weekOffset * 7);
  const weekSundayKey = addDaysToDateKey(weekMondayKey, 6);

  const countsByKey = new Map<string, number>();
  for (const item of items) {
    const key = toKyivDateKey(item.applicationDate);
    if (!key) continue;
    countsByKey.set(key, (countsByKey.get(key) ?? 0) + 1);
  }

  const days = Array.from({ length: 7 }, (_, index) => {
    const dateKey = addDaysToDateKey(weekMondayKey, index);
    return {
      dateKey,
      day: dateFromKyivKey(dateKey),
      count: countsByKey.get(dateKey) ?? 0,
      isFuture: dateKey > todayKey,
    };
  });

  const visibleEndKey = weekSundayKey > todayKey ? todayKey : weekSundayKey;
  const weekTotal = days
    .filter((item) => !item.isFuture)
    .reduce((sum, item) => sum + item.count, 0);

  return {
    weekStart: dateFromKyivKey(weekMondayKey),
    weekEnd: dateFromKyivKey(visibleEndKey < weekMondayKey ? weekMondayKey : visibleEndKey),
    weekTotal,
    days,
  };
}
