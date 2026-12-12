"use client";

import { CheckCircle2Icon, ChevronRightIcon, RefreshCwIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import { CustomSelect } from "@/components/common/custom-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  qaCategoryLabels,
  qaKnowledgeBaseCategories,
  qaKnowledgeBaseLevels,
  qaLevelLabels,
  type QaKnowledgeBaseCategory,
  type QaKnowledgeBaseLevel,
} from "@/features/qa-knowledge-base/types";

type TrainerQuestion = {
  id: string;
  question: string;
  category: QaKnowledgeBaseCategory;
  level: QaKnowledgeBaseLevel;
  status: string;
  answer: null | {
    shortAnswer: string;
    detailedAnswer: string;
    practicalExample: string | null;
    commonMistakes: string[];
    interviewAnswer: string | null;
  };
};

type TrainerProgress = { known: string[]; repeat: string[] };
type TrainerOption = { id: string; text: string; correct: boolean };
type DistractorsByQuestion = Record<string, string[]>;

const progressStorageKey = "qa-interview-trainer-progress-v1";

const levelOptions = qaKnowledgeBaseLevels.map((level) => ({ value: level, label: qaLevelLabels[level] }));
const categoryOptions = [
  { value: "all", label: "All categories" },
  ...qaKnowledgeBaseCategories.map((category) => ({ value: category, label: qaCategoryLabels[category] })),
];

function readProgress(): TrainerProgress {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(progressStorageKey) ?? "{}") as Partial<TrainerProgress>;
    return { known: Array.isArray(parsed.known) ? parsed.known : [], repeat: Array.isArray(parsed.repeat) ? parsed.repeat : [] };
  } catch {
    return { known: [], repeat: [] };
  }
}

function compactOption(value: string) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > 300 ? `${normalized.slice(0, 297).trimEnd()}…` : normalized;
}

function pickRandomQuestion(questions: TrainerQuestion[]) {
  return questions[Math.floor(Math.random() * questions.length)] ?? null;
}

