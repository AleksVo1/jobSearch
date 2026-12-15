"use client";

import { CheckCircle2Icon, ChevronDownIcon, GraduationCapIcon, SlidersHorizontalIcon, XCircleIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import { CustomSelect } from "@/components/common/custom-select";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  qaCategoryLabels,
  qaKnowledgeBaseCategories,
  qaKnowledgeBaseLevels,
  qaLevelLabels,
  type QaKnowledgeBaseCategory,
  type QaKnowledgeBaseLevel,
} from "@/features/qa-knowledge-base/types";
import type { QaQuestionItem } from "@/components/qa/qa-shared";

type TrainerQuestion = Pick<QaQuestionItem, "id" | "question" | "category" | "level" | "status" | "answer">
  & Partial<Pick<QaQuestionItem, "language" | "updatedAt">>;
type TrainerProgress = { known: string[]; repeat: string[] };
type TrainerOption = { id: string; text: string; correct: boolean };
type PracticeMode = "new" | "review";
type Category = "all" | QaKnowledgeBaseCategory;
const progressStorageKey = "qa-interview-trainer-progress-v1";
const levelOptions = qaKnowledgeBaseLevels.map((level) => ({ value: level, label: qaLevelLabels[level] }));
const categoryUk: Record<QaKnowledgeBaseCategory, string> = {
  manual_qa: "Ручне тестування", api_testing: "Тестування API", web_testing: "Вебтестування",
  mobile_testing: "Мобільне тестування", documentation: "Документація", sql: "SQL", http_rest: "HTTP / REST",
  security_basics: "Основи безпеки", performance_basics: "Продуктивність", automation_basics: "Автоматизація",
  interview: "Співбесіда", general: "Практичні питання",
};

function usePracticeText() {
  const { language } = useLanguage();
  return {
    t: (uk: string, en: string) => language === "uk" ? uk : en,
    labels: language === "uk" ? categoryUk : qaCategoryLabels,
  };
}

function readProgress(): TrainerProgress {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(progressStorageKey) ?? "{}") as Partial<TrainerProgress>;
    const ids = (value?: string[]) => Array.isArray(value) ? value.filter(id => typeof id === "string") : [];
    return { known: ids(parsed.known), repeat: ids(parsed.repeat) };
  } catch {
    return { known: [], repeat: [] };
  }
}

