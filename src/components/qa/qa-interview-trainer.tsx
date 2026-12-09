"use client";

import { CheckCircle2Icon, ChevronRightIcon, ListChecksIcon, RefreshCwIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { CustomSelect } from "@/components/common/custom-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  { value: "all", label: "Усі категорії" },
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

export function QaInterviewTrainer() {
  const [level, setLevel] = useState<QaKnowledgeBaseLevel>("junior");
  const [category, setCategory] = useState<"all" | QaKnowledgeBaseCategory>("all");
  const [questions, setQuestions] = useState<TrainerQuestion[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [mode, setMode] = useState<"new" | "review">("new");
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [result, setResult] = useState<"correct" | "incorrect" | null>(null);
  const [showFullAnswer, setShowFullAnswer] = useState(false);
  const [distractorsByQuestion, setDistractorsByQuestion] = useState<DistractorsByQuestion>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<TrainerProgress>({ known: [], repeat: [] });

  useEffect(() => {
    const timer = window.setTimeout(() => setProgress(readProgress()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ status: "answered", level });
    if (category !== "all") params.set("category", category);

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/qa-knowledge-base/questions?${params.toString()}`);
        const payload = await response.json() as { questions?: TrainerQuestion[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Не вдалося завантажити питання.");
        if (active) {
          const nextQuestions = (payload.questions ?? []).filter((item) => item.answer);
          const availableIds = new Set(nextQuestions.map((item) => item.id));
          setQuestions(nextQuestions);
          setProgress((previous) => {
            const next = {
              known: previous.known.filter((id) => availableIds.has(id)),
              repeat: previous.repeat.filter((id) => availableIds.has(id)),
            };
            if (next.known.length !== previous.known.length || next.repeat.length !== previous.repeat.length) {
              window.localStorage.setItem(progressStorageKey, JSON.stringify(next));
            }
            return next;
          });
          setCurrentId(null);
          setSelectedOptionIds([]);
          setResult(null);
          setShowFullAnswer(false);
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити питання.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, [category, level]);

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
    let active = true;
    const cacheKey = `qa-trainer-distractors-${current.id}`;
    try {
      const cached = JSON.parse(window.localStorage.getItem(cacheKey) ?? "null");
      if (Array.isArray(cached) && cached.length === 3 && cached.every((item) => typeof item === "string")) {
        queueMicrotask(() => {
          if (active) setDistractorsByQuestion((previous) => ({ ...previous, [current.id]: cached }));
        });
        return () => { active = false; };
      }
    } catch {
      window.localStorage.removeItem(cacheKey);
    }
    fetch(`/api/qa-knowledge-base/questions/${current.id}/quiz-options`)
      .then(async (response) => ({ response, payload: await response.json() as { distractors?: string[] } }))
      .then(({ response, payload }) => {
        if (!response.ok || !Array.isArray(payload.distractors) || payload.distractors.length !== 3) throw new Error("Invalid distractors");
        if (active) {
          window.localStorage.setItem(cacheKey, JSON.stringify(payload.distractors));
          setDistractorsByQuestion((previous) => ({ ...previous, [current.id]: payload.distractors! }));
        }
      })
      .catch(() => {
        if (active) setDistractorsByQuestion((previous) => ({ ...previous, [current.id]: buildTrainerOptions(current).filter((option) => !option.correct).map((option) => option.text) }));
      });
    return () => { active = false; };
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
    <Card className="overflow-hidden border-slate-800 bg-slate-950 text-white">
      <CardHeader className="gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="rounded-full bg-white/15 text-white hover:bg-white/15">Тренажер інтерв’ю</Badge>
          <Badge className="rounded-full bg-emerald-300/20 text-emerald-50 hover:bg-emerald-300/20">Вірно: {progress.known.length}</Badge>
          <Badge className="rounded-full bg-amber-300/20 text-amber-50 hover:bg-amber-300/20">Повторити: {progress.repeat.length}</Badge>
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <CardTitle className="text-2xl text-white">Відповідайте як на співбесіді</CardTitle>
            <CardDescription className="mt-2 max-w-2xl text-sky-100">Оберіть один коректний варіант відповіді. Три інші містять типові помилки або неповний підхід.</CardDescription>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <CustomSelect value={level} onValueChange={(value) => setLevel(value as QaKnowledgeBaseLevel)} options={levelOptions} ariaLabel="Рівень тренажера" buttonClassName="h-10 min-w-36 rounded-xl border-white/20 bg-white/10 text-white hover:bg-white/20" />
            <CustomSelect value={category} onValueChange={(value) => setCategory(value as "all" | QaKnowledgeBaseCategory)} options={categoryOptions} ariaLabel="Категорія тренажера" buttonClassName="h-10 min-w-44 rounded-xl border-white/20 bg-white/10 text-white hover:bg-white/20" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => { setMode("new"); setCurrentId(null); setSelectedOptionIds([]); setResult(null); setShowFullAnswer(false); }} className={mode === "new" ? "rounded-xl bg-white text-sky-950 hover:bg-sky-50" : "rounded-xl bg-white/10 text-white hover:bg-white/20"}>Нові питання</Button>
          <Button type="button" onClick={() => { setMode("review"); setCurrentId(null); setSelectedOptionIds([]); setResult(null); setShowFullAnswer(false); }} className={mode === "review" ? "rounded-xl bg-amber-200 text-amber-950 hover:bg-amber-100" : "rounded-xl bg-white/10 text-white hover:bg-white/20"}>Повторити помилки ({progress.repeat.length})</Button>
          <a href="#qa-questions-list" className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/35 bg-transparent px-4 text-sm font-medium text-white transition hover:bg-white/10"><ListChecksIcon className="size-4" />До списку питань</a>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        {current ? <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-sky-400 transition-[width]" style={{ width: `${Math.max(4, (currentPosition / Math.max(1, sessionQuestions.length)) * 100)}%` }} /></div> : null}
        {loading ? <div className="rounded-2xl bg-white/10 px-4 py-8 text-sm text-sky-100">Завантаження питань…</div> : null}
        {error ? <div className="rounded-2xl bg-rose-950/35 px-4 py-3 text-sm text-rose-100">{error}</div> : null}
        {!loading && !error && !current ? <div className="rounded-2xl bg-white/10 px-4 py-8 text-sm text-sky-100">{mode === "review" ? "У черзі повторення немає питань для цього рівня та категорії." : "Усі доступні питання позначено як вивчені або відкладені на повторення."}</div> : null}
        {current ? (
          <>
            <div className="rounded-2xl bg-white px-5 py-5 text-slate-950 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2 text-xs font-medium text-slate-500"><span>Питання {currentPosition} з {sessionQuestions.length}</span><span>{qaCategoryLabels[current.category]} · {qaLevelLabels[current.level]}</span></div>
              <p className="text-lg font-semibold leading-7">{current.question}</p>
            </div>
            {optionsLoading ? <div className="rounded-2xl bg-white/10 px-4 py-6 text-sm text-sky-100">Готуємо складні варіанти відповідей…</div> : null}
            {!optionsLoading ? <div className="grid gap-2">{options.map((option, index) => {
              const selected = selectedOptionIds.includes(option.id);
              const revealCorrect = result !== null && option.correct;
              const revealIncorrect = result !== null && selected && !option.correct;
              return <button key={option.id} type="button" onClick={() => toggleOption(option.id)} className={`min-h-12 rounded-2xl border p-3.5 text-left text-sm leading-6 transition ${revealCorrect ? "border-emerald-300 bg-emerald-300/20 text-emerald-50" : revealIncorrect ? "border-rose-300 bg-rose-300/20 text-rose-50" : selected ? "border-white bg-white/15 text-white" : "border-white/20 bg-slate-950/20 text-sky-50 hover:bg-white/10"}`}><span className="mr-3 inline-flex size-7 shrink-0 align-middle items-center justify-center rounded-lg border border-current text-xs font-semibold">{selected ? "✓" : String.fromCharCode(65 + index)}</span>{option.text}</button>;
            })}</div> : null}
            {!result && !optionsLoading ? <div className="grid grid-cols-2 gap-2 sm:flex"><Button onClick={checkAnswer} disabled={selectedOptionIds.length !== 1} className="col-span-2 h-11 w-full rounded-xl bg-white text-sky-950 hover:bg-sky-50 sm:col-span-1 sm:w-auto"><CheckCircle2Icon />Підтвердити вибір</Button><Button variant="outline" onClick={() => setShowFullAnswer(true)} className="h-11 rounded-xl border-white/35 bg-transparent px-2 text-white hover:bg-white/10 hover:text-white sm:px-4">Не знаю</Button><Button variant="outline" onClick={() => nextQuestion()} className="h-11 rounded-xl border-white/35 bg-transparent px-2 text-white hover:bg-white/10 hover:text-white sm:ml-auto sm:px-4"><RefreshCwIcon />Пропустити</Button></div> : null}
            {showFullAnswer && current.answer ? <div className="grid gap-3 rounded-2xl border border-amber-200/50 bg-amber-200/15 p-4"><p className="font-semibold">Повна відповідь</p><p className="whitespace-pre-wrap text-sm leading-6">{current.answer.detailedAnswer}</p>{current.answer.commonMistakes.length ? <ul className="list-disc space-y-1 pl-5 text-sm text-amber-50">{current.answer.commonMistakes.map((mistake) => <li key={mistake}>{mistake}</li>)}</ul> : null}<Button onClick={() => markProgress("repeat")} className="w-fit rounded-xl bg-amber-200 text-amber-950 hover:bg-amber-100"><RefreshCwIcon />Додати до повторення</Button></div> : null}
            {result && current.answer ? <div className={`grid gap-3 rounded-2xl border p-4 ${result === "correct" ? "border-emerald-300/50 bg-emerald-300/15" : "border-amber-200/50 bg-amber-200/15"}`}><p className="font-semibold">{result === "correct" ? "Вірно. Це питання більше не з’являтиметься у новій сесії." : "Є помилка. Питання додано до окремої черги повторення."}</p><div className="rounded-xl bg-slate-950/20 p-4"><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-sky-100">Коротке пояснення</p><p className="whitespace-pre-wrap text-sm leading-6">{current.answer.shortAnswer}</p></div><div className="flex flex-wrap gap-2"><Button onClick={() => markProgress(result === "correct" ? "known" : "repeat")} className="rounded-xl bg-white text-sky-950 hover:bg-sky-50"><ChevronRightIcon />Наступне питання</Button><Button onClick={() => nextQuestion()} variant="outline" className="rounded-xl border-white/35 bg-transparent text-white hover:bg-white/10 hover:text-white"><RefreshCwIcon />Залишити без оцінки</Button></div></div> : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
