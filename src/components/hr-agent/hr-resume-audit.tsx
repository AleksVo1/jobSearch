"use client";

import { useRef, useState } from "react";
import {
  ArrowRightIcon, BriefcaseBusinessIcon, ChevronDownIcon, ChevronRightIcon, CircleCheckIcon, CircleDotIcon,
  CircleHelpIcon, CircleMinusIcon, CopyIcon, FilePenLineIcon, FileTextIcon, LightbulbIcon, PenLineIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/components/providers/language-provider";
import { letterStarter, skillName, type Finding, type HrScreen, type Proof } from "@/features/hr-agent/review-flow";
import type { HrResumeAudit, AuditSection } from "@/features/hr-agent/resume-audit";
import type { HrAgentLanguage } from "@/features/hr-agent/i18n";
import styles from "./review.module.css";

const status = {
  example: [CircleCheckIcon, "Приклад у тексті", "Example in text"],
  mention: [CircleDotIcon, "Лише згадка", "Mention only"],
  clarify: [CircleHelpIcon, "Варто уточнити", "Needs review"],
  missing: [CircleMinusIcon, "У резюме не знайдено", "Not found in resume"],
  negative: [CircleMinusIcon, "Не підтверджено", "Not supported"],
} as const;

const guidance: Record<Finding, [string, string]> = {
  example: ["У пункті досвіду є дія та згадка навички. Звірте свій внесок, рівень і тривалість із вимогою.", "A work example mentions this skill. Check your own contribution, proficiency and duration against the requirement."],
  mention: ["Сама назва не показує, як ви це робили. Якщо маєте приклад, опишіть завдання, свою дію та результат.", "A name alone doesn’t show how you used the skill. Add a real example of the task, your action and the outcome."],
  clarify: ["З цього тексту неясно, чи саме ви виконували потрібне завдання. Звірте формулювання з оригіналом.", "The text doesn’t establish that you personally did this work. Check the wording against the original."],
  missing: ["Не знайшли згадки в розпізнаному тексті. Перевірте оригінал. Це не означає, що у вас немає досвіду.", "We found no mention in the extracted text. Check the original. This doesn’t mean you lack the experience."],
  negative: ["У цьому реченні прямо заперечено використання навички. Не подавайте його як доказ досвіду.", "This sentence explicitly says the skill wasn’t used. Don’t present it as evidence of experience."],
};

function Requirement({ proof, casesCurrent, open }: { proof: Proof; casesCurrent: boolean; open: (tool: HrScreen) => void }) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => language === "uk" ? uk : en;
  const { item, finding, quote } = proof;
  const [Icon, uk, en] = status[finding];
  return <details data-hr-evidence={item.skill} data-finding={finding}>
    <summary className={styles.row}>
      <span className="min-w-0 flex-1 font-semibold">{skillName(item.skill, language)}
        <span className={styles.caption}>{item.priority === "must" ? t("Обов’язково", "Required")
          : item.priority === "nice" ? t("Перевага", "Nice to have") : t("Додатково", "Secondary")}</span>
      </span>
      <span className={styles.tag} data-kind={finding}><Icon size={14} aria-hidden />{t(uk, en)}</span>
      <ChevronDownIcon className={styles.chevron} aria-hidden size={15} />
    </summary>
    <div className={styles.quotes}>
      <div className={styles.quote}><span className={styles.label}><BriefcaseBusinessIcon aria-hidden size={16} />{t("У вакансії", "In the job description")}</span>
        <blockquote>{item.jobEvidence}</blockquote>
      </div>
      <div className={styles.quote}><span className={styles.label}><FileTextIcon aria-hidden size={16} />{t("У резюме", "In your resume")}</span>
        {quote ? <blockquote>{quote}</blockquote> : <p>{t("Точної цитати не знайдено.", "No exact quote found.")}</p>}
      </div>
    </div>
    <p className={styles.hint}>{item.status === "related" && item.skill === "REST"
      ? t("Згадка про API не підтверджує роботу саме з REST. Якщо тестували REST API, додайте приклад.", "The resume mentions API testing, not necessarily REST. If you tested a REST API, add an example.")
      : t(...guidance[finding])}</p>
    {casesCurrent && item.caseSuggestions.length > 0 && <details className="mb-3">
      <summary className={styles.link}>{t("Пов’язані кейси для перевірки", "Related cases to review")} <ChevronDownIcon aria-hidden className={styles.chevron} size={14} /></summary>
      {item.caseSuggestions.map(story => <div key={story.id} className={styles.paper}>
        <strong>{story.title}</strong><p>{story.action}</p><p>{story.result}</p>
      </div>)}
    </details>}
    <button className={styles.link} onClick={() => open("cases")}>{t("Відкрити банк кейсів", "Open case bank")} <ChevronRightIcon aria-hidden size={16} /></button>
  </details>;
}

