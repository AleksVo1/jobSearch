"use client";

import { hrFailure } from "./hr-response";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3Icon, BookOpenIcon, ChartNoAxesCombinedIcon, CheckIcon, ChevronDownIcon, ChevronLeftIcon,
  ChevronRightIcon, ContactRoundIcon, FileSearchIcon, LayersIcon, MessagesSquareIcon, PencilLineIcon,
  ScanSearchIcon, SparklesIcon, SquareUserRoundIcon, type LucideIcon,
} from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { NativeSelect } from "@/components/ui/native-select";
import { descriptionError, findings, sameAuditSource, selectionKey, type HrScreen } from "@/features/hr-agent/review-flow";
import type { HrAgentLanguage } from "@/features/hr-agent/i18n";
import type { HrAgentContext } from "@/features/hr-agent/types";
import type { HrResumeAudit } from "@/features/hr-agent/resume-audit";

import { HrReviewArt } from "./hr-review-art";
import { HrSources } from "./hr-sources";
import { HrAuditDetails, HrEvidence, HrLetter } from "./hr-resume-audit";
import styles from "./review.module.css";

const HrPractice = dynamic(() => import("./hr-practice").then(module => module.HrPractice));
const HrRecruitingWorkspace = dynamic(() => import("./hr-recruiting-workspace").then(module => module.HrRecruitingWorkspace));
const HrAdditionalTools = dynamic(() => import("./hr-additional-tools").then(module => module.HrAdditionalTools));

type LanguagePair = [string, string];
const titles: Record<HrScreen, LanguagePair> = {
  job: ["Що підкреслити у відгуку?", "What should I highlight?"],
  review: ["Що видно в резюме", "What your resume shows"],
  letter: ["Супровідний лист", "Cover letter"],
  details: ["Деталі перевірки резюме", "Resume review details"],
  xray: ["Детальний аналіз із ШІ", "In-depth AI analysis"],
  tailor: ["Адаптація резюме", "Resume tailoring"],
  practice: ["Підготовка до співбесіди", "Interview practice"],
  cases: ["Банк кейсів", "Case bank"],
  question: ["Запитання роботодавця", "Employer’s question"],
  submission: ["Записати відгук у трекер", "Record an application"],
  linkedin: ["Профіль LinkedIn", "LinkedIn profile"],
  ats: ["Перевірка ATS", "ATS check"],
  matches: ["Підбір вакансій", "Job matches"],
  outreach: ["Зв’язок із рекрутером", "Recruiter outreach"],
  funnel: ["Статистика відгуків", "Application statistics"],
  pitch: ["Самопрезентація", "Screening pitch"],
};
const otherTools: [HrScreen, LucideIcon][] = [
  ["cases",BookOpenIcon], ["linkedin",ContactRoundIcon], ["ats",FileSearchIcon],
  ["matches",ChartNoAxesCombinedIcon], ["outreach",MessagesSquareIcon], ["funnel",BarChart3Icon],
];
const reviewTools: [HrScreen, LucideIcon][] = [
  ["details",ScanSearchIcon], ["xray",SparklesIcon], ["cases",BookOpenIcon], ["pitch",SquareUserRoundIcon],
];
const isRecruiting = (screen: HrScreen) => ["cases","question","xray","submission","tailor"].includes(screen);
const isAdditional = (screen: HrScreen) => ["linkedin","ats","matches","outreach","pitch","funnel"].includes(screen);

function Progress({ index }: { index: number }) {
  const { language } = useLanguage();
  const stages = language === "uk" ? ["Вакансія", "Перевірка", "Підготовка"] : ["Job", "Review", "Prepare"];
  return <ol className={styles.steps} aria-label={language === "uk" ? "Етапи підготовки" : "Preparation steps"}>
    {stages.map((name, position) => <li key={name}>
      <span className={styles.stage} aria-current={index === position ? "step" : undefined} data-done={index > position || undefined}>
        <b aria-hidden>{position < index ? <CheckIcon size={15} /> : position + 1}</b>{name}
      </span>
    </li>)}
  </ol>;
}

