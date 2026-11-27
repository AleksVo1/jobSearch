const namedEntities: Record<string, string> = {
  amp: "&", apos: "'", bull: "•", gt: ">", hellip: "…", lt: "<",
  mdash: "—", nbsp: " ", ndash: "–", quot: '"', rsquo: "’",
};

export function vacancyDescriptionToText(description: string) {
  return description
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/\s*<li\b[^>]*>\s*/gi, "\n• ")
    .replace(/\s*<br\b[^>]*>\s*/gi, "\n")
    .replace(/\s*<\/?(?:p|div|section|h[1-6]|ul|ol|blockquote)\b[^>]*>\s*/gi, "\n\n")
    .replace(/<\/?[a-z][\w:-]*(?:\s+(?:"[^"]*"|'[^']*'|[^'"<>])*)?\s*\/?>/gi, "")
    .replace(/&(#(?:x[\da-f]+|\d+)|[a-z]+);/gi, (entity, name: string) => {
      if (!name.startsWith("#")) {
        const key = name.toLowerCase();
        return Object.hasOwn(namedEntities, key) ? namedEntities[key] : entity;
      }
      const hex = name[1].toLowerCase() === "x";
      const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code)
        : entity;
    })
    .replace(/[^\S\n]*\n[^\S\n]*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const sectionHeading = /(^|\s)((?:key )?responsibilities|(?:minimum |preferred |technical )?requirements|qualifications|nice to have|what (?:you(?:'|’)ll do|we offer)|benefits|обов(?:'|’|ʼ)язки|вимоги|буде плюсом|ми пропонуємо)(?=\s*:)/giu;
const bulletLine = /^(?:[•●▪◦]|[-–—*](?=\s))\s*/u;

type DescriptionBlock =
  | { kind: "heading" | "paragraph"; text: string }
  | { kind: "list"; items: string[] };

export function formatVacancyDescription(description: string): DescriptionBlock[] {
  const text = vacancyDescriptionToText(description)
    .replace(sectionHeading, "$1\n$2")
    .replace(/^(\p{L}[^\n:]{0,55}:)\s+(?=\S)/gmu, "$1\n")
    .replace(/[^\S\n]+(?=[•●▪◦]\s*)/gu, "\n");
  const blocks: DescriptionBlock[] = [];
  for (const line of text.split("\n")) {
    const value = line.trim();
    if (!value) continue;
    const item = value.replace(bulletLine, "");
    if (item !== value) {
      if (!item) continue;
      const last = blocks.at(-1);
      if (last?.kind === "list") last.items.push(item);
      else blocks.push({ kind: "list", items: [item] });
    } else {
      blocks.push({ kind: /^\p{L}[^:]{0,55}:$/u.test(value) ? "heading" : "paragraph", text: value });
    }
  }
  return blocks;
}
