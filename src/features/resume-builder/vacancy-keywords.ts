import type { ResumeBuilderSkills } from "@/features/resume-builder/types";

export type ResumeSkillGroup = keyof ResumeBuilderSkills;

const groupMatchers: Array<[ResumeSkillGroup, RegExp]> = [
  ["automation", /\b(playwright|selenium|cypress|appium|webdriver|testng|junit|pytest|automation|automated testing)\b/i],
  ["tools", /\b(jira|testrail|postman|swagger|figma|devtools|jmeter|jenkins|gitlab|github actions|browserstack|charles)\b/i],
  ["databases", /\b(sql|mysql|postgres(?:ql)?|mongodb|database|db2|oracle)\b/i],
  ["mobile", /\b(ios|android|mobile|xcode|android studio)\b/i],
  ["web", /\b(web|html|css|javascript|typescript|react|frontend|browser)\b/i],
  ["processes", /\b(agile|scrum|kanban|ci\/?cd|shift.left|test plan|test case|checklist|bug report|sdlc|stlc)\b/i],
  ["testing", /\b(qa|test(?:ing|er)?|regression|smoke|functional|integration|api|performance|accessibility|usability|manual)\b/i],
];

export function normalizeVacancyKeywords(value: string | string[] | undefined) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  const seen = new Set<string>();

  return values
    .map((item) => item.trim().replace(/\s+/g, " "))
    .filter((item) => item.length > 0 && item.length <= 120)
    .filter((item) => {
      const normalized = item.toLocaleLowerCase();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    })
    .slice(0, 12);
}

export function getVacancyKeywordSkillGroup(keyword: string): ResumeSkillGroup {
  return groupMatchers.find(([, matcher]) => matcher.test(keyword))?.[0] ?? "other";
}

export function hasResumeSkill(skills: ResumeBuilderSkills, keyword: string) {
  const normalized = keyword.trim().toLocaleLowerCase();
  return Object.values(skills).flat().some((skill) => skill.trim().toLocaleLowerCase() === normalized);
}
