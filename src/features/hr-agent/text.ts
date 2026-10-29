const bulletPrefix = /^\s*(?:[-–—•●▪◦*](?:\s*[-–—•●▪◦*])*|\d+[.)])\s+/u;

export function normalizeExperienceBullet(value: string) {
  return value.replace(bulletPrefix, "").trim();
}

export function formatExperienceBullets(values: string[]) {
  return normalizeExperienceText(values.map(normalizeExperienceBullet).filter(Boolean).map(value => `- ${value}`).join("\n"));
}

export function normalizeExperienceText(value: string) {
  return value.split("\n").map(line => bulletPrefix.test(line) ? `- ${normalizeExperienceBullet(line)}` : line).join("\n");
}