export function HrEvidence({ rows, casesCurrent, open, recheck, loading }: {
  rows: Proof[]; casesCurrent: boolean; open: (tool: HrScreen) => void; recheck: () => void; loading: boolean;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => language === "uk" ? uk : en;
  const example = rows.find(row => row.finding === "example");
  return <div data-testid="resume-evidence-audit">
    <h2 className={styles.heading}>{t("Вимоги вакансії", "Job requirements")}</h2>
    {rows.length ? <>
      <p className={styles.caption}>{t("Відкрийте рядок, щоб звірити цитати. Показано лише розпізнані навички.", "Open a row to compare quotes. Only recognized skills are shown.")}</p>
      <div className={styles.evidence}>{rows.map(proof => <Requirement key={proof.item.skill} proof={proof} casesCurrent={casesCurrent} open={open} />)}</div>
    </> : <p className={styles.hint}>{t("У тексті не знайшлося навичок із нашого словника. Звірте вимоги вручну. Це не оцінка вашої кваліфікації.", "We didn’t recognize any skills from our vocabulary. Check the requirements manually. This isn’t a judgment of your qualifications.")}</p>}
    {!casesCurrent && <div className={styles.paper}>{t("Кейси змінилися. Оновіть перевірку для нових підказок.", "Your cases changed. Refresh the review for updated suggestions.")}
      <button className={styles.link} disabled={loading} onClick={recheck}>{t("Оновити перевірку", "Refresh review")}</button>
    </div>}
    {rows.length > 0 && <p className={styles.hint}><LightbulbIcon size={17} aria-hidden />
      {example ? t("Для листа виберіть приклад на тему «" + skillName(example.item.skill, language) + "». Поясніть, що ви зробили й який був результат.", "Use one example of your work with " + example.item.skill + " in the letter. Explain what you did and what changed.")
        : t("Перевірте вимоги перед відгуком. У листі залиште лише досвід, який можете пояснити.", "Review the requirements before applying. Include only experience you can explain in your own words.")}
    </p>}
    <div className={styles.actions}>
      <button className={styles.primary} data-hr-action="letter" onClick={() => open("letter")}>{t("Підготувати лист", "Draft a cover letter")} <ArrowRightIcon aria-hidden size={18} /></button>
      <button className={styles.secondary} data-hr-action="tailor" onClick={() => open("tailor")}>{t("Адаптувати резюме", "Tailor resume")} <FilePenLineIcon aria-hidden size={18} /></button>
    </div>
    <div className={styles.stack}>
      <button className={styles.link} data-hr-action="practice" onClick={() => open("practice")}>{t("Підготовка до співбесіди", "Interview practice")} <ChevronRightIcon aria-hidden size={15} /></button>
      <button className={styles.link} data-hr-action="question" onClick={() => open("question")}>{t("Запитання роботодавця", "Employer’s question")} <ChevronRightIcon aria-hidden size={15} /></button>
      <button className={styles.link} data-hr-action="submission" onClick={() => open("submission")}>{t("Записати відгук у трекер", "Record an application")} <ChevronRightIcon aria-hidden size={15} /></button>
    </div>
  </div>;
}

export function HrLetter({ rows, title, draftLanguage, changeLanguage, draft, edit, record }: {
  rows: Proof[]; title?: string; draftLanguage: HrAgentLanguage; changeLanguage: (language: HrAgentLanguage) => void;
  draft?: string; edit: (text: string) => void; record: () => void;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => language === "uk" ? uk : en;
  const { text, proof } = letterStarter(title, rows, draftLanguage);
  const value = draft ?? text;
  const editor = useRef<HTMLTextAreaElement>(null);
  const [copy, setCopy] = useState<"pending" | "ok" | "error" | null>(null);
  async function copyLetter() {
    setCopy("pending");
    try {
      await navigator.clipboard.writeText(value);
      setCopy("ok");
    } catch {
      setCopy("error");
      editor.current?.focus();
      editor.current?.select();
    }
  }
  return <section className={styles.letter}>
    <div className={styles.stack}>
      <span className={styles.tag} data-kind="mention"><PenLineIcon aria-hidden size={14} />{t("Чернетка · не надіслано", "Draft · not sent")}</span>
      <div className={styles.language}>
        <span className={styles.caption} id="letter-language">{t("Мова листа", "Letter language")}</span>
        <div className={styles.segment} role="group" aria-labelledby="letter-language">
          {(["uk","en"] as const).map(code => <button key={code} type="button" className={styles.choice} aria-pressed={draftLanguage === code}
            disabled={copy === "pending"} onClick={() => { changeLanguage(code); setCopy(null); }}>{code === "uk" ? "UA" : "EN"}</button>)}
        </div>
      </div>
    </div>
    <label className={styles.field}>{t("Текст листа", "Cover letter")}
      <textarea ref={editor} data-hr-letter lang={draftLanguage} rows={10} value={value} readOnly={copy === "pending"}
        onChange={event => { edit(event.currentTarget.value); setCopy(null); }} />
    </label>
    <p className={styles.caption}>{t("Перевірте текст і додайте конкретний приклад. Правки залишаться на цій сторінці до виходу або перезавантаження.", "Review the draft and add a specific example. Edits stay on this page until you leave or reload.")}</p>
    {proof && <details><summary className={styles.link}>{t("Приклад із резюме для листа", "Resume example to consider")} <ChevronDownIcon aria-hidden size={15} className={styles.chevron} /></summary>
      <blockquote className={styles.paper}>{proof.quote}</blockquote>
    </details>}
    {copy === "ok" && <p role="status" className={styles.success}>{t("Лист скопійовано. Відгук не надіслано.", "Letter copied. No application was sent.")}</p>}
    {copy === "error" && <p role="alert" className={styles.error}>{t("Скопіюйте виділений текст вручну.", "Copy the selected text manually.")}</p>}
    <div className={styles.bottom}>
      <button data-hr-action="copy" type="button" className={styles.primary} disabled={!value.trim() || copy === "pending"} onClick={copyLetter}>
        {t("Копіювати лист", "Copy letter")} <CopyIcon aria-hidden size={17} />
      </button>
      <button className={styles.link} data-hr-action="submission" onClick={record}>{t("Записати відгук у трекер", "Record an application")} <ChevronRightIcon aria-hidden size={15} /></button>
    </div>
  </section>;
}

const warnings: Record<HrResumeAudit["warnings"][number], [string, string]> = {
  limited_vocabulary: ["Перевіряємо розпізнані технічні навички зі словника. Це не повний список вимог вакансії та не рішення ATS.", "Checks recognized technical skills from a vocabulary. This is not the full set of job requirements or an ATS decision."],
  unknown_sections: ["Частину секцій не розпізнано. Невизначені результати потребують ручної перевірки тексту нижче.", "Some sections were not recognized. Unresolved findings need a manual check of the text below."],
  no_bullets: ["Пункти досвіду не розпізнано. Метрики структури не розраховано: це не нульова якість резюме.", "Experience bullets were not recognized. Structure metrics are unavailable; this does not mean zero resume quality."],
  builder_layout: ["Джерело — поля вибраної версії конструктора. Порядок у прев’ю умовний; вигляд та витягування експортованого PDF тут не перевіряються.", "Uses fields from the selected builder version. Preview order is approximate; the layout and extraction of the exported PDF are not checked here."],
  text_layout: ["Аналізуємо вже витягнутий текст PDF. Не бачимо реальної верхньої третини сторінки й не відтворюємо парсер конкретної ATS.", "Analyzes already extracted PDF text. This cannot see the actual top third of a page or reproduce a specific ATS parser."],
  case_bank_unavailable: ["Банк кейсів недоступний. Аудит виконано, але факти для доповнення пунктів не підібрано.", "The case bank is unavailable. The audit ran, but supporting case facts could not be selected."],
  case_bank_limit: ["Для підбору фактів переглянуто до 200 останніх кейсів.", "Up to 200 recent cases were checked for supporting facts."],
};
const sections: Record<AuditSection, [string, string]> = { intro: ["Вступ", "Introduction"], summary: ["Про себе", "Summary"], experience: ["Досвід роботи", "Experience"], skills: ["Навички", "Skills"], education: ["Освіта", "Education"], other: ["Інше", "Other"] };
function Quote({ label, text }: { label: string; text: string }) {
  return <blockquote className="mt-2 whitespace-pre-wrap border-l-2 border-border pl-3 text-xs leading-6 text-muted-foreground [overflow-wrap:anywhere]"><span className="font-semibold">{label}: </span>{text}</blockquote>;
}
export function HrAuditDetails({ audit }: { audit: HrResumeAudit }) {
  const language = audit.language;
  const t = (uk: string, en: string) => language === "en" ? en : uk;
  return <div className="space-y-4">
      <p className="text-xs leading-6 text-muted-foreground">{audit.resume.title} · {audit.vacancy.title} · {new Date(audit.generatedAt).toLocaleString(language === "uk" ? "uk-UA" : "en-GB")}</p>
      {!!audit.activeSkills?.length && <div className="rounded-xl border border-border bg-card p-3"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Що враховано під час перевірки", "Review criteria")}{audit.detectedSeniority && audit.detectedSeniority !== "unspecified" ? ` · ${audit.detectedSeniority.replace("_", "/")}` : ""}</p><div className="mt-2 flex flex-wrap gap-2">{audit.activeSkills.map(skill => <span key={skill.id} title={skill.reason} className="rounded-md border border-info-foreground/25 bg-info px-2.5 py-1 text-xs font-medium text-info-foreground">{skill.title}</span>)}</div></div>}
      <Card><CardHeader><CardTitle><h2>{t("Початок резюме та перші пункти", "Resume opening and first bullets")}</h2></CardTitle></CardHeader><CardContent className="space-y-4">
        <p className="max-w-prose text-xs leading-6 text-muted-foreground">{t("Перші 15 непорожніх рядків — умовне вікно читання, не геометрична верхня третина сторінки. Три навички обираються за явною обов’язковістю та порядком згадок, а не за прихованими оцінками роботодавця.", "The first 15 nonempty lines are an approximate reading window, not the physical top third of a page. Three skills are selected by explicit requirement priority and mention order, not hidden employer ratings.")}</p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-6"><li>{t("Назва цільової ролі у профілі", "Target title in summary")}: {audit.top.titleFound === null ? t("недостатньо даних", "insufficient data") : audit.top.titleFound ? t("знайдено", "found") : t("точного формулювання не знайдено — перевірте зміст без зміни фактичного грейду", "exact wording not found — check the meaning while preserving actual seniority")}{audit.top.targetTitle && ` (${audit.top.targetTitle})`}</li><li>{t("Явно вказаний досвід у роках", "Explicit years of experience")}: {audit.top.yearsEvidence || t("не розпізнано; не підраховуємо роки з дат", "not recognized; years are not inferred from dates")}</li><li>{t("Блок «Про себе» у перших 15 рядках", "Summary in the first 15 lines")}: {audit.top.summaryInWindow ? t("так", "yes") : t("не знайдено", "not found")}</li>{audit.top.prioritySkills.map(item => <li key={item.skill}>{skillName(item.skill, language)}: {item.inSummary ? t("згадано у профілі", "mentioned in summary") : t("не згадано у профілі", "not mentioned in summary")}</li>)}</ul>
        {audit.top.summary && <Quote label={t("Поточний профіль", "Current summary")} text={audit.top.summary} />}
        <h3 className="text-sm font-semibold">{t("Перші розпізнані пункти досвіду — до трьох", "First recognized experience bullets — up to three")}</h3><p className="text-xs leading-6 text-muted-foreground">{t("Перевірте, що ці пункти належать найновішому місцю роботи. Порівняйте пункти з потребами команди в детальному аналізі з ШІ; відсутність ключового слова не доводить нерелевантність задачі.", "Check that these bullets belong to your most recent job. Compare bullets with the team needs in the in-depth AI analysis; a missing keyword does not prove irrelevance.")}</p>{!audit.top.firstBullets.length && <p className="text-sm">{t("Пункти не розпізнано.", "No bullets recognized.")}</p>}{audit.top.firstBullets.map((item, i) => <div key={i} className="rounded-xl bg-muted p-3"><p className="text-sm leading-6 [overflow-wrap:anywhere]">{item.text}</p><p className="mt-2 text-xs text-muted-foreground">{t("Згадки обраних навичок", "Selected skill mentions")}: {item.skills.map(skill => skillName(skill, language)).join(", ") || t("не знайдено", "none found")}</p></div>)}
        <details className="rounded-xl border p-3"><summary className="cursor-pointer text-sm font-medium">{t("Показати перші 15 рядків", "Show first 15 lines")}</summary><pre className="mt-3 whitespace-pre-wrap text-xs leading-6 [overflow-wrap:anywhere]">{audit.top.preview.join("\n")}</pre></details>
      </CardContent></Card>
      <Card><CardHeader><CardTitle><h2>{t("Дія, інструмент і результат", "Action, tool and outcome")}</h2></CardTitle></CardHeader><CardContent className="space-y-4">
        <p className="text-sm leading-6">{audit.impact.ratio === null ? t("Недостатньо розпізнаних пунктів для підрахунку.", "Not enough recognized bullets to calculate this.") : t(`${audit.impact.quantified} із ${audit.impact.total} пунктів (${audit.impact.ratio}%) містять розпізнані дію, інструмент, результат і вимірювання.`, `${audit.impact.quantified} of ${audit.impact.total} bullets (${audit.impact.ratio}%) contain a recognized action, tool, outcome and measurement.`)}</p><p className="text-xs leading-6 text-muted-foreground">{t(`Дія + інструмент + якісний результат: ${audit.impact.complete} пунктів. Це евристика тексту, не оцінка вашої роботи. Дати, версії та коди помилок не вважаємо метриками. Не вигадуйте цифр: якісний результат теж корисний.`, `Action + tool + qualitative outcome: ${audit.impact.complete} bullets. This is a text heuristic, not a rating of your work. Dates, versions and error codes are not counted as metrics. Do not invent numbers; qualitative outcomes are useful too.`)}</p>
        <details className="rounded-xl border p-3"><summary className="cursor-pointer text-sm font-medium">{t("Переглянути перевірку кожного пункту", "Review each bullet")}</summary><div className="mt-3 space-y-3">{audit.impact.bullets.map((item, i) => <div key={i} className="rounded-lg bg-muted p-3"><p className="text-sm leading-6 [overflow-wrap:anywhere]">{item.text}</p><p className="mt-2 text-xs leading-6">{[[t("Дія", "Action"), item.action], [t("Інструмент", "Tool"), item.tool], [t("Результат", "Outcome"), item.result], [t("Вимірювання", "Measurement"), item.quantified]].map(([name, found]) => `${name}: ${found ? t("розпізнано", "recognized") : t("не розпізнано", "not recognized")}`).join(" · ")}</p></div>)}</div></details>
      </CardContent></Card>
      <Card><CardHeader><CardTitle><h2>{t("Читабельність простого тексту", "Plain-text readability")}</h2></CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm leading-6">{t("Не розпізнані заголовки", "Unrecognized headings")}: {audit.parser.missingHeadings.map(name => t(...sections[name])).join(", ") || t("усі основні розпізнано", "all main headings recognized")}</p><p className="text-sm leading-6">{t("Розпізнані формати дат у досвіді", "Recognized experience date formats")}: {audit.parser.dateFormats.join(", ") || t("не визначено", "undetermined")}</p><p className="text-xs leading-6 text-muted-foreground">{t("Різні формати дат не означають автоматичний відсів. Перевірте однаковість, зрозумілість і прив’язку дат до компаній.", "Different date formats do not imply automatic rejection. Check consistency, clarity and which company each date belongs to.")}</p><p className="text-sm">{t("Пошкоджені або службові символи", "Replacement or control characters")}: {audit.parser.corruptedCharacters}</p>{!!audit.parser.suspiciousLines.length && <div className="rounded-xl bg-warning p-3"><p className="text-sm font-medium">{t("Перевірте порядок читання: можливі колонки або великі проміжки", "Check reading order: possible columns or large gaps")}</p>{audit.parser.suspiciousLines.map(item => <Quote key={item.line} label={`${t("Рядок", "Line")} ${item.line}`} text={item.text} />)}</div>}<details className="rounded-xl border p-3"><summary className="cursor-pointer text-sm font-medium">{t("Показати весь текст для ручної перевірки", "Show all text for manual review")}</summary><pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap text-xs leading-6 [overflow-wrap:anywhere]">{audit.parser.preview}</pre></details></CardContent></Card>
      {audit.warnings.map(code => <p key={code} className="text-xs leading-6 text-warning-foreground">{t(...warnings[code])}</p>)}
  </div>;
}
