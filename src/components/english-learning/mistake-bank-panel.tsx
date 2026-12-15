"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  EyeIcon,
  MessageSquareTextIcon,
  MicIcon,
  PlusIcon,
  RepeatIcon,
  RotateCcwIcon,
  SparklesIcon,
} from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  isMistakeDrillMatch,
  type EnglishMistakeItem,
  type EnglishMistakeSummary,
  type MistakeOrigin,
} from "@/features/english-learning/mistakes";
import { cn } from "@/lib/utils";

import { headingClass, panel } from "./english-workspace";
import { ListenButton } from "./listen-button";

const originLabels: Record<MistakeOrigin, { uk: string; en: string }> = {
  grammar: { uk: "Граматика", en: "Grammar" },
  speaking: { uk: "Speaking", en: "Speaking" },
  coach: { uk: "Коуч", en: "Coach" },
};

const originTone: Record<MistakeOrigin, string> = {
  grammar: "bg-accent text-accent-foreground border-border",
  speaking: "bg-success text-success-foreground border-border",
  coach: "bg-info text-info-foreground border-border",
};

export function MistakeBankPanel({ signedIn }: { signedIn: boolean }) {
  const { language } = useLanguage();
  const uk = language === "uk";

  const [summary, setSummary] = useState<EnglishMistakeSummary>({
    items: [],
    counts: { active: 0, mastered: 0, total: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"active" | "mastered" | "all">("active");
  const [originFilter, setOriginFilter] = useState<"all" | MistakeOrigin>("all");

  // Per-mistake interactive active-recall drill state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Quick manual add form
  const [adding, setAdding] = useState(false);
  const [newOriginal, setNewOriginal] = useState("");
  const [newCorrected, setNewCorrected] = useState("");
  const [newNote, setNewNote] = useState("");
  const [savingNew, setSavingNew] = useState(false);

  const loadMistakes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/english-learning/mistakes?limit=80", {
        cache: "no-store",
      });
      if (!response.ok) {
        setError(
          uk
            ? "Не вдалося завантажити банк помилок. Спробуйте оновити сторінку."
            : "Could not load your mistake bank. Please try refreshing."
        );
        return;
      }
      const data = (await response.json()) as EnglishMistakeSummary;
      setSummary({
        items: data.items ?? [],
        counts: data.counts ?? { active: 0, mastered: 0, total: 0 },
      });
    } catch {
      setError(
        uk
          ? "Помилка з'єднання під час завантаження банку помилок."
          : "Network error while loading your mistake bank."
      );
    } finally {
      setLoading(false);
    }
  }, [uk]);

  useEffect(() => {
    void loadMistakes();
  }, [loadMistakes]);

  const filteredItems = useMemo(() => {
    return summary.items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (originFilter !== "all" && item.origin !== originFilter) return false;
      return true;
    });
  }, [summary.items, statusFilter, originFilter]);

  async function toggleStatus(item: EnglishMistakeItem, nextStatus: "active" | "mastered") {
    setBusyId(item.id);
    setError(null);
    try {
      const response = await fetch(`/api/english-learning/mistakes/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) {
        setError(
          response.status === 401
            ? uk
              ? "Увійдіть у профіль, щоб зберігати прогрес банку помилок."
              : "Sign in to save mistake bank progress."
            : uk
              ? "Не вдалося оновити статус помилки."
              : "Could not update mistake status."
        );
        return;
      }
      const payload = (await response.json()) as { item?: EnglishMistakeItem };
      if (!payload.item) return;
      const updated = payload.item;
      setSummary((current) => {
        const items = current.items.map((entry) => (entry.id === updated.id ? updated : entry));
        const active = items.filter((entry) => entry.status === "active").length;
        const mastered = items.filter((entry) => entry.status === "mastered").length;
        return { items, counts: { active, mastered, total: items.length } };
      });
    } catch {
      setError(uk ? "Не вдалося оновити статус." : "Could not update status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddMistake(event: React.FormEvent) {
    event.preventDefault();
    if (!newOriginal.trim() || !newCorrected.trim() || savingNew) return;
    setSavingNew(true);
    setError(null);
    try {
      const response = await fetch("/api/english-learning/mistakes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalText: newOriginal.trim(),
          correctedText: newCorrected.trim(),
          explanationUk: newNote.trim() || undefined,
          errorCategory: "coach:custom",
          origin: "coach",
        }),
      });
      if (!response.ok) {
        setError(
          response.status === 401
            ? uk
              ? "Увійдіть у профіль, щоб додавати власні помилки."
              : "Sign in to save custom mistakes."
            : uk
              ? "Не вдалося зберегти запис."
              : "Could not save this entry."
        );
        return;
      }
      setNewOriginal("");
      setNewCorrected("");
      setNewNote("");
      setAdding(false);
      await loadMistakes();
    } catch {
      setError(uk ? "Не вдалося зберегти запис." : "Could not save this entry.");
    } finally {
      setSavingNew(false);
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5" data-native-i18n>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0">
          <Badge className="rounded-md bg-warning text-warning-foreground hover:bg-warning">
            <RepeatIcon className="mr-1 size-3.5" aria-hidden />
            {uk ? "Замкнений цикл повторення" : "Error-driven review loop"}
          </Badge>
          <h1 className={cn(headingClass, "mt-2")}>
            {uk ? "Банк помилок" : "Mistake bank"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            {uk
              ? "Усі помилки з Граматики, Speaking Studio та English Coach збираються тут. Пригадайте правильну форму, прослухайте її вголос (shadowing) і переведіть у «Засвоєно»."
              : "Every correction from Grammar, Speaking Studio, and English Coach lands here. Recall the right phrasing, shadow it aloud, and mark it mastered."}
          </p>
        </div>
        <Button
          type="button"
          variant={adding ? "outline" : "default"}
          size="sm"
          onClick={() => setAdding((value) => !value)}
        >
          <PlusIcon className="size-4" aria-hidden />
          {uk ? "Додати помилку" : "Add mistake"}
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatCard
          label={uk ? "На повторення" : "Active to fix"}
          value={summary.counts.active}
          tone="text-warning-foreground"
        />
        <StatCard
          label={uk ? "Засвоєно" : "Mastered"}
          value={summary.counts.mastered}
          tone="text-success-foreground"
        />
        <StatCard
          label={uk ? "Усього зафіксовано" : "Total logged"}
          value={summary.counts.total}
          tone="text-foreground"
        />
      </div>

      {adding ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {uk ? "Зберегти власну фразу для відпрацювання" : "Save a phrasing mistake to drill"}
            </CardTitle>
            <CardDescription>
              {uk
                ? "Наприклад, речення зі співбесіди, дейлі чи листування в Slack, яке хочеться закріпити."
                : "Capture a tricky sentence from an interview, standup, or Slack thread to drill until automatic."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(event) => void handleAddMistake(event)} className="grid gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium">
                  {uk ? "Як сказали / написали (помилка)" : "Original phrasing"}
                  <input
                    lang="en"
                    required
                    maxLength={400}
                    value={newOriginal}
                    onChange={(event) => setNewOriginal(event.target.value)}
                    placeholder="e.g. I am agree with this approach"
                    className="min-h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/40"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  {uk ? "Правильний варіант англійською" : "Correct English version"}
                  <input
                    lang="en"
                    required
                    maxLength={400}
                    value={newCorrected}
                    onChange={(event) => setNewCorrected(event.target.value)}
                    placeholder="e.g. I agree with this approach."
                    className="min-h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/40"
                  />
                </label>
              </div>
              <label className="grid gap-1.5 text-sm font-medium">
                {uk ? "Коротке пояснення або правило (необов'язково)" : "Short rule or note (optional)"}
                <input
                  maxLength={400}
                  value={newNote}
                  onChange={(event) => setNewNote(event.target.value)}
                  placeholder={uk ? "Agree — це дієслово, тому am не потрібне" : "Agree is a verb, so omit 'am'"}
                  className="min-h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/40"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={savingNew || !newOriginal.trim() || !newCorrected.trim()}>
                  {savingNew ? (uk ? "Зберігаємо…" : "Saving…") : uk ? "Зберегти в банк" : "Save to bank"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setAdding(false)}>
                  {uk ? "Скасувати" : "Cancel"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-card px-4 py-3 text-sm text-foreground"
        >
          <AlertCircleIcon className="size-4 shrink-0 text-destructive" aria-hidden />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={uk ? "Статус" : "Status"}>
          {(
            [
              ["active", uk ? `Активні (${summary.counts.active})` : `Active (${summary.counts.active})`],
              ["mastered", uk ? `Засвоєні (${summary.counts.mastered})` : `Mastered (${summary.counts.mastered})`],
              ["all", uk ? `Усі (${summary.counts.total})` : `All (${summary.counts.total})`],
            ] as const
          ).map(([id, label]) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant={statusFilter === id ? "default" : "outline"}
              onClick={() => setStatusFilter(id)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label={uk ? "Джерело" : "Source"}>
          {(["all", "speaking", "grammar", "coach"] as const).map((origin) => (
            <Button
              key={origin}
              type="button"
              size="sm"
              variant={originFilter === origin ? "secondary" : "ghost"}
              onClick={() => setOriginFilter(origin)}
            >
              {origin === "all"
                ? uk
                  ? "Усі джерела"
                  : "All sources"
                : originLabels[origin][language]}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3">
          <div className="h-32 rounded-2xl bg-muted motion-safe:animate-pulse" />
          <div className="h-32 rounded-2xl bg-muted motion-safe:animate-pulse" />
        </div>
      ) : filteredItems.length === 0 ? (
        <section className={cn(panel, "grid gap-4 p-6 text-center")}>
          <SparklesIcon className="mx-auto size-8 text-primary" aria-hidden />
          <div className="space-y-1">
            <h2 className="text-lg font-bold">
              {statusFilter === "active" && summary.counts.mastered > 0
                ? uk
                  ? "Усі активні помилки відпрацьовано!"
                  : "All active mistakes are mastered!"
                : uk
                  ? "Банк помилок поки що порожній"
                  : "Your mistake bank is empty"}
            </h2>
            <p className="mx-auto max-w-xl text-sm text-muted-foreground">
              {uk
                ? "Потренуйтеся у Граматиці, Speaking Studio або English Coach — система автоматично збереже неточності сюди для активного повторення."
                : "Practise in Grammar, Speaking Studio, or English Coach — any corrections will appear here automatically for active recall."}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Link
              href="/english-learning?tab=speaking"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-95"
            >
              <MicIcon className="size-4" aria-hidden />
              {uk ? "До Speaking Studio" : "Go to Speaking"}
              <ArrowRightIcon className="size-4" aria-hidden />
            </Link>
            <Link
              href="/english-learning?tab=grammar"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <BookOpenIcon className="size-4" aria-hidden />
              {uk ? "До Граматики" : "Go to Grammar"}
            </Link>
            {signedIn ? (
              <Link
                href="/english-learning?tab=coach"
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
              >
                <MessageSquareTextIcon className="size-4" aria-hidden />
                {uk ? "До AI Коуча" : "Go to Coach"}
              </Link>
            ) : null}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredItems.map((item) => {
            const draft = answers[item.id] ?? "";
            const isChecked = Boolean(checked[item.id]);
            const isMatch = isChecked && isMistakeDrillMatch(draft, item.correctedText);
            const showAnswer = item.status === "mastered" || Boolean(revealed[item.id]) || isMatch;

            return (
              <Card key={item.id} className="overflow-hidden">
                <CardContent className="grid gap-3.5 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className={originTone[item.origin]}>
                        {originLabels[item.origin][language]}
                      </Badge>
                      {item.occurrenceCount > 1 ? (
                        <Badge variant="outline" className="border-border bg-warning text-warning-foreground">
                          <RepeatIcon className="mr-1 size-3" aria-hidden />
                          ×{item.occurrenceCount}
                        </Badge>
                      ) : null}
                      {item.status === "mastered" ? (
                        <Badge variant="outline" className="border-border bg-success text-success-foreground">
                          <CheckCircle2Icon className="mr-1 size-3" aria-hidden />
                          {uk ? "Засвоєно" : "Mastered"}
                        </Badge>
                      ) : null}
                    </div>
                    {item.topicId ? (
                      <Link
                        href={`/english-learning/grammar/${item.topicId}`}
                        className="text-xs font-semibold text-primary underline underline-offset-4"
                      >
                        {uk ? "Відкрити правило" : "Open grammar topic"}
                      </Link>
                    ) : null}
                  </div>

                  <div className="rounded-xl bg-muted/70 px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      {uk ? "Було (виправте по пам'яті)" : "Original (fix from memory)"}
                    </p>
                    <p lang="en" className="mt-1 text-sm font-medium text-foreground line-through decoration-rose-500/70">
                      {item.originalText}
                    </p>
                  </div>

                  {item.explanationUk ? (
                    <p className="text-xs leading-5 text-muted-foreground">
                      <strong className="text-foreground">{uk ? "Підказка: " : "Tip: "}</strong>
                      {item.explanationUk}
                    </p>
                  ) : null}

                  {item.status === "active" ? (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (!draft.trim()) return;
                        setChecked((current) => ({ ...current, [item.id]: true }));
                      }}
                      className="flex flex-col gap-2 sm:flex-row"
                    >
                      <input
                        lang="en"
                        value={draft}
                        onChange={(event) => {
                          setAnswers((current) => ({ ...current, [item.id]: event.target.value }));
                          setChecked((current) => ({ ...current, [item.id]: false }));
                        }}
                        aria-label={uk ? "Правильний варіант" : "Corrected phrasing"}
                        placeholder={
                          uk
                            ? "Введіть правильний варіант англійською…"
                            : "Type the corrected English sentence…"
                        }
                        className="min-h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/40"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" variant="outline" disabled={!draft.trim()}>
                          {uk ? "Перевірити" : "Check"}
                        </Button>
                        {!showAnswer ? (
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() =>
                              setRevealed((current) => ({ ...current, [item.id]: true }))
                            }
                          >
                            <EyeIcon className="size-4" aria-hidden />
                            {uk ? "Показати" : "Reveal"}
                          </Button>
                        ) : null}
                      </div>
                    </form>
                  ) : null}

                  {isChecked ? (
                    <div
                      role="status"
                      className={cn(
                        "rounded-xl px-3.5 py-2.5 text-xs font-medium",
                        isMatch
                          ? "bg-success text-success-foreground"
                          : "bg-warning text-warning-foreground"
                      )}
                    >
                      {isMatch
                        ? uk
                          ? "Точно! Проговоріть речення вголос 2–3 рази для закріплення."
                          : "Spot on! Say it aloud 2–3 times to lock it in."
                        : uk
                          ? "Ще є розбіжність. Звірте з правильним варіантом нижче та спробуйте ще раз."
                          : "Not quite yet. Compare with the model answer below and retry."}
                    </div>
                  ) : null}

                  {showAnswer || isChecked ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-success/35 px-3.5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                          {uk ? "Правильний варіант" : "Model answer"}
                        </p>
                        <p lang="en" className="mt-0.5 text-sm font-semibold text-foreground">
                          {item.correctedText}
                        </p>
                      </div>
                      <ListenButton text={item.correctedText} showSlow compact />
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/70 pt-3">
                    {item.status === "active" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant={isMatch ? "default" : "outline"}
                        disabled={busyId === item.id}
                        onClick={() => void toggleStatus(item, "mastered")}
                      >
                        <CheckCircle2Icon className="size-4" aria-hidden />
                        {uk ? "Позначити як засвоєне" : "Mark as mastered"}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId === item.id}
                        onClick={() => void toggleStatus(item, "active")}
                      >
                        <RotateCcwIcon className="size-4" aria-hidden />
                        {uk ? "Повернути на повторення" : "Return to active review"}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={cn(panel, "p-3.5 sm:p-4")}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-bold tabular-nums", tone)}>{value}</p>
    </div>
  );
}
