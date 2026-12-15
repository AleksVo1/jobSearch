"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowRightIcon, BriefcaseBusinessIcon, ChevronDownIcon, ChevronUpIcon, ClipboardListIcon, FileTextIcon, LoaderCircleIcon, ShieldCheckIcon, type LucideIcon } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import type { HrAgentContext, HrAgentVacancy } from "@/features/hr-agent/types";

import styles from "./review.module.css";

function WrappedSelect({ id, action, label, value, disabled, onChange, display, Icon, children }: {
  id: string; action: string; label: string; value: string; disabled: boolean;
  onChange: (value: string) => void; display: string; Icon: LucideIcon; children: ReactNode;
}) {
  // Keep the native picker and its keyboard support. The visible mirror wraps
  // long company or job titles; it is never a second, focusable control.
  return <div className={styles.field}>
    <label htmlFor={id}>{label}</label>
    <span className={styles.select}>
      <Icon aria-hidden size={19} /><span aria-hidden>{display}</span>
      <select id={id} data-hr-action={action} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
        {children}
      </select>
      <ChevronDownIcon data-slot="native-select-chevron" aria-hidden size={16} />
    </span>
  </div>;
}

function jobLabel(job: HrAgentVacancy) {
  return [job.title, job.companyName].filter(Boolean).join(" · ");
}

