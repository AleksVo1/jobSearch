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
