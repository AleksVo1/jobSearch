"use client";

import { CheckCircle2Icon, ChevronRightIcon, EyeIcon, ListChecksIcon, RefreshCwIcon, RotateCcwIcon } from "lucide-react";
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

export function QaInterviewTrainer() {
  const [level, setLevel] = useState<QaKnowledgeBaseLevel>("junior");
  const [category, setCategory] = useState<"all" | QaKnowledgeBaseCategory>("all");
  const [questions, setQuestions] = useState<TrainerQuestion[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [mode, setMode] = useState<"new" | "review">("new");
  const [answerDraft, setAnswerDraft] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<TrainerProgress>({ known: [], repeat: [] });

  useEffect(() => setProgress(readProgress()), []);

  useEffect(() => {
    if (!questions.length) return;
    const availableIds = new Set(questions.map((item) => item.id));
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
  }, [questions]);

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
          setQuestions((payload.questions ?? []).filter((item) => item.answer));
          setCurrentId(null);
          setAnswerDraft("");
          setRevealed(false);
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

  function nextQuestion(excludeId?: string) {
    const candidates = sessionQuestions.filter((item) => item.id !== (excludeId ?? current?.id));
    const next = candidates[Math.floor(Math.random() * candidates.length)] ?? null;
    setCurrentId(next?.id ?? null);
    setAnswerDraft("");
    setRevealed(false);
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

  return (
    <Card className="overflow-hidden border-none bg-[linear-gradient(135deg,#172554_0%,#075985_50%,#ecfeff_100%)] text-white shadow-lg">
      <CardHeader className="gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="rounded-full bg-white/15 text-white hover:bg-white/15">Тренажер інтерв’ю</Badge>
          <Badge className="rounded-full bg-emerald-300/20 text-emerald-50 hover:bg-emerald-300/20">Вірно: {progress.known.length}</Badge>
          <Badge className="rounded-full bg-amber-300/20 text-amber-50 hover:bg-amber-300/20">Повторити: {progress.repeat.length}</Badge>
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <CardTitle className="text-2xl text-white">Відповідайте як на співбесіді</CardTitle>
            <CardDescription className="mt-2 max-w-2xl text-sky-100">Сформулюйте відповідь самостійно, потім відкрийте короткий, співбесідний або детальний варіант для обраного рівня.</CardDescription>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <CustomSelect value={level} onValueChange={(value) => setLevel(value as QaKnowledgeBaseLevel)} options={levelOptions} ariaLabel="Рівень тренажера" buttonClassName="h-10 min-w-36 rounded-xl border-white/20 bg-white/10 text-white hover:bg-white/20" />
            <CustomSelect value={category} onValueChange={(value) => setCategory(value as "all" | QaKnowledgeBaseCategory)} options={categoryOptions} ariaLabel="Категорія тренажера" buttonClassName="h-10 min-w-44 rounded-xl border-white/20 bg-white/10 text-white hover:bg-white/20" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => { setMode("new"); setCurrentId(null); setAnswerDraft(""); setRevealed(false); }} className={mode === "new" ? "rounded-xl bg-white text-sky-950 hover:bg-sky-50" : "rounded-xl bg-white/10 text-white hover:bg-white/20"}>Нові питання</Button>
          <Button type="button" onClick={() => { setMode("review"); setCurrentId(null); setAnswerDraft(""); setRevealed(false); }} className={mode === "review" ? "rounded-xl bg-amber-200 text-amber-950 hover:bg-amber-100" : "rounded-xl bg-white/10 text-white hover:bg-white/20"}>Повторити помилки ({progress.repeat.length})</Button>
          <a href="#qa-questions-list" className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/35 bg-transparent px-4 text-sm font-medium text-white transition hover:bg-white/10"><ListChecksIcon className="size-4" />До списку питань</a>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        {loading ? <div className="rounded-2xl bg-white/10 px-4 py-8 text-sm text-sky-100">Завантаження питань…</div> : null}
        {error ? <div className="rounded-2xl bg-rose-950/35 px-4 py-3 text-sm text-rose-100">{error}</div> : null}
        {!loading && !error && !current ? <div className="rounded-2xl bg-white/10 px-4 py-8 text-sm text-sky-100">{mode === "review" ? "У черзі повторення немає питань для цього рівня та категорії." : "Усі доступні питання позначено як вивчені або відкладені на повторення."}</div> : null}
        {current ? (
          <>
            <div className="rounded-2xl bg-white px-5 py-5 text-slate-950 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500"><span>Питання {currentPosition} з {sessionQuestions.length}</span><span>•</span><span>{qaCategoryLabels[current.category]}</span><span>•</span><span>{qaLevelLabels[current.level]}</span></div>
              <p className="text-lg font-semibold leading-7">{current.question}</p>
            </div>
            <textarea value={answerDraft} onChange={(event) => setAnswerDraft(event.target.value)} placeholder="Сформулюйте свою відповідь. Вона не надсилається на сервер." className="min-h-28 w-full rounded-2xl border border-white/20 bg-slate-950/20 px-4 py-3 text-sm text-white placeholder:text-sky-100/65 outline-none transition focus:border-white/60" />
            {!revealed ? <div className="flex flex-wrap gap-2"><Button onClick={() => setRevealed(true)} className="rounded-xl bg-white text-sky-950 hover:bg-sky-50"><EyeIcon />Порівняти з відповіддю</Button><Button variant="outline" onClick={() => nextQuestion()} className="rounded-xl border-white/35 bg-transparent text-white hover:bg-white/10 hover:text-white"><RefreshCwIcon />Інше питання</Button></div> : null}
            {revealed && current.answer ? <div className="grid gap-3 rounded-2xl border border-white/20 bg-slate-950/20 p-4">
              <div className="rounded-xl bg-white/10 p-4"><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-sky-200">Коротка відповідь</p><p className="whitespace-pre-wrap text-sm leading-6">{current.answer.shortAnswer}</p></div>
              {current.answer.interviewAnswer ? <div className="rounded-xl bg-white/10 p-4"><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-sky-200">Варіант для співбесіди</p><p className="whitespace-pre-wrap text-sm leading-6">{current.answer.interviewAnswer}</p></div> : null}
              <details className="rounded-xl bg-white/10 p-4"><summary className="cursor-pointer font-semibold">Детальний розбір і типові помилки</summary><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-sky-50">{current.answer.detailedAnswer}</p>{current.answer.commonMistakes.length ? <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-sky-100">{current.answer.commonMistakes.map((mistake) => <li key={mistake}>{mistake}</li>)}</ul> : null}</details>
              <div className="flex flex-wrap gap-2"><Button onClick={() => markProgress("known")} className="rounded-xl bg-emerald-400 text-emerald-950 hover:bg-emerald-300"><CheckCircle2Icon />Знаю відповідь</Button><Button onClick={() => markProgress("repeat")} variant="outline" className="rounded-xl border-amber-200/50 bg-transparent text-amber-50 hover:bg-amber-100/15 hover:text-amber-50"><RotateCcwIcon />Повторити пізніше</Button><Button onClick={() => nextQuestion()} variant="outline" className="rounded-xl border-white/35 bg-transparent text-white hover:bg-white/10 hover:text-white"><ChevronRightIcon />Наступне</Button></div>
            </div> : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