export function HrSources({
  context, loading, checking, usingList, changeSource, job, chooseJob, pasted, changeText, selection, changeResume,
  refresh, check, error, stale, missingLink,
}: {
  context: HrAgentContext | null; loading: boolean; checking: boolean; usingList: boolean;
  changeSource: (value: boolean) => void; job?: HrAgentVacancy; chooseJob: (value: string) => void;
  pasted: string; changeText: (value: string) => void; selection: string; changeResume: (value: string) => void;
  refresh: () => void; check: () => void; error: string; stale: boolean; missingLink: boolean;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => language === "uk" ? uk : en;
  const [expanded, setExpanded] = useState(false);
  const resume = context?.resume;
  const pending = checking || loading;
  const sourceName = selection ? t("Обрана чернетка", "Selected draft") : t("Активне резюме", "Active resume");
  const active = t("Активне резюме · автоматичний вибір", "Active resume · automatic selection");
  const choose = t("Оберіть вакансію", "Choose a job");
  return <>
    <div role="group" aria-label={t("Джерело вакансії", "Job source")} className={styles.segment}>
      <button className={styles.choice} data-hr-action="list" aria-pressed={usingList} onClick={() => changeSource(true)}><BriefcaseBusinessIcon aria-hidden size={16} />{t("Зі списку", "From list")}</button>
      <button className={styles.choice} data-hr-action="paste" aria-pressed={!usingList} onClick={() => changeSource(false)}><ClipboardListIcon aria-hidden size={16} />{t("Вставити опис", "Paste description")}</button>
    </div>
    <div className={styles.job}>
      {usingList ? <>
        {missingLink && <p role="status" className={styles.hint}>{t("Вакансія за посиланням недоступна. Виберіть іншу або вставте опис.", "The linked job isn’t available. Choose another job or paste a description.")}</p>}
        <WrappedSelect id="hr-vacancy" action="vacancy" label={t("Вакансія", "Job")} value={job?.id ?? ""} disabled={loading || !context?.vacancies.length}
          onChange={chooseJob} display={job ? jobLabel(job) : loading ? t("Завантаження…", "Loading…") : choose} Icon={BriefcaseBusinessIcon}>
          <option value="">{choose}</option>
          {context?.vacancies.map(item => <option key={item.id} value={item.id}>{jobLabel(item)}</option>)}
        </WrappedSelect>
        {job ? <details key={job.id}>
          <summary className={styles.link}>{t("Переглянути опис", "View job description")} <ChevronDownIcon aria-hidden size={15} className={styles.chevron} /></summary>
          <div className={styles.paper}>{job.description || t("Опису немає. Вставте повний текст.", "No job description. Paste the full text.")}</div>
          <Link className={styles.link} prefetch={false} href={"/vacancies/" + encodeURIComponent(job.id)}>{t("Відкрити вакансію", "Open job details")} <ArrowRightIcon size={15} aria-hidden /></Link>
        </details> : <div className={styles.stack}>
          {!!context && !context.vacancies.length && <p className={styles.caption}>{t("Список порожній. Вставте опис вакансії.", "Your list is empty. Paste a job description.")}</p>}
          {context && context.vacancies.length >= 100 && <p className={styles.caption}>{t("Не всі вакансії є у вибірці. Відкрийте потрібну зі стрічки.", "The list is a sample. Open other jobs from the feed.")}</p>}
          <Link prefetch={false} className={styles.link} href="/vacancies">{t("Перейти до стрічки", "Browse job feed")} <ArrowRightIcon aria-hidden size={15} /></Link>
        </div>}
      </> : <>
        <label className={styles.field}>{t("Повний опис вакансії", "Full job description")}
          <textarea id="hr-description" rows={5} value={pasted} aria-describedby="hr-text-help" aria-invalid={!!error}
            onChange={event => changeText(event.target.value)} placeholder={t("Вставте опис без персональних даних", "Paste the description without personal details")} />
        </label>
        <p className={styles.caption} id="hr-text-help">{t("40–20 000 символів. Самого посилання недостатньо.", "40–20,000 characters. A link alone isn’t enough.")} {pasted.trim().length} / 20 000</p>
      </>}
    </div>
    <div className={styles.file}>
      <span><FileTextIcon aria-hidden size={20} /></span>
      <div>
        <strong>{loading ? t("Завантаження резюме…", "Loading resume…") : resume?.title || t("Резюме не вибрано", "No resume selected")}</strong>
        {resume && <span className={styles.caption}>{sourceName}</span>}
        {!loading && !resume && <Link className={styles.link} prefetch={false} href="/resume">{t("Додати резюме", "Add a resume")}</Link>}
      </div>
      <button className={styles.link} data-hr-action="change-resume" aria-expanded={expanded} aria-controls="hr-resume-source" onClick={() => setExpanded(!expanded)}>
        {expanded ? t("Згорнути", "Close") : t("Змінити", "Change")}
        {expanded ? <ChevronUpIcon aria-hidden size={15} /> : <ChevronDownIcon aria-hidden size={15} />}
      </button>
    </div>
    <div id="hr-resume-source" hidden={!expanded} className={styles.source}>
      <WrappedSelect id="hr-resume" action="resume" label={t("Резюме для перевірки", "Resume to review")} value={selection} disabled={loading}
        onChange={changeResume} display={selection ? context?.builderResumes.find(item => item.id === selection)?.title ?? t("Чернетка", "Draft") : active} Icon={FileTextIcon}>
        <option value="">{active}</option>
        {context?.builderResumes.map(item => <option key={item.id} value={item.id}>{t("Конструктор", "Builder")}: {item.title}</option>)}
      </WrappedSelect>
      {resume && <p className={styles.caption}>{resume.source === "uploaded" ? t("Завантажений файл", "Uploaded file") : t("Конструктор", "Resume builder")}
        {resume.updatedAt && " · " + new Date(resume.updatedAt).toLocaleString(language === "en" ? "en-GB" : "uk-UA")}
      </p>}
      <p className={styles.caption}>{t("Вибір діє лише в HR Агенті. Активне резюме не зміниться.", "This selection only applies in HR Agent. Your active resume won’t change.")}</p>
      <div className={styles.stack}>
        <button data-hr-action="refresh" className={styles.link} onClick={refresh} disabled={pending}>{t("Оновити дані резюме", "Refresh resume data")}</button>
        <Link className={styles.link} prefetch={false} href="/resume">{t("Моє резюме", "My resume")}</Link>
        <Link className={styles.link} prefetch={false} href="/resume-builder">{t("Конструктор", "Resume builder")}</Link>
      </div>
    </div>
    {stale && <p role="status" className={styles.hint}>{t("Джерела змінилися. Перевірте відповідність ще раз.", "The sources changed. Run a new fit check.")}</p>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <div className={styles.bottom}>
      <p className={styles.safety}><ShieldCheckIcon aria-hidden size={16} />{t("Без ШІ й автоматичного відгуку", "No AI or automatic application")}</p>
      <button data-hr-action="check" className={styles.primary} onClick={check} disabled={pending || !context || !resume}>
        {checking ? <><LoaderCircleIcon aria-hidden size={17} className="motion-safe:animate-spin" />{t("Перевіряємо…", "Checking…")}</>
          : <>{t("Перевірити відповідність", "Check fit")} <ArrowRightIcon aria-hidden size={18} /></>}
      </button>
    </div>
  </>;
}
