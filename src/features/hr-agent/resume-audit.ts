import type { HrUserCase } from "./cases";
import { routeHrSkills, type HrActiveSkill, type HrSeniorityLevel } from "./hr-skills";
import { hrRequirementPriority, type HrSource } from "./recruiting";
import { normalizeExperienceBullet } from "./text";
import type { ResumeBuilderData } from "../resume-builder/types";

export const HR_RESUME_AUDIT_VERSION = "hr-resume-audit-v2";
// A bounded vocabulary, not a universal list of job requirements. Related API
// evidence is exposed separately: API testing never proves a REST specialism.
const vocabulary: [string, string[]][] = [
  // Core Engineering & Web
  ["JavaScript", ["JavaScript", "JS", "ES6"]], ["TypeScript", ["TypeScript", "TS"]],
  ["React", ["React", "React.js", "ReactJS"]], ["Next.js", ["Next.js", "NextJS"]],
  ["Vue", ["Vue", "Vue.js", "Nuxt"]], ["Angular", ["Angular"]], ["HTML", ["HTML", "HTML5"]], ["CSS", ["CSS", "CSS3", "SCSS", "Tailwind", "Tailwind CSS"]],
  ["Node.js", ["Node.js", "NodeJS", "NestJS", "Express"]],
  ["Python", ["Python", "Django", "FastAPI", "Flask"]], ["Java", ["Java", "Spring", "Spring Boot"]],
  ["Go", ["Golang", "Go language"]], ["C# / .NET", ["C#", ".NET", "ASP.NET"]], ["PHP", ["PHP", "Laravel", "Symfony"]], ["Rust", ["Rust"]],
  // APIs & Data
  ["SQL", ["SQL"]], ["PostgreSQL", ["PostgreSQL", "Postgres"]], ["MySQL", ["MySQL"]],
  ["MongoDB", ["MongoDB", "NoSQL"]], ["Redis", ["Redis"]], ["Kafka", ["Kafka", "RabbitMQ"]],
  ["REST", ["REST", "RESTful"]], ["API", ["API", "APIs", "API Testing", "тестування API"]],
  ["GraphQL", ["GraphQL"]], ["gRPC", ["gRPC"]], ["HTTP", ["HTTP", "HTTPS"]], ["JSON", ["JSON"]],
  ["Swagger", ["Swagger", "OpenAPI"]], ["ETL / Data", ["ETL", "ELT", "dbt", "Airflow", "Snowflake", "BigQuery", "Power BI", "Tableau"]],
  // Cloud & DevOps
  ["Docker", ["Docker"]], ["Kubernetes", ["Kubernetes", "K8s"]], ["AWS", ["AWS", "Amazon Web Services"]],
  ["GCP", ["GCP", "Google Cloud"]], ["Azure", ["Azure"]], ["Terraform", ["Terraform", "IaC"]],
  ["Linux", ["Linux", "Bash"]], ["Git", ["Git"]], ["CI/CD", ["CI/CD", "CI / CD", "continuous integration"]],
  ["GitHub Actions", ["GitHub Actions"]], ["GitLab CI", ["GitLab CI"]], ["Jenkins", ["Jenkins"]],
  ["Observability", ["Grafana", "Prometheus", "Datadog", "Sentry", "OpenTelemetry"]],
  // Mobile
  ["Android", ["Android", "Kotlin"]], ["iOS", ["iOS", "Swift"]], ["Flutter", ["Flutter", "Dart"]],
  ["React Native", ["React Native"]], ["Firebase", ["Firebase"]],
  // AI / ML
  ["AI / LLM", ["LLM", "GenAI", "OpenAI", "Gemini", "RAG", "LangChain", "AI testing", "AI-assisted", "MCP", "Machine Learning", "PyTorch"]],
  // Product, BA, Design & Process
  ["Figma", ["Figma", "Design System", "Wireframing", "Prototyping"]],
  ["Product Management", ["Product Roadmap", "Product Discovery", "A/B testing", "Product Metrics", "Backlog"]],
  ["Business Analysis", ["BPMN", "UML", "User Stories", "Requirements Analysis", "Gap Analysis"]],
  ["Scrum", ["Scrum"]], ["Agile", ["Agile", "Kanban"]], ["Jira", ["Jira", "Confluence", "Linear"]],
  // Security & Quality / QA
  ["Security / OWASP", ["OWASP", "OAuth", "JWT", "RBAC", "AppSec", "SOC 2", "GDPR"]],
  ["Postman", ["Postman"]], ["TestRail", ["TestRail"]], ["Xray", ["Xray"]], ["Qase", ["Qase", "Qase.io"]],
  ["Selenium", ["Selenium"]], ["Playwright", ["Playwright"]], ["Cypress", ["Cypress"]], ["Appium", ["Appium"]],
  ["Selenide", ["Selenide"]], ["RestAssured", ["RestAssured", "Rest Assured"]], ["TestNG", ["TestNG"]], ["JUnit", ["JUnit"]], ["Jest / Vitest", ["Jest", "Vitest"]],
  ["JMeter", ["JMeter"]], ["k6", ["k6"]], ["Charles", ["Charles"]],
  ["Regression testing", ["regression testing", "regression tests", "регресійне тестування", "регресійного тестування", "регресійному тестуванні", "регресійні тести"]],
  ["Functional testing", ["functional testing", "functional tests", "функціональне тестування", "функціонального тестування", "функціональні тести"]],
  ["Mobile testing", ["mobile testing", "mobile application testing", "mobile app testing", "тестування мобільних", "мобільне тестування"]],
  ["Test cases", ["test cases", "test case", "test-case", "тест-кейси", "тест-кейсів", "тестові сценарії"]],
  ["Bug reports", ["bug reports", "bug report", "bug reporting", "звітів про помилки", "звіти про помилки", "баг-репорти"]],
  ["Exploratory testing", ["exploratory testing", "дослідницьке тестування", "дослідницького тестування"]],
  ["Smoke testing", ["smoke testing", "smoke tests", "димове тестування"]],
  ["UAT", ["UAT", "user acceptance testing"]],
  ["Accessibility", ["accessibility", "a11y", "WCAG", "доступність"]],
  ["Localization", ["localization", "l10n", "локалізація"]],
];
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function negatedBefore(text: string, offset: number) {
  const before = text.slice(Math.max(0, offset - 70), offset).split(/[.!?;\n]/).at(-1) ?? "";
  return /(?:\b(?:without|no|not|never)\b|(?:^|\s)(?:не|без))\s+(?!(?:only|лише)\b)(?:[\p{L}-]+\s+){0,5}$/iu.test(before);
}
function auditSkillPosition(text: string, skill: string) {
  const aliases = vocabulary.find(([label]) => label === skill)?.[1] ?? [skill];
  let first = Infinity;
  for (const alias of aliases) {
    const expression = new RegExp(`(?:^|[^\\p{L}\\p{N}])(${escape(alias).replace(/\s+/g, "\\s+")})(?=$|[^\\p{L}\\p{N}])`, "giu");
    for (const match of text.matchAll(expression)) {
      const offset = match.index! + match[0].length - match[1].length;
      const after = text.slice(offset + match[1].length, offset + match[1].length + 50);
      if (!negatedBefore(text, offset) && !/^\s+(?:(?:was|is|were)\s+)?(?:not (?:used|required)|не (?:використов|застосов|потріб))\p{L}*/iu.test(after)) { first = Math.min(first, offset); break; }
    }
  }
  return first;
}
export function auditSkillMention(text: string, skill: string) {
  return Number.isFinite(auditSkillPosition(text, skill));
}
export const auditSkills = (text: string) => vocabulary.filter(([label]) => auditSkillMention(text, label)).map(([label]) => label);
export type AuditSection = "intro" | "summary" | "skills" | "experience" | "education" | "other";
export interface AuditLine { line: number; text: string; section: AuditSection; heading: boolean }
export interface AuditBullet { line: number; text: string; action: boolean; tool: boolean; result: boolean; quantified: boolean }
const headingGroups: [AuditSection, string][] = [
  ["summary", "summary|professional summary|profile|professional profile|about|about me|про себе|короткий профіль|професійний профіль|професійне резюме|професійний підсумок"],
  ["skills", "skills|technical skills|core skills|key skills|core competencies|технічні навички|ключові навички|навички|компетенції|технології"],
  ["experience", "experience|work experience|professional experience|employment history|work history|employment|досвід|досвід роботи|професійний досвід|трудовий досвід"],
  ["education", "education|освіта"],
  ["other", "projects|personal projects|certifications|certificates|languages|interests|references|courses|achievements|publications|проєкти|проекти|сертифікати|сертифікації|мови|інтереси|курси|досягнення|публікації"],
];
function heading(text: string): { section: AuditSection; inline: string } | null {
  const clean = text.trim().replace(/^[#*_\s]+|[*_\s]+$/g, "").replace(/[*_`]+(?=\s*[:：])/g, "");
  for (const [section, names] of headingGroups) {
    const match = clean.match(new RegExp(`^(?:${names})(?:\\s*[:：]\\s*(.*)|\\s*)$`, "iu"));
    if (match) return { section, inline: match[1]?.replace(/^[*_`]+\s*/, "").trim() ?? "" };
  }
  return null;
}
const bulletPrefix = /^\s*(?:[-–—•●▪◦*]+|\d+[.)])\s+/u;
const actionPattern = /^(?:(?:I|я)\s+)?(?:used|use|using|delivered|deliver|executed|execute|executing|performed|perform|performing|conducted|conduct|conducting|reviewed|review|reviewing|supported|support|supporting|managed|manage|managing|testing|verifying|validating|designing|creating|developing|implementing|analyzing|analysing|checking|automating|writing|collaborated|collaborating|tested|test|verified|verify|validated|validate|built|build|created|create|developed|develop|implemented|implement|compared|compare|identified|identify|investigated|investigate|documented|document|reported|report|retested|retest|reduced|reduce|automated|automate|designed|design|analy[sz]ed|analy[sz]e|wrote|write|led|lead|improved|improve|maintained|maintain|debugged|debug|prevented|prevent|checked|check|тестува\p{L}*|перевір\p{L}*|створ\p{L}*|розроб\p{L}*|порівн\p{L}*|вияв\p{L}*|дослід\p{L}*|задокумент\p{L}*|опис\p{L}*|автоматиз\p{L}*|зменш\p{L}*|скороти\p{L}*|налагод\p{L}*|побуд\p{L}*|покращ\p{L}*|проаналіз\p{L}*|запобіг\p{L}*)(?=$|[^\p{L}])/iu;
const resultPattern = /\b(?:reduc\w*|improv\w*|prevent\w*|sav\w*|enabled|resolved|matched|caught|before release|before deployment)\b|зменш\p{L}*|скорот\p{L}*|покращ\p{L}*|запобіг\p{L}*|заощад\p{L}*|до релізу|перед релізом|збіг\p{L}*|усун\p{L}*/iu;
const quantifiedPattern = /\d+(?:[.,]\d+)?\s*(?:%|percent\b|відсот\p{L}*|hours?\b|minutes?\b|days?\b|seconds?\b|годин\p{L}*|хвилин\p{L}*|секунд\p{L}*|дн(?:і|ів)|test cases?\b|tests?\b|bugs?\b|defects?\b|тест\p{L}*|дефект\p{L}*)/iu;
export function inspectAuditBullet(text: string, line: number): AuditBullet {
  return { text, line, action: actionPattern.test(text), tool: auditSkills(text).some(skill => !["Regression testing", "Functional testing", "Mobile testing", "Test cases", "Bug reports", "Scrum", "Agile"].includes(skill)), result: [...text.matchAll(new RegExp(resultPattern.source, "giu"))].some(match => !negatedBefore(text, match.index!)), quantified: quantifiedPattern.test(text) };
}
export function parseAuditResume(text: string) {
  const lines: AuditLine[] = [];
  let section: AuditSection = "intro";
  let currentBullet: { line: number; text: string } | null = null;
  const bullets: AuditBullet[] = [];
  const firstJobBullets: AuditBullet[] = [];
  let firstJobEnded = false;
  const flush = () => { if (currentBullet) { const bullet = inspectAuditBullet(currentBullet.text, currentBullet.line); bullets.push(bullet); if (!firstJobEnded) firstJobBullets.push(bullet); } currentBullet = null; };
  for (const [index, raw] of text.replace(/\r\n?/g, "\n").split("\n").entries()) {
    const value = raw.trim();
    if (!value) { flush(); continue; }
    const found = heading(value);
    if (found) { flush(); if (bullets.length) firstJobEnded = true; section = found.section; lines.push({ line: index + 1, text: value, section, heading: true }); if (found.inline) lines.push({ line: index + 1, text: found.inline, section, heading: false }); continue; }
    lines.push({ line: index + 1, text: value, section, heading: false });
    if (section === "experience" && bulletPrefix.test(value)) { flush(); currentBullet = { line: index + 1, text: normalizeExperienceBullet(value) }; }
    else if (section === "experience" && actionPattern.test(value)) { flush(); currentBullet = { line: index + 1, text: value }; }
    else { flush(); if (bullets.length) firstJobEnded = true; }
  }
  flush();
  return { lines, bullets, firstJobBullets, headings: [...new Set(lines.filter(line => line.heading).map(line => line.section))] };
}
export function builderAuditText(data: ResumeBuilderData) {
  return [
    `${data.personalInfo.firstName} ${data.personalInfo.lastName}`.trim(), data.personalInfo.jobTitle,
    [data.personalInfo.email, data.personalInfo.phone, data.personalInfo.location].filter(Boolean).join(" | "),
    ...(data.summary.trim() ? ["Professional Summary", data.summary] : []),
    ...(Object.values(data.skills).flat().some(value => value.trim()) ? ["Skills", Object.values(data.skills).flat().join(", ")] : []),
    ...(data.workExperience.length ? ["Work Experience"] : []),
    ...data.workExperience.flatMap(job => [job.position, job.company, `${job.startDate} – ${job.isCurrent ? "Present" : job.endDate}`, ...job.bullets.map(value => `- ${normalizeExperienceBullet(value)}`)]),
    ...(data.education.length ? ["Education"] : []), ...data.education.flatMap(item => [item.institution, item.degree, `${item.startYear} – ${item.endYear}`]),
    ...(data.projects.length ? ["Projects"] : []), ...data.projects.flatMap(item => [`${item.name}: ${item.description}`, ...item.technologies]), ...(data.languages.length ? ["Languages"] : []), ...data.languages.map(item => `${item.language}: ${item.level}`),
  ].filter(Boolean).join("\n");
}
export interface HrResumeAudit {
  version: string; generatedAt: string; inputHash: string; language: "uk" | "en";
  resume: { id: string; title: string; source: "uploaded" | "builder"; updatedAt: string | null };
  vacancy: { id: string | null; title: string };
  skills: { skill: string; priority: "must" | "secondary" | "nice"; status: "experience" | "skills_only" | "mentioned" | "related" | "not_found" | "unresolved"; jobEvidence: string; resumeEvidence: string | null; caseSuggestions: { id: string; title: string; action: string; result: string }[] }[];
  top: { targetTitle: string | null; titleFound: boolean | null; yearsEvidence: string | null; summary: string; summaryInWindow: boolean; preview: string[]; prioritySkills: { skill: string; inSummary: boolean }[]; firstBullets: { text: string; skills: string[] }[] };
  impact: { total: number; complete: number; quantified: number; ratio: number | null; bullets: AuditBullet[] };
  parser: { mode: "extracted_text" | "builder_structure"; headings: AuditSection[]; missingHeadings: AuditSection[]; suspiciousLines: { line: number; text: string }[]; corruptedCharacters: number; dateFormats: string[]; preview: string };
  activeSkills?: HrActiveSkill[];
  detectedSeniority?: HrSeniorityLevel;
  warnings: ("limited_vocabulary" | "unknown_sections" | "no_bullets" | "builder_layout" | "text_layout" | "case_bank_unavailable" | "case_bank_limit")[];
}
export function buildHrResumeAudit(input: { text: string; builderData?: ResumeBuilderData | null; language: "uk" | "en"; resume: HrResumeAudit["resume"]; vacancy: HrResumeAudit["vacancy"]; description: string; cases: HrUserCase[]; inputHash: string }): HrResumeAudit {
  const parsed = parseAuditResume(input.text);
  const jobSources: HrSource[] = input.description.split(/\r?\n/).map((text, i) => ({ id: `job_${i}`, text: text.trim() })).filter(item => item.text);
  const jobSkills = [...new Set(jobSources.flatMap(source => auditSkills(source.text).sort((a, b) => auditSkillPosition(source.text, a) - auditSkillPosition(source.text, b))))];
  const summaryLines = parsed.lines.filter(line => line.section === "summary" && !line.heading);
  const summary = summaryLines.map(line => line.text).join("\n");
  const content = parsed.lines.filter(line => !line.heading);
  const experience = input.builderData ? input.builderData.workExperience.flatMap(job => job.bullets.map(text => ({ text: normalizeExperienceBullet(text) }))) : parsed.bullets;
  const skills = jobSkills.map(skill => {
    const sources = jobSources.filter(item => auditSkillMention(item.text, skill));
    const source = sources.find(item => hrRequirementPriority(item.id, jobSources, "must") === "must") ?? sources.find(item => hrRequirementPriority(item.id, jobSources, "must") === "secondary") ?? sources[0];
    const proof = experience.find(item => auditSkillMention(item.text, skill) && actionPattern.test(item.text));
    const mention = content.find(item => auditSkillMention(item.text, skill));
    const skillList = content.find(item => item.section === "skills" && auditSkillMention(item.text, skill));
    const related = skill === "REST" ? content.find(item => auditSkillMention(item.text, "API")) : null;
    const status = proof ? "experience" : skillList && (input.builderData || parsed.bullets.length > 0) ? "skills_only" : mention ? "mentioned" : related ? "related" : (input.builderData || parsed.headings.includes("experience") && parsed.headings.includes("skills")) ? "not_found" : "unresolved";
    return { skill, priority: hrRequirementPriority(source.id, jobSources, "must"), status, jobEvidence: source.text, resumeEvidence: proof?.text ?? mention?.text ?? related?.text ?? null,
      caseSuggestions: input.cases.filter(item => auditSkillMention(item.action, skill) && actionPattern.test(item.action)).slice(0, 2).map(item => ({ id: item.id, title: item.title, action: item.action, result: item.result })) } satisfies HrResumeAudit["skills"][number];
  });
  const priority = [...skills].sort((a, b) => ({ must: 0, secondary: 1, nice: 2 }[a.priority] - { must: 0, secondary: 1, nice: 2 }[b.priority])).slice(0, 3);
  const preview = input.text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).slice(0, 15);
  const topEnd = parsed.lines.filter((line, index, lines) => index === 0 || lines[index - 1].line !== line.line).slice(0, 15).at(-1)?.line ?? 0;
  const topLines = parsed.lines.filter(line => line.line <= topEnd);
  const title = input.vacancy.title.replace(/\([^)]*\)/g, "").trim();
  const normalized = (text: string) => text.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const validTitle = title.length > 2 && !/^(?:requirements|responsibilities|job description|вимоги|обов['’]язки|опис вакансії)\s*:?$/iu.test(title);
  const allBullets = input.builderData ? input.builderData.workExperience.flatMap(job => job.bullets.filter(text => text.trim()).map(text => inspectAuditBullet(normalizeExperienceBullet(text), 0))) : parsed.bullets;
  const complete = allBullets.filter(item => item.action && item.tool && item.result).length;
  const quantified = allBullets.filter(item => item.action && item.tool && item.result && item.quantified).length;
  const firstBullets = input.builderData ? (input.builderData.workExperience[0]?.bullets ?? []).filter(text => text.trim()).slice(0, 3).map(normalizeExperienceBullet) : parsed.firstJobBullets.slice(0, 3).map(item => item.text);
  const dateText = parsed.lines.filter(item => item.section === "experience").map(item => item.text).join("\n");
  const dateFormats = [ /\b(?:0?[1-9]|1[0-2])[/.](?:19|20)\d{2}\b/.test(dateText) && "MM/YYYY", /\b(?:19|20)\d{2}-(?:0[1-9]|1[0-2])\b/.test(dateText) && "YYYY-MM", /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(?:19|20)\d{2}\b/i.test(dateText) && "Month YYYY", /(?:січ\p{L}*|лют\p{L}*|берез\p{L}*|квіт\p{L}*|трав\p{L}*|черв\p{L}*|лип\p{L}*|серп\p{L}*|верес\p{L}*|жовт\p{L}*|листопад\p{L}*|груд\p{L}*)\s+(?:19|20)\d{2}/iu.test(dateText) && "Місяць YYYY" ].filter((value): value is string => !!value);
  const withoutFullDates = dateText.replace(/\b(?:0?[1-9]|1[0-2])[/.](?:19|20)\d{2}\b|\b(?:19|20)\d{2}-(?:0[1-9]|1[0-2])\b|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|січ\p{L}*|лют\p{L}*|берез\p{L}*|квіт\p{L}*|трав\p{L}*|черв\p{L}*|лип\p{L}*|серп\p{L}*|верес\p{L}*|жовт\p{L}*|листопад\p{L}*|груд\p{L}*)\s+(?:19|20)\d{2}/giu, "");
  if (/\b(?:19|20)\d{2}\b/.test(withoutFullDates)) dateFormats.push("YYYY");
  const routedSkills = routeHrSkills({ text: `${input.vacancy.title}\n${input.description}`, workflow: "resume_audit", language: input.language });
  return { version: HR_RESUME_AUDIT_VERSION, generatedAt: new Date().toISOString(), inputHash: input.inputHash, language: input.language, resume: input.resume, vacancy: input.vacancy, activeSkills: routedSkills.activeSkills, detectedSeniority: routedSkills.seniority,
    skills, top: { targetTitle: validTitle ? title : null, titleFound: validTitle && summary ? (` ${normalized(summary)} `).includes(` ${normalized(title)} `) : null, yearsEvidence: summary.match(/\d+(?:[.,]\d+)?\s*\+?\s*(?:years?(?: of experience)?|рок(?:ів|и|у)?(?: досвіду)?)/iu)?.[0] ?? null, summary, summaryInWindow: summaryLines.length > 0 && summaryLines.some(line => topLines.some(top => top.line === line.line)), preview, prioritySkills: priority.map(item => ({ skill: item.skill, inSummary: auditSkillMention(summary, item.skill) })), firstBullets: firstBullets.map(text => ({ text, skills: priority.filter(item => auditSkillMention(text, item.skill)).map(item => item.skill) })) },
    impact: { total: allBullets.length, complete, quantified, ratio: allBullets.length ? Math.round(quantified / allBullets.length * 100) : null, bullets: allBullets },
    parser: { mode: input.builderData ? "builder_structure" : "extracted_text", headings: parsed.headings, missingHeadings: (["summary", "experience", "skills", "education"] as AuditSection[]).filter(name => !parsed.headings.includes(name)), suspiciousLines: input.builderData ? [] : input.text.split(/\r?\n/).flatMap((text, i) => /\S(?:\t+| {4,})\S/.test(text) ? [{ line: i + 1, text }] : []).slice(0, 10), corruptedCharacters: (input.text.match(/\uFFFD|[\u0000-\u0008\u000B\u000E-\u001F]/g) ?? []).length, dateFormats, preview: input.text },
    warnings: ["limited_vocabulary", ...(input.builderData || parsed.headings.includes("experience") && parsed.headings.includes("skills") ? [] : ["unknown_sections" as const]), ...(allBullets.length ? [] : ["no_bullets" as const]), input.builderData ? "builder_layout" : "text_layout"],
  };
}
