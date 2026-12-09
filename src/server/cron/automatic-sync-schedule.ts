const AUTOMATIC_SYNC_HOURS = [9, 12] as const;
export const AUTOMATIC_SYNC_TIMEZONE = "Europe/Kyiv";

export function getAutomaticSyncTimes() {
  return AUTOMATIC_SYNC_HOURS.map((hour) => `${String(hour).padStart(2, "0")}:00`);
}

export function isAutomaticSyncConfigured() {
  return process.env.ENABLE_AUTOMATIC_SYNC === "true";
}

export function isAutomaticSyncWindow(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: AUTOMATIC_SYNC_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "-1");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "-1");

  return minute >= 0 && minute <= 10 && AUTOMATIC_SYNC_HOURS.includes(hour as (typeof AUTOMATIC_SYNC_HOURS)[number]);
}
