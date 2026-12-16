export function normalizeDate(
  input: string | number | Date | null | undefined
) {
  if (input === null || input === undefined) {
    return null;
  }

  const date = input instanceof Date ? input : new Date(input);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
}

/** Formats a date for `<input type="datetime-local">` in the user's local timezone. */
export function toDateInputValue(value: Date) {
  if (!Number.isFinite(value.getTime())) {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
  }
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

/** Converts a `date` / `datetime-local` input value to an ISO string. */
export function toIsoDate(value: string) {
  return new Date(value.includes("T") ? value : `${value}T12:00:00.000Z`).toISOString();
}
