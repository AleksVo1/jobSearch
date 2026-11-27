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

const listHeadings = [
  /(?:Key |Main |Your |Future )?Responsibilities/i,
  /(?:Minimum |Preferred |Technical |Job )?Requirements/i,
  /Qualifications|Your expertise|Necessary skills/i,
  /Nice to have|(?:Would |Will )(?:definitely )?be a plus/i,
  /What (?:you(?:'|’)ll do|we offer)|We offer|In this role, you will|You will be involved into/i,
  /It(?:'|’)s all about you|What(?:'|’)s in it for you|Benefits|Hiring process/i,
  /(?:Майбутні |Основні |Твої )?обов(?:'|’|ʼ)язки|(?:Наші )?вимоги|Необхідні навички/i,
  /У цій ролі ти будеш|Наш метч, якщо ти|Буде плюсом|(?:Що )?ми пропонуємо/i,
  /Турбота та підтримка|Комфортне середовище|Інвестиція у твоє майбутнє|Хайринг процес/i,
  /Care and support|Comfortable environment|Investment in your future/i,
];
const overviewHeadings = /About (?:our |the )?(?:company and project|company|product|project)|Про (?:продукт|компанію|проєкт)|Опис вакансії/i;
const listHeadingNames = listHeadings.map((pattern) => pattern.source).join("|");
const headingNames = `${listHeadingNames}|${overviewHeadings.source}`;
const listHeadingLine = new RegExp(`^(?:${listHeadingNames})[\\t ]*\\*?[:?]?$`, "iu");
const headingLine = new RegExp(`^(?:${headingNames})[\\t ]*\\*?[:?]?$`, "iu");
// A heading without punctuation in a flattened entry needs an upper-case start and a plausible next item.
const inlineHeading = new RegExp(
  `(^|[^\\S\\n])((?:${headingNames})[\\t ]*\\*?)([:?]|(?=[\\t ]+[\\p{Lu}\\d]))(?=[\\t ]|$)`,
  "giu"
);
const bulletLine = /^(?:[•●▪◦]|[-–—*](?=\s))\s*/u;
const listItemOpenings = [
  /(?:(?<!Basic )Experience|Basic Experience|Knowledge|Understanding|Strong understanding|Basic knowledge|Hands-on experience|Proficiency|Familiarity|Expertise) (?:in |of |with |working |using |testing |[A-Z])/,
  /(?:Create|Design|Maintain|Maintaining|Analyze|Work on|Be responsible|Monitor|Run|Own|Conduct|Investigate|Clarification of|Development and|Manual testing|Bug reporting|Support releases|Monitoring of|Automation test results)\b/,
  /(?:Opportunity to|Decent market|Developed corporate culture|Support of personal|Life-balance support|Flexible working format|A competitive salary|Personalized career growth|Professional development tools|Active tech communities|Education reimbursement|Corporate events|Strong soft skills|English intermediate|Upper Intermediate|Excellent Analytical|Highly effective communicator|Comfortable with|Collaborative but)\b/,
  /(?:Досвід|Знання|Навички|Розуміння|Маєш|Володієш|Впевнено|Відповідати|Проводити|Створювати|Досліджувати|Тестуєш|Активно брати|Залучений до|Компенсація|Допомога|Фінансова та|Збереження позиції|Активна участь|Сучасна техніка|Доступ до)\s/,
  /(?:Intro call|Technical interview|Test task|Final interview|Reference check|Інтро-дзвінок|Технічне інтерв’ю|Тестове завдання|Фінальне інтерв’ю|Референс чек|Офер)(?=\s|$)/,
];
const listItemStart = new RegExp(`(?<=\\s)(?=(?:${listItemOpenings.map((pattern) => pattern.source).join("|")}))`, "u");

type DescriptionBlock =
  | { kind: "heading" | "paragraph"; text: string }
  | { kind: "list"; items: string[] };

const sentenceSegmenters = new Map<string, Intl.Segmenter>();

function paragraphs(text: string): string[] {
  if (text.length < 420) return [text];

  const locale = /[а-яіїєґ]/iu.test(text) ? "uk" : "en";
  const segmenter = sentenceSegmenters.get(locale) ?? new Intl.Segmenter(locale, { granularity: "sentence" });
  sentenceSegmenters.set(locale, segmenter);
  const parts: string[] = [];
  let current = "";
  for (const { segment } of segmenter.segment(text)) {
    const sentence = segment.trim();
    if (current.length >= 180 && current.length + sentence.length > 420) {
      parts.push(current);
      current = "";
    }
    current = current ? `${current} ${sentence}` : sentence;
  }
  if (current) parts.push(current);
  return parts;
}

export function formatVacancyDescription(description: string): DescriptionBlock[] {
  const text = vacancyDescriptionToText(description);
  const flattened = !text.includes("\n");
  const lines = flattened
    ? text
      .replace(inlineHeading, (match, prefix: string, heading: string, punctuation: string) => {
        if (!punctuation && !/^\p{Lu}/u.test(heading)) return match;
        return `${prefix}\n${heading.trimEnd()}${punctuation}\n`;
      })
      .replace(/^(\p{L}[^\n:]{0,55}:)[\t ]+(?=\S)/gmu, "$1\n")
    : text;

  const blocks: DescriptionBlock[] = [];
  let inListSection = false;
  const appendItems = (items: string[]) => {
    const last = blocks.at(-1);
    if (last?.kind === "list") last.items.push(...items);
    else blocks.push({ kind: "list", items });
  };

  for (const line of lines.replace(/[^\S\n]+(?=[•●▪◦])/gu, "\n").split("\n")) {
    const value = line.trim();
    if (!value) continue;
    const item = value.replace(bulletLine, "");
    if (item !== value) {
      if (item) appendItems([item]);
    } else if (headingLine.test(value) || /^\p{L}[^:]{0,55}:$/u.test(value)) {
      inListSection = listHeadingLine.test(value);
      blocks.push({ kind: "heading", text: value });
    } else {
      // Infer list boundaries only in recognized list sections and only for old one-line records.
      const items = flattened && inListSection
        ? value.split(/(?<=;)[\t ]+/u).flatMap((part) => part.split(listItemStart)).map((part) => part.trim()).filter(Boolean)
        : [value];
      if (items.length > 1) appendItems(items);
      else {
        for (const paragraph of paragraphs(value)) blocks.push({ kind: "paragraph", text: paragraph });
      }
    }
  }

  return blocks;
}