function compactOption(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function buildTrainerOptions(question: TrainerQuestion, generatedDistractors?: string[]): TrainerOption[] {
  if (!question.answer) return [];
  const answer = question.answer;
  const correct = compactOption(answer.shortAnswer);
  const seen = new Set<string>();
  const fallback = question.language === "en" ? [
    "Check only the happy path and ignore boundaries and exceptions.",
    "Draw a conclusion without confirming the inputs or the expected result.",
    "Rely on assumptions instead of checking the actual behaviour.",
    "Repeat the same check without changing any inputs or conditions.",
  ] : [
    "Перевірити лише позитивний сценарій, не враховуючи межі й винятки.",
    "Зробити висновок без уточнення вхідних даних та очікуваного результату.",
    "Покластися на припущення замість перевірки фактичної поведінки.",
    "Повторювати ту саму перевірку без зміни умов або вхідних даних.",
  ];
  const incorrect = [
    ...(generatedDistractors?.length === 3 ? generatedDistractors : answer.commonMistakes),
    ...fallback,
  ]
    .map(compactOption)
    .filter((value) => {
      const key = value.toLowerCase();
      if (!key || key === correct.toLowerCase() || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3);
  if (!correct || incorrect.length !== 3) return [];
  const options: TrainerOption[] = [
    { id: "correct", text: correct, correct: true },
    ...incorrect.map((text, index) => ({ id: `incorrect-${index}`, text, correct: false })),
  ];
  // Shuffle once per question, not on each render or when the user changes languages.
  let seed = [...question.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  for (let i = options.length - 1; i > 0; i--) {
    seed = (seed * 9301 + 49297) % 233280;
    const j = Math.floor((seed / 233280) * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

const actionClass = "min-h-11 h-auto min-w-0 shrink px-2 py-1.5 whitespace-normal text-xs sm:px-3 sm:text-sm";
const optionCount = 3;

function validChoices(value: unknown): value is string[] {
  return Array.isArray(value) && value.length === optionCount && value.every(item => typeof item === "string" && item.trim());
}

// An edit or regenerated answer can keep the same question ID. Fingerprint
// the input to the quiz generator, without storing the source question here.
async function choiceRevision(question: TrainerQuestion) {
  try {
    const prompt = JSON.stringify([
      2, question.updatedAt, question.language, question.level, question.question,
      question.answer?.updatedAt, question.answer?.shortAnswer, question.answer?.commonMistakes,
    ]);
    const bytes = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(prompt));
    return btoa(String.fromCharCode(...new Uint8Array(bytes)));
  } catch {
    return null; // No persistent cache if a fingerprint cannot be computed.
  }
}


async function loadChoices(question: TrainerQuestion, signal: AbortSignal): Promise<TrainerOption[]> {
  const cacheKey = `qa-trainer-distractors-${question.id}`;
  const revision = await choiceRevision(question);
  if (signal.aborted) return [];
  if (revision) {
    try {
      const cached = JSON.parse(window.localStorage.getItem(cacheKey) ?? "null");
      if (cached?.revision === revision && validChoices(cached.distractors)) {
        return buildTrainerOptions(question, cached.distractors);
      }
    } catch { /* A blocked or malformed cache is a miss. */ }
  }

  try {
    const response = await fetch(`/api/qa-knowledge-base/questions/${encodeURIComponent(question.id)}/quiz-options`, { signal });
    if (response.ok) {
      const { distractors } = await response.json() as { distractors?: unknown };
      if (!signal.aborted && validChoices(distractors)) {
        if (revision) {
          try { window.localStorage.setItem(cacheKey, JSON.stringify({ revision, distractors })); } catch { /* Session only. */ }
        }
        return buildTrainerOptions(question, distractors);
      }
    }
  } catch { /* Keep practising with local alternatives. */ }
  return buildTrainerOptions(question);
}

export function QaInterviewTrainer({ refreshRevision = 0 }: { refreshRevision?: number }) {
  const { t, labels } = usePracticeText();
  const [expanded, setExpanded] = useState(false);
  const [started, setStarted] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [level, setLevel] = useState<QaKnowledgeBaseLevel>("junior");
  const [category, setCategory] = useState<Category>("all");
  const [mode, setMode] = useState<PracticeMode>("new");
  const [progress, setProgress] = useState<TrainerProgress>({ known: [], repeat: [] });
  const [sessionOnly, setSessionOnly] = useState(false);
  const panelId = useId();
  const section = useRef<HTMLElement>(null);
  const categoryOptions = [
    { value: "all", label: t("Усі категорії", "All categories") },
    ...qaKnowledgeBaseCategories.map((value) => ({ value, label: labels[value] })),
  ];

  useEffect(() => {
    const timer = window.setTimeout(() => setProgress(readProgress()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  function markProgress(id: string, kind: keyof TrainerProgress) {
    const next = {
      known: progress.known.filter(item => item !== id),
      repeat: progress.repeat.filter(item => item !== id),
    };
    next[kind].push(id);
    setProgress(next);
    try {
      window.localStorage.setItem(progressStorageKey, JSON.stringify(next));
      setSessionOnly(false);
    } catch {
      setSessionOnly(true);
    }
  }

  function togglePractice() {
    setExpanded(!expanded);
    setShowFilters(false);
    if (!expanded) {
      setStarted(true);
      window.requestAnimationFrame(() => {
        const node = section.current;
        if (node && node.getBoundingClientRect().top > window.innerHeight / 3) {
          node.scrollIntoView({ block: "start" });
        }
      });
    }
  }

  return (
    <section ref={section} aria-labelledby={`${panelId}-title`} data-native-i18n
      className="min-w-0 scroll-mt-20 rounded-2xl border border-border bg-card p-3 text-card-foreground shadow-sm sm:px-4">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <GraduationCapIcon aria-hidden className="hidden size-5 shrink-0 text-primary sm:block" />
        <div className="min-w-0 flex-1">
          <h2 id={`${panelId}-title`} className="text-sm leading-5 font-semibold sm:text-base">
            {t("Тренажер співбесіди", "Interview practice")}
          </h2>
          <p className="flex flex-wrap gap-x-2 text-xs leading-5 text-muted-foreground">
            <span>{t("Вивчено", "Learned")}: {progress.known.length}</span>
            <span>{t("Повторити", "To review")}: {progress.repeat.length}</span>
          </p>
        </div>
        <Button type="button" variant={expanded ? "ghost" : "secondary"} className={actionClass}
          aria-expanded={expanded} aria-controls={panelId} onClick={togglePractice}>
          {expanded ? t("Згорнути", "Collapse") : started ? t("Продовжити", "Resume") : t("Почати", "Start")}
          <ChevronDownIcon aria-hidden className={expanded ? "rotate-180" : undefined} />
        </Button>
      </div>
      <div id={panelId} hidden={!expanded}>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-border pt-2">
          <div role="group" aria-label={t("Режим тренування", "Practice mode")} className="flex gap-1">
            {(["new", "review"] as const).map(value => (
              <Button type="button" key={value} variant={mode === value ? "secondary" : "ghost"}
                className={actionClass} aria-pressed={mode === value} onClick={() => setMode(value)}>
                {value === "new" ? t("Нові", "New") : t("Повторення", "Review")}
              </Button>
            ))}
          </div>
          <Button type="button" variant="outline" className={actionClass} onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters} aria-controls={`${panelId}-filters`}>
            <SlidersHorizontalIcon aria-hidden />{t("Фільтри", "Filters")}
          </Button>
        </div>
        <div id={`${panelId}-filters`} hidden={!showFilters}>
          <div className="mt-2 grid min-w-0 gap-2 sm:grid-cols-2">
            <CustomSelect value={level} onValueChange={value => setLevel(value as QaKnowledgeBaseLevel)}
              options={levelOptions} ariaLabel={t("Рівень тренажера", "Practice level")} buttonClassName="min-h-11" />
            <CustomSelect value={category} onValueChange={value => setCategory(value as Category)}
              options={categoryOptions} ariaLabel={t("Категорія тренажера", "Practice category")} buttonClassName="min-h-11" />
          </div>
        </div>
        {sessionOnly && <p role="status" className="mt-2 text-sm text-warning-foreground">
          {t("Браузер не зберіг прогрес. Він доступний до закриття сторінки.", "Progress is available on this page only. Your browser could not save it.")}
        </p>}
        {started && <PracticeSession key={`${level}:${category}:${refreshRevision}`} expanded={expanded}
          mode={mode} level={level} category={category} progress={progress} onGrade={markProgress} />}
      </div>
    </section>
  );
}

type SessionProps = {
  expanded: boolean;
  mode: PracticeMode;
  level: QaKnowledgeBaseLevel;
  category: Category;
  progress: TrainerProgress;
  onGrade: (id: string, kind: keyof TrainerProgress) => void;
};

function PracticeSession({ expanded, mode, level, category, progress, onGrade }: SessionProps) {
  const { t, labels } = usePracticeText();
  const [page, setPage] = useState({ questions: [] as TrainerQuestion[], next: 0, hasMore: false, loaded: -1 });
  const [offset, setOffset] = useState(0);
  const [failed, setFailed] = useState(false);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  const [deferred, setDeferred] = useState(() => ({ new: new Set<string>(), review: new Set<string>() }));
  const heading = useRef<HTMLHeadingElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef(false);
  const loading = page.loaded !== offset;

  useEffect(() => {
    if (!expanded || !loading || failed) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ status: "answered", level, limit: "100", offset: String(offset) });
    if (category !== "all") params.set("category", category);

    async function load() {
      try {
        const response = await fetch(`/api/qa-knowledge-base/questions?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Request failed");
        const payload = await response.json() as { questions?: TrainerQuestion[]; hasMore?: boolean };
        const rows = payload.questions;
        if (!Array.isArray(rows)) throw new Error("Invalid questions");
        if (controller.signal.aborted) return;
        setPage(previous => {
          const seen = new Set(previous.questions.map(item => item.id));
          const added = rows.filter(item => {
            if (!item.answer?.shortAnswer?.trim() || seen.has(item.id)) return false;
            seen.add(item.id);
            return true;
          });
          return {
            questions: [...previous.questions, ...added],
            // Advance by the number of rows returned, not by the filtered practice queue.
            next: offset + rows.length,
            hasMore: Boolean(payload.hasMore && rows.length),
            loaded: offset,
          };
        });
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }

    void load();
    return () => controller.abort();
  }, [expanded, loading, failed, level, category, offset]);

  // Keyboard activation removes the old button. Wait for the next question,
  // empty state or retry action to mount; never take focus back from the user.
  useEffect(() => {
    if (!expanded) pendingFocus.current = false;
    if (!pendingFocus.current || (loading && !failed)) return;
    pendingFocus.current = false;
    if (document.activeElement === document.body) {
      (failed ? retry.current : heading.current)?.focus();
    }
  }, [expanded, loading, failed, turn]);

  const eligible = page.questions.filter(item =>
    mode === "review" ? progress.repeat.includes(item.id) :
      !progress.known.includes(item.id) && !progress.repeat.includes(item.id)
  );
  const queue = eligible.filter(item => !deferred[mode].has(item.id));
  const deferredCount = eligible.length - queue.length;
  const current = queue.find(item => item.id === currentId) ?? queue[0];

  function advance(event: { detail: number }, grade?: keyof TrainerProgress) {
    if (!current) return;
    pendingFocus.current = event.detail === 0;
    if (grade) onGrade(current.id, grade);
    const remaining = queue.filter(item => item.id !== current.id);
    // Skip never updates saved grades. A missed review also stays in its
    // review queue, but should not immediately repeat or hide later pages.
    if (!grade || (grade === "repeat" && mode === "review")) {
      setDeferred(previous => ({ ...previous, [mode]: new Set(previous[mode]).add(current.id) }));
      if (!remaining.length && page.hasMore) setOffset(page.next);
    }
    setCurrentId(remaining[Math.floor(Math.random() * remaining.length)]?.id ?? null);
    setTurn(previous => previous + 1);
  }

  if (failed) return (
    <div role="alert" className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning p-2 text-sm text-warning-foreground">
      {t("Не вдалося завантажити питання.", "Couldn’t load the questions.")}
      <Button ref={retry} type="button" variant="secondary" className={actionClass} onClick={event => {
        pendingFocus.current = event.detail === 0;
        setFailed(false);
      }}>
        {t("Спробувати ще раз", "Try again")}
      </Button>
    </div>
  );

  if (loading) return <p role="status" className="mt-3 text-sm text-muted-foreground">{t("Завантажуємо питання…", "Loading questions…")}</p>;

  if (!current) return (
    <div className="mt-3 grid justify-items-start gap-2">
      <h3 ref={heading} tabIndex={-1} className="text-sm text-muted-foreground">
        {qaLevelLabels[level]} · {category === "all" ? t("Усі категорії", "All categories") : labels[category]}:{" "}
        {deferredCount > 0 ? <>{t("Відкладено", "Set aside")}: {deferredCount}.</> : page.hasMore
          ? t("У цій добірці немає відповідних питань.", "No matching questions in this batch.")
          : mode === "review" ? t("Немає питань для повторення.", "No questions to review.")
            : t("Немає нових питань. Змініть фільтри або перейдіть до повторення.", "No new questions. Try different filters or switch to review.")}
      </h3>
      {page.hasMore && <Button type="button" variant="outline" className={actionClass} onClick={event => {
        pendingFocus.current = event.detail === 0;
        setOffset(page.next);
      }}>
        {t("Завантажити ще", "Load more questions")}
      </Button>}
      {deferredCount > 0 && <Button type="button" variant="secondary" className={actionClass} onClick={event => {
        pendingFocus.current = event.detail === 0;
        setDeferred(previous => ({ ...previous, [mode]: new Set<string>() }));
        setTurn(previous => previous + 1);
      }}>
        {t("Повернутися до відкладених", "Resume skipped questions")}
      </Button>}
    </div>
  );

  return (
    <div className="mt-3 min-w-0 space-y-2 [overflow-wrap:anywhere]">
      <p className="flex flex-wrap justify-between gap-x-3 text-xs leading-5 text-muted-foreground">
        <span>{qaLevelLabels[current.level]} · {labels[current.category]}</span>
        <span>{t("У черзі", "In queue")}: {queue.length}{page.hasMore ? "+" : ""}</span>
      </p>
      <h3 tabIndex={-1} ref={heading} lang={current.language} className="scroll-mt-20 text-base leading-snug font-semibold">
        {current.question}
      </h3>
      <PracticeQuestion key={`${mode}:${current.id}:${turn}`} expanded={expanded} reviewing={mode === "review"} question={current} onNext={advance} />
    </div>
  );
}

function PracticeQuestion({ question, expanded, reviewing, onNext }: {
  reviewing: boolean;
  question: TrainerQuestion;
  expanded: boolean;
  onNext: (event: { detail: number }, grade?: keyof TrainerProgress) => void;
}) {
  const { t } = usePracticeText();
  const [options, setOptions] = useState<TrainerOption[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<"correct" | "incorrect" | "revealed" | null>(null);
  const feedback = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!expanded || options) return;
    const controller = new AbortController();
    void loadChoices(question, controller.signal).then(choices => {
      if (!controller.signal.aborted) setOptions(choices);
    });
    return () => controller.abort();
  }, [expanded, question, options]);

  function reveal(value: NonNullable<typeof result>) {
    setResult(value);
    window.requestAnimationFrame(() => feedback.current?.focus());
  }

  const answer = question.answer;
  if (!answer || !options) return <p role="status" className="text-sm text-muted-foreground">
    {t("Готуємо варіанти відповідей…", "Preparing answer choices…")}
  </p>;
  const correct = result === "correct";
  const showChoices = result !== "revealed";

  return (
    <>
      {showChoices && <div role="group" aria-label={t("Варіанти відповіді", "Answer choices")} className="grid min-w-0 gap-1.5 lg:grid-cols-2">
        {options.map((option, index) => {
          const chosen = selected === option.id;
          const isRight = result && option.correct;
          const isWrong = result && chosen && !option.correct;
          return (
            <button type="button" key={option.id} aria-pressed={chosen} disabled={!!result}
              onClick={() => setSelected(chosen ? null : option.id)}
              className={cn(
                "flex min-h-11 min-w-0 items-start gap-2 rounded-xl border px-2.5 py-2 text-left text-sm leading-5 disabled:cursor-default",
                isRight ? "border-success-foreground/50 bg-success text-success-foreground"
                  : isWrong ? "border-destructive/60 bg-destructive/10 text-foreground"
                    : chosen ? "border-primary bg-accent text-accent-foreground"
                      : "border-border bg-background text-foreground enabled:hover:bg-muted"
              )}>
              <span className="flex size-5 shrink-0 items-center justify-center text-xs font-semibold">
                {isRight ? <CheckCircle2Icon aria-label={t("Правильна відповідь", "Correct answer")} className="size-4" />
                  : isWrong ? <XCircleIcon aria-label={t("Неправильна відповідь", "Incorrect answer")} className="size-4" />
                    : String.fromCharCode(65 + index)}
              </span>
              <span lang={question.language} className="min-w-0">{option.text}</span>
            </button>
          );
        })}
      </div>}

      {!result ? (
        <div className="flex flex-wrap gap-1 pt-1">
          <Button type="button" className={cn(actionClass, "grow sm:grow-0")} disabled={!selected}
            onClick={() => reveal(options.find(item => item.id === selected)?.correct ? "correct" : "incorrect")}>
            {t("Перевірити", "Check answer")}
          </Button>
          <Button type="button" variant="ghost" className={actionClass} onClick={() => reveal("revealed")}>{t("Не знаю", "Show answer")}</Button>
          <Button type="button" variant="ghost" className={cn(actionClass, "sm:ml-auto")} onClick={onNext}>{t("Пропустити", "Skip")}</Button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className={cn("space-y-1 rounded-xl px-3 py-2 text-sm leading-5", correct ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>
            <p ref={feedback} tabIndex={-1} className="scroll-mt-20 font-semibold">
              {correct ? t("Правильно", "Correct") : result === "incorrect" ? t("Не зовсім. Правильна відповідь:", "Not quite. The correct answer is:") : t("Відповідь", "Answer")}
            </p>
            <p lang={question.language}>{answer.shortAnswer}</p>
            {(answer.detailedAnswer || answer.commonMistakes.length > 0) && (
              <details className="pt-1">
                <summary className="font-medium underline underline-offset-2">{t("Докладне пояснення", "Full explanation")}</summary>
                <p lang={question.language} className="mt-2 whitespace-pre-wrap">{answer.detailedAnswer}</p>
                {answer.commonMistakes.length > 0 && <>
                  <p className="mt-2 font-medium">{t("Типові помилки", "Common mistakes")}</p>
                  <ul lang={question.language} className="list-disc pl-5">
                    {answer.commonMistakes.map((mistake, index) => <li key={index}>{mistake}</li>)}
                  </ul>
                </>}
              </details>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className={actionClass} onClick={event => onNext(event, correct ? "known" : "repeat")}>
              {correct ? t("Позначити як вивчене", "Mark as learned")
                : reviewing ? t("Залишити на повторення", "Keep for review") : t("Додати до повторення", "Add to review")}
            </Button>
            <Button type="button" variant="ghost" className={actionClass} onClick={onNext}>
              {t("Пропустити", "Skip")}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