export function buildTrainerOptions(question: TrainerQuestion, generatedDistractors?: string[]): TrainerOption[] {
  if (!question.answer) return [];
  const answer = question.answer;
  const correct = compactOption(answer.shortAnswer);
  const seen = new Set<string>();
  const incorrect = [
    ...(generatedDistractors?.length === 3 ? generatedDistractors : answer.commonMistakes),
    "Перевірити лише позитивний сценарій і не аналізувати помилки, межі та винятки.",
    "Зробити висновок без уточнення вимог, вхідних даних і очікуваного результату.",
    "Обмежитися поверхневим припущенням і не перевіряти фактичну поведінку системи.",
  ]
    .map(compactOption)
    .filter((value) => {
      const key = value.toLowerCase();
      if (key === correct.toLowerCase() || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3);
  if (incorrect.length !== 3) return [];
  const options: TrainerOption[] = [
    { id: "correct", text: correct, correct: true },
    ...incorrect.map((text, index) => ({ id: `incorrect-${index}`, text, correct: false })),
  ];
  let seed = [...question.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return options.sort(() => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280 - 0.5;
  });
}

const TRAINER_PAGE_SIZE = 100;

export function QaInterviewTrainer({ refreshRevision = 0 }: { refreshRevision?: number }) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => language === "uk" ? uk : en;
  const [level, setLevel] = useState<QaKnowledgeBaseLevel>("junior");
  const [category, setCategory] = useState<"all" | QaKnowledgeBaseCategory>("all");
  const [questions, setQuestions] = useState<TrainerQuestion[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [mode, setMode] = useState<"new" | "review">("new");
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [result, setResult] = useState<"correct" | "incorrect" | null>(null);
  const [showFullAnswer, setShowFullAnswer] = useState(false);
  const [distractorsByQuestion, setDistractorsByQuestion] = useState<DistractorsByQuestion>({});
  const [progress, setProgress] = useState<TrainerProgress>({ known: [], repeat: [] });

  useEffect(() => {
    const timer = window.setTimeout(() => setProgress(readProgress()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      status: "answered",
      level,
      limit: String(TRAINER_PAGE_SIZE),
      offset: "0",
    });
    if (category !== "all") params.set("category", category);

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/qa-knowledge-base/questions?${params.toString()}`, {
          signal: controller.signal,
        });
        const payload = (await response.json().catch(() => ({}))) as {
          questions?: TrainerQuestion[];
          hasMore?: boolean;
          error?: string;
        };
        if (!response.ok) throw new Error(payload.error ?? "Не вдалося завантажити питання.");
        const nextQuestions = (payload.questions ?? []).filter((item) => item.answer);
        setQuestions(nextQuestions);
        setHasMore(Boolean(payload.hasMore));
        setCurrentId(null);
        setSelectedOptionIds([]);
        setResult(null);
        setShowFullAnswer(false);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити питання.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [category, level, refreshRevision]);

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setError(null);
    const params = new URLSearchParams({
      status: "answered",
      level,
      limit: String(TRAINER_PAGE_SIZE),
      offset: String(questions.length),
    });
    if (category !== "all") params.set("category", category);
    try {
      const response = await fetch(`/api/qa-knowledge-base/questions?${params.toString()}`);
      const payload = (await response.json().catch(() => ({}))) as {
        questions?: TrainerQuestion[];
        hasMore?: boolean;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? "Не вдалося завантажити питання.");
      const incoming = (payload.questions ?? []).filter((item) => item.answer);
      setQuestions((previous) => {
        const seen = new Set(previous.map((item) => item.id));
        return [...previous, ...incoming.filter((item) => !seen.has(item.id))];
      });
      setHasMore(Boolean(payload.hasMore));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити питання.");
    } finally {
      setLoadingMore(false);
    }
  }

  const sessionQuestions = mode === "review"
    ? questions.filter((item) => progress.repeat.includes(item.id))
    : questions.filter((item) => !progress.known.includes(item.id) && !progress.repeat.includes(item.id));
  const current = sessionQuestions.find((item) => item.id === currentId) ?? sessionQuestions[0];
  const currentPosition = current ? sessionQuestions.findIndex((item) => item.id === current.id) + 1 : 0;
  const distractors = current ? distractorsByQuestion[current.id] : null;
  const optionsLoading = Boolean(current && !distractors);
  const options = current && distractors ? buildTrainerOptions(current, distractors) : [];

  useEffect(() => {
    if (!current) return;
    const controller = new AbortController();
    const cacheKey = `qa-trainer-distractors-${current.id}`;
    try {
      const cached = JSON.parse(window.localStorage.getItem(cacheKey) ?? "null");
      if (Array.isArray(cached) && cached.length === 3 && cached.every((item) => typeof item === "string")) {
        queueMicrotask(() => {
          if (!controller.signal.aborted) {
            setDistractorsByQuestion((previous) => ({ ...previous, [current.id]: cached }));
          }
        });
        return () => controller.abort();
      }
    } catch {
      window.localStorage.removeItem(cacheKey);
    }
    fetch(`/api/qa-knowledge-base/questions/${current.id}/quiz-options`, { signal: controller.signal })
      .then(async (response) => ({ response, payload: await response.json() as { distractors?: string[] } }))
      .then(({ response, payload }) => {
        if (!response.ok || !Array.isArray(payload.distractors) || payload.distractors.length !== 3) throw new Error("Invalid distractors");
        if (!controller.signal.aborted) {
          window.localStorage.setItem(cacheKey, JSON.stringify(payload.distractors));
          setDistractorsByQuestion((previous) => ({ ...previous, [current.id]: payload.distractors! }));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDistractorsByQuestion((previous) => ({
            ...previous,
            [current.id]: buildTrainerOptions(current).filter((option) => !option.correct).map((option) => option.text),
          }));
        }
      });
    return () => controller.abort();
  }, [current]);

  function nextQuestion(excludeId?: string) {
    const candidates = sessionQuestions.filter((item) => item.id !== (excludeId ?? current?.id));
    const next = pickRandomQuestion(candidates);
    setCurrentId(next?.id ?? null);
    setSelectedOptionIds([]);
    setResult(null);
    setShowFullAnswer(false);
  }

  function markProgress(kind: keyof TrainerProgress) {
    if (!current) return;
    setProgress((previous) => {
      const next = {
        known: previous.known.filter((id) => id !== current.id),
        repeat: previous.repeat.filter((id) => id !== current.id),
      };
      next[kind] = [...next[kind], current.id];
      window.localStorage.setItem(progressStorageKey, JSON.stringify(next));
      return next;
    });
    nextQuestion(current.id);
  }

  function toggleOption(id: string) {
    if (result) return;
    setSelectedOptionIds((currentIds) => currentIds.includes(id) ? [] : [id]);
  }

  function checkAnswer() {
    const isCorrect = options.find((option) => option.id === selectedOptionIds[0])?.correct === true;
    setResult(isCorrect ? "correct" : "incorrect");
  }

  return (
    <Card className="border-slate-800 bg-slate-950 text-white">
      <CardHeader className="relative z-10 gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="rounded-full bg-white/15 text-white hover:bg-white/15">{t("Тренажер інтерв’ю", "Interview trainer")}</Badge>
          <Badge className="rounded-full bg-emerald-300/20 text-emerald-50 hover:bg-emerald-300/20">{t("Вірно:", "Correct:")} {progress.known.length}</Badge>
          <Badge className="rounded-full bg-amber-300/20 text-amber-50 hover:bg-amber-300/20">{t("Повторити:", "Review:")} {progress.repeat.length}</Badge>
        </div>
          <div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:w-auto sm:min-w-72">
            <CustomSelect value={level} onValueChange={(value) => { setLevel(value as QaKnowledgeBaseLevel); setCurrentId(null); setSelectedOptionIds([]); setResult(null); setShowFullAnswer(false); }} options={levelOptions} ariaLabel={t("Рівень тренажера", "Practice level")} buttonClassName="min-h-10 rounded-lg border-white/20 bg-white/10 text-white hover:bg-white/20" />
            <CustomSelect value={category} onValueChange={(value) => { setCategory(value as "all" | QaKnowledgeBaseCategory); setCurrentId(null); setSelectedOptionIds([]); setResult(null); setShowFullAnswer(false); }} options={categoryOptions} ariaLabel={t("Категорія тренажера", "Practice category")} buttonClassName="min-h-10 rounded-lg border-white/20 bg-white/10 text-white hover:bg-white/20" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 px-4 py-3 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-white/10 p-1">
          <Button type="button" onClick={() => { setMode("new"); setCurrentId(null); setSelectedOptionIds([]); setResult(null); setShowFullAnswer(false); }} className={mode === "new" ? "rounded-xl bg-white text-sky-950 hover:bg-sky-50" : "rounded-xl bg-white/10 text-white hover:bg-white/20"}>{t("Нові питання", "New questions")}</Button>
          <Button type="button" onClick={() => { setMode("review"); setCurrentId(null); setSelectedOptionIds([]); setResult(null); setShowFullAnswer(false); }} className={mode === "review" ? "rounded-xl bg-amber-200 text-amber-950 hover:bg-amber-100" : "rounded-xl bg-white/10 text-white hover:bg-white/20"}>{t("Повторити помилки", "Review mistakes")} ({progress.repeat.length})</Button>
        </div>
        {current ? <div className="w-full text-xs text-slate-300 sm:w-56"><p className="mb-1">{t("Питання", "Question")} {currentPosition} {t("з", "of")} {sessionQuestions.length} · {qaCategoryLabels[current.category]} · {qaLevelLabels[current.level]}</p><div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-sky-400 transition-[width]" style={{ width: `${Math.max(4, (currentPosition / Math.max(1, sessionQuestions.length)) * 100)}%` }} /></div></div> : null}
        </div>
        {loading ? <div className="rounded-2xl bg-white/10 px-4 py-8 text-sm text-sky-100">{t("Завантаження питань…", "Loading questions…")}</div> : null}
        {error ? <div className="rounded-2xl bg-rose-950/35 px-4 py-3 text-sm text-rose-100">{error}</div> : null}
        {!loading && !error && !current ? <div className="rounded-2xl bg-white/10 px-4 py-8 text-sm text-sky-100">{mode === "review" ? t("У черзі повторення немає питань для цього рівня та категорії.", "No questions to review for this level and category.") : t("Усі доступні питання позначено як вивчені або відкладені на повторення.", "All available questions are learned or queued for review.")}{hasMore ? <div className="mt-3"><Button type="button" variant="outline" disabled={loadingMore} onClick={() => void loadMore()} className="border-white/35 bg-transparent text-white hover:bg-white/10 hover:text-white">{loadingMore ? t("Завантаження…", "Loading…") : t("Завантажити більше питань", "Load more questions")}</Button></div> : null}</div> : null}
        {current ? (
          <>
            <div className="space-y-3 rounded-xl border border-white/15 bg-white/5 p-3 sm:p-4">
              <p className="text-base font-semibold leading-6 text-white">{current.question}</p>
            {optionsLoading ? <div className="rounded-2xl bg-white/10 px-4 py-6 text-sm text-sky-100">{t("Готуємо складні варіанти відповідей…", "Preparing answer choices…")}</div> : null}
            {!optionsLoading ? <div className="grid gap-2">{options.map((option, index) => {
              const selected = selectedOptionIds.includes(option.id);
              const revealCorrect = result !== null && option.correct;
              const revealIncorrect = result !== null && selected && !option.correct;
              return <button key={option.id} type="button" aria-pressed={selected} onClick={() => toggleOption(option.id)} className={`flex min-h-12 items-start gap-3 rounded-lg border px-3 py-2 text-left text-sm leading-5 transition ${revealCorrect ? "border-emerald-300 bg-emerald-300/20 text-emerald-50" : revealIncorrect ? "border-rose-300 bg-rose-300/20 text-rose-50" : selected ? "border-blue-400 bg-blue-500/15 text-white" : "border-white/20 bg-slate-950/20 text-sky-50 hover:bg-white/10"}`}><span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-white/15 text-xs font-semibold">{String.fromCharCode(65 + index)}</span><span className="min-w-0 break-words">{option.text}</span></button>;
            })}</div> : null}
            </div>
            {!result && !optionsLoading ? <div className="grid grid-cols-2 gap-2 sm:flex"><Button onClick={checkAnswer} disabled={selectedOptionIds.length !== 1} className="col-span-2 h-10 w-full rounded-lg bg-blue-600 text-white hover:bg-blue-500 sm:col-span-1 sm:w-auto"><CheckCircle2Icon />{t("Підтвердити вибір", "Confirm choice")}</Button><Button variant="outline" onClick={() => setShowFullAnswer(true)} className="h-10 rounded-lg border-white/35 bg-transparent px-2 text-white hover:bg-white/10 hover:text-white sm:px-4">{t("Не знаю", "I don’t know")}<span className="hidden md:inline"> — {t("показати відповідь", "show answer")}</span></Button><Button variant="outline" onClick={() => nextQuestion()} className="h-10 rounded-lg border-white/35 bg-transparent px-2 text-white hover:bg-white/10 hover:text-white sm:ml-auto sm:px-4"><RefreshCwIcon />{t("Пропустити", "Skip")}</Button></div> : null}
            {showFullAnswer && current.answer ? <div className="grid gap-3 rounded-2xl border border-amber-200/50 bg-amber-200/15 p-4"><p className="font-semibold">{t("Повна відповідь", "Full answer")}</p><p className="whitespace-pre-wrap text-sm leading-6">{current.answer.detailedAnswer}</p>{current.answer.commonMistakes.length ? <ul className="list-disc space-y-1 pl-5 text-sm text-amber-50">{current.answer.commonMistakes.map((mistake) => <li key={mistake}>{mistake}</li>)}</ul> : null}<Button onClick={() => markProgress("repeat")} className="w-fit rounded-xl bg-amber-200 text-amber-950 hover:bg-amber-100"><RefreshCwIcon />{t("Додати до повторення", "Add to review")}</Button></div> : null}
            {result && current.answer ? <div className={`grid gap-3 rounded-2xl border p-4 ${result === "correct" ? "border-emerald-300/50 bg-emerald-300/15" : "border-amber-200/50 bg-amber-200/15"}`}><p className="font-semibold">{result === "correct" ? t("Вірно. Це питання більше не з’являтиметься у новій сесії.", "Correct. This question won’t appear in new sessions.") : t("Є помилка. Питання додано до окремої черги повторення.", "Incorrect. This question was added to your review queue.")}</p><div className="rounded-xl bg-slate-950/20 p-4"><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-sky-100">{t("Коротке пояснення", "Short explanation")}</p><p className="whitespace-pre-wrap text-sm leading-6">{current.answer.shortAnswer}</p></div><div className="flex flex-wrap gap-2"><Button onClick={() => markProgress(result === "correct" ? "known" : "repeat")} className="rounded-xl bg-white text-sky-950 hover:bg-sky-50"><ChevronRightIcon />{t("Наступне питання", "Next question")}</Button><Button onClick={() => nextQuestion()} variant="outline" className="rounded-xl border-white/35 bg-transparent text-white hover:bg-white/10 hover:text-white"><RefreshCwIcon />{t("Залишити без оцінки", "Leave ungraded")}</Button></div></div> : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