type Review = { audit: HrResumeAudit; scope: string; casesCurrent: boolean };
type ContextState = { key: string; context: HrAgentContext };
type Route = { screen: HrScreen; from: "job" | "review"; action?: HrScreen };

export function HrAgentWorkspace({ initialVacancyId = "", invalidLink = false }: { initialVacancyId?: string; invalidLink?: boolean }) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => language === "uk" ? uk : en;
  const [selectedId, setSelectedId] = useState(initialVacancyId);
  const [linkedId, setLinkedId] = useState(initialVacancyId);
  const [missingLink, setMissingLink] = useState(invalidLink);
  const [usingList, setUsingList] = useState(true);
  const [text, setText] = useState("");
  const [builder, setBuilder] = useState("");
  const [loaded, setLoaded] = useState<ContextState | null>(null);
  const [contextError, setContextError] = useState<{ key: string; message: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<{ scope: string; message: string } | null>(null);
  const [route, setRoute] = useState<Route>({ screen: "job", from: "job" });
  const [submissionVisit, setSubmissionVisit] = useState(0);
  const [recruitingVisited, setRecruitingVisited] = useState(false);
  const [additionalVisited, setAdditionalVisited] = useState(false);
  const [preferredLanguage, setPreferredLanguage] = useState<HrAgentLanguage | null>(null);
  const [questions, setQuestions] = useState(new Map<string, { text: string; caseIds: string[] }>());
  const [drafts, setDrafts] = useState(new Map<string, string>());
  const loadedOnce = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const returnTarget = useRef<string | null>(null);
  const latestCheck = useRef<AbortController | null>(null);
  const session = useRef<{ key: string; request?: AbortController } | null>(null);
  const key = JSON.stringify([language, builder, linkedId]);
  const context = loaded?.key === key ? loaded.context : null;
  const loadingError = contextError?.key === key ? contextError.message : "";
  const loading = refreshing || (!loadingError && !context);
  const resume = context?.resume ?? null;
  const job = usingList ? context?.vacancies.find(item => item.id === selectedId) : undefined;
  const pasted = usingList ? "" : text.trim();
  const pair = useMemo(() => selectionKey(resume, job, pasted), [resume, job, pasted]);
  const scope = useMemo(() => JSON.stringify([pair, language]), [pair, language]);
  const audit = review?.scope === scope ? review.audit : null;
  const rows = useMemo(() => audit ? findings(audit) : [], [audit]);
  const screen = route.screen === "job" || !context || (route.from === "review" && !audit) ? "job" : route.screen;
  const index = screen === "job" || (screen !== "review" && route.from === "job") ? 0 :
    ["review", "details", "xray"].includes(screen) ? 1 : 2;
  const draftLanguage = preferredLanguage ?? language;
  const draftKey = JSON.stringify([pair, audit?.version, draftLanguage]);
  const error = checkError?.scope === scope ? checkError.message : "";

  const cancelCheck = useCallback(() => {
    latestCheck.current?.abort();
    latestCheck.current = null;
    setChecking(false);
    setCheckError(null);
  }, []);

  const load = useCallback(async () => {
    const active = session.current;
    if (!active || active.key !== key) return false;
    active.request?.abort();
    const request = new AbortController();
    active.request = request;
    const current = () => !request.signal.aborted && session.current === active && active.request === request;
    cancelCheck();
    setRefreshing(true);
    setContextError(null);
    const query = new URLSearchParams({ language });
    if (builder) query.set("resumeBuilderDocumentId", builder);
    if (linkedId) query.set("selectedVacancyId", linkedId);
    const fallback = language === "uk" ? "Не вдалося завантажити дані. Повторіть спробу." : "Could not load the sources. Please retry.";
    try {
      const response = await fetch("/api/hr-agent?" + query, { signal: AbortSignal.any([request.signal, AbortSignal.timeout(60_000)]), cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!current()) return false;
      if (response.status === 404 && data.code === "job_not_found" && linkedId) {
        setMissingLink(true); setLinkedId(""); setSelectedId("");
        return false;
      }
      if (!response.ok || !Array.isArray(data.vacancies) || !Array.isArray(data.builderResumes) ||
        (builder && (data.resume?.source !== "builder" || data.resume.id !== builder))) {
        setLoaded(null);
        setContextError({ key, message: hrFailure(response.status, data?.error, language, fallback) });
        return false;
      }
      setLoaded({ key, context: data });
      return true;
    } catch {
      if (current()) { setLoaded(null); setContextError({ key, message: fallback }); }
      return false;
    } finally {
      if (current()) setRefreshing(false);
    }
  }, [key, builder, linkedId, language, cancelCheck]);

  useEffect(() => {
    const active: { key: string; request?: AbortController } = { key };
    session.current = active;
    // The app shell hydrates in English, then restores the saved UI language.
    // Don't issue a speculative English context request while that happens.
    let restoring = false;
    try { restoring = !loadedOnce.current && language === "en" && localStorage.getItem("job-search-language") === "uk"; }
    catch { /* Storage is optional. */ }
    const timer = window.setTimeout(() => {
      if (session.current !== active) return;
      loadedOnce.current = true;
      void load();
    }, restoring ? 180 : 0);
    return () => {
      window.clearTimeout(timer);
      active.request?.abort();
      latestCheck.current?.abort();
      if (session.current === active) session.current = null;
    };
  }, [key, load, language]);

  useEffect(() => {
    const target = returnTarget.current;
    if (!target) return;
    const node = target === "heading" ? heading.current : document.querySelector<HTMLElement>(target);
    const details = node?.closest("details");
    if (details) details.open = true;
    const focus = node ?? heading.current;
    focus?.focus({ preventScroll: true });
    if (focus === heading.current) focus?.closest("[data-hr-screen]")?.scrollIntoView({ block: "start", behavior: "instant" });
    else focus?.scrollIntoView({ block: "center", behavior: "instant" });
    returnTarget.current = null;
  }, [route]);

  function open(tool: HrScreen) {
    cancelCheck();
    const from = tool === "job" ? "job" : screen === "review" || tool === "review" ? "review" : route.from;
    if (tool === "submission") setSubmissionVisit(value => value + 1);
    if (isRecruiting(tool)) setRecruitingVisited(true);
    if (isAdditional(tool)) setAdditionalVisited(true);
    returnTarget.current = "heading";
    setRoute({ screen: tool, from, action: tool });
  }
  function back() {
    cancelCheck();
    returnTarget.current = route.action ? '[data-hr-action="' + route.action + '"]' : "heading";
    setRoute({ screen: route.from, from: route.from });
  }

  function chooseJob(id: string) {
    cancelCheck();
    setSelectedId(id);
    if (linkedId && linkedId !== id) setLinkedId("");
    setMissingLink(false);
    setUsingList(true);
    if (screen !== "job") open("job");
  }

  async function check() {
    if (!resume || loading || latestCheck.current) return;
    const fail = (message: string) => setCheckError({ scope, message });
    setCheckError(null);
    if (usingList && !job) {
      fail(t("Оберіть вакансію зі списку або вставте опис.", "Choose a job from the list or paste its description."));
      document.getElementById("hr-vacancy")?.focus();
      return;
    }
    const issue = usingList ? null : descriptionError(pasted);
    if ((job && !job.description.trim()) || issue) {
      fail(issue === "link" ? t("Самого посилання недостатньо. Вставте повний опис вакансії.", "A link alone isn’t enough. Paste the full job description.")
        : t("Вставте опис вакансії від 40 до 20 000 символів.", "Paste a job description of 40 to 20,000 characters."));
      document.getElementById("hr-description")?.focus();
      return;
    }
    if (!resume.text.trim()) {
      fail(t("Не вдалося прочитати резюме. Перевірте текст або виберіть інше джерело.", "No readable resume text. Check the file or choose another source."));
      return;
    }
    const request = new AbortController();
    latestCheck.current = request;
    const current = () => !request.signal.aborted && latestCheck.current === request;
    setChecking(true);
    const fallback = t("Перевірку не завершено. Повторіть спробу.", "The review didn’t finish. Please retry.");
    try {
      const response = await fetch("/api/hr-agent/resume-audit?language=" + language, {
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(60_000)]), method: "POST", cache: "no-store", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          language, ...(job ? { selectedVacancyId: job.id } : { externalVacancyText: pasted }),
          ...(resume.source === "builder" ? { resumeBuilderDocumentId: resume.id } : { resumeId: resume.id }),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!current()) return;
      if (!response.ok) {
        fail(hrFailure(response.status, data?.error, language, fallback));
        return;
      }
      if (!sameAuditSource(data.audit, resume, job, pasted, language)) {
        fail(t("Джерела змінилися. Оновіть дані й повторіть перевірку.", "The sources changed. Refresh your data and run a new check."));
        return;
      }
      setReview({ audit: data.audit, scope, casesCurrent: true });
      returnTarget.current = "heading";
      setRoute({ screen: "review", from: "review" });
    } catch {
      if (current()) fail(fallback);
    } finally {
      if (current()) { setChecking(false); latestCheck.current = null; }
    }
  }

  const inFlow = screen === "job" || screen === "review";
  const more = screen === "review";
  return <div className={styles.root} data-native-i18n data-hr-step={["job","review","prepare"][index]} data-hr-screen={screen}>
    <Progress index={index} />
    <section className={styles.sheet} aria-labelledby="hr-title">
      {screen === "job" ? <div className={styles.hero}>
        <div>
          <h1 id="hr-title" ref={heading} tabIndex={-1}>{t(...titles.job)}</h1>
          <p>{t("Оберіть вакансію. Побачите, що вже є в резюме, а де варто додати приклад.", "Choose a job. See what your resume shows and where to add an example.")}</p>
        </div>
        <HrReviewArt className={styles.art} />
      </div> : <div className={styles.intro}>
        {screen !== "review" && <button className={styles.link} data-hr-action="back" onClick={back}>
          <ChevronLeftIcon size={16} aria-hidden />{route.from === "review" ? t("До перевірки", "Back to review") : t("До вакансії", "Back to job")}
        </button>}
        <h1 id="hr-title" ref={heading} tabIndex={-1}>{t(...titles[screen])}</h1>
        <div className={styles.pair}>
          <div>
            <strong>{job ? [job.title, job.companyName].filter(Boolean).join(" · ") : pasted ? t("Вставлений опис", "Pasted description") : t("Вакансію не вибрано", "No job selected")}</strong>
            <span className={styles.caption}>{resume ? (builder ? t("Чернетка: ", "Draft: ") : t("Активне резюме: ", "Active resume: ")) + resume.title : t("Резюме не вибрано", "No resume selected")}</span>
          </div>
          <button className={styles.link} data-hr-action="change" onClick={() => open("job")}>{t("Змінити", "Change")} <PencilLineIcon size={15} aria-hidden /></button>
        </div>
      </div>}
      <div className={styles.pad}>
        {loadingError && <div role="alert" className={styles.error}>
          <p>{loadingError}</p>
          <div className={styles.stack}>
            <button className={styles.link} onClick={() => void load()}>{t("Повторити завантаження", "Retry loading")}</button>
            {builder && <button className={styles.link} onClick={() => setBuilder("")}>{t("Повернути активне резюме", "Use active resume")}</button>}
          </div>
        </div>}
        {screen === "job" && <HrSources context={context} checking={checking} loading={loading} usingList={usingList}
          changeSource={value => { cancelCheck(); setUsingList(value); }} job={job} chooseJob={chooseJob}
          pasted={text} changeText={value => { cancelCheck(); setText(value); }} selection={builder}
          changeResume={value => { cancelCheck(); setBuilder(value); }} refresh={() => void load()} check={check} error={error}
          stale={!!review && !audit && !loading && !!context} missingLink={missingLink} />}
        {screen === "review" && audit && <>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <HrEvidence rows={rows} casesCurrent={!!review?.casesCurrent} open={open} loading={checking} recheck={check} />
        </>}
        {screen === "letter" && <HrLetter title={job?.title} rows={rows} draftLanguage={draftLanguage} changeLanguage={setPreferredLanguage}
          draft={drafts.get(draftKey)} edit={value => setDrafts(previous => new Map(previous).set(draftKey, value))}
          record={() => open("submission")} />}
        {screen === "practice" && <HrPractice title={job?.title ?? audit?.vacancy.title ?? ""} description={job?.description ?? pasted} pitch={() => open("pitch")} />}
        {screen === "details" && audit && <div className={styles.aux}>
          <HrAuditDetails audit={audit} />
          {!review?.casesCurrent && <p className={styles.hint}>{t("Кейси змінилися. Оновіть перевірку.", "Your cases changed. Refresh the review.")}</p>}
        </div>}
        {["question","tailor","pitch","linkedin","outreach"].includes(screen) && <label className={styles.field + " mb-4"}>
          {t("Мова чернеток", "Draft language")}
          <NativeSelect id="hr-draft-language" value={draftLanguage} containerClassName="w-full sm:max-w-52" onChange={event => setPreferredLanguage(event.target.value as HrAgentLanguage)}>
            <option value="uk">Українська</option><option value="en">English</option>
          </NativeSelect>
        </label>}
        {context && recruitingVisited && <div hidden={!isRecruiting(screen)} className={styles.aux}>
          <HrRecruitingWorkspace screen={screen}
            questionDraft={questions.get(pair)}
            updateQuestion={update => setQuestions(previous => {
              const current = previous.get(pair) ?? { text: "", caseIds: [] };
              return new Map(previous).set(pair, update(current));
            })} submissionVisit={submissionVisit} scope={pair} open={open} resume={resume} selectedVacancyId={job?.id} externalVacancyText={pasted || undefined}
            draftLanguage={draftLanguage} aiConfigured={context.ai.configured} loading={loading}
            onCasesChanged={() => setReview(old => old ? { ...old, casesCurrent: false } : null)}
            onRecorded={() => { if (job) setLoaded(old => old?.key === key ? { ...old, context: { ...old.context, appliedVacancyIds: [...new Set([...old.context.appliedVacancyIds, job.id])] } } : old); }} />
        </div>}
        {context && additionalVisited && <div hidden={!isAdditional(screen)} className={styles.aux}>
          <HrAdditionalTools key={resume?.id} screen={screen} context={context} loading={loading} load={load} vacancyId={job?.id}
            externalText={pasted} draftLanguage={draftLanguage} scope={pair} chooseJob={chooseJob} />
        </div>}
      </div>
    </section>
    {inFlow && context && <details key={screen} data-hr-tools>
      <summary className={styles.disclosure}>
        {more ? <ScanSearchIcon aria-hidden size={18} /> : <LayersIcon aria-hidden size={18} />}
        <strong>{more ? t("Детальніше", "More details") : t("Інші інструменти", "Other tools")}</strong>
        <span>{more ? t("Аудит резюме та аналіз із ШІ", "Resume audit and optional AI analysis") : t("Банк кейсів, LinkedIn, ATS та інші", "Cases, LinkedIn, ATS and more")}</span>
        <ChevronDownIcon className={styles.chevron} aria-hidden size={17} />
      </summary>
      <div className={styles.tools}>{(more ? reviewTools : otherTools).map(([tool, Icon]) =>
        <button className={styles.tool} data-hr-action={tool} key={tool} onClick={() => open(tool)}>
          <Icon aria-hidden size={18} />{t(...titles[tool])}<ChevronRightIcon aria-hidden size={16} className={styles.chevron} />
        </button>)}</div>
      {context.warnings?.map((warning, i) => <p className={styles.caption} key={i}>{warning}</p>)}
    </details>}
  </div>;
}
