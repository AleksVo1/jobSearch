"use client";

import * as React from "react";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  LightbulbIcon,
  MessageSquareTextIcon,
  RepeatIcon,
  RotateCcwIcon,
  SendIcon,
  SparklesIcon,
} from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type EnglishCoachCategory,
  type EnglishCoachDifficulty,
  type EnglishCoachFocus,
  type EnglishCoachLearnType,
  type EnglishCoachPattern,
  type EnglishCoachResponse,
  englishCoachPatternSchema,
  englishCoachScenarios,
} from "@/features/english-learning/coach";
import { cn } from "@/lib/utils";

interface CoachTurn {
  id: string;
  userMessage: string;
  reply: EnglishCoachResponse;
  createdAt: string;
}

const PATTERNS_STORAGE_KEY = "jobsearch.english-coach.patterns.v1";

const categoryStyles: Record<EnglishCoachCategory, string> = {
  Spelling: "border-rose-200 bg-rose-50 text-rose-800",
  Grammar: "border-amber-200 bg-amber-50 text-amber-900",
  "Word Choice": "border-sky-200 bg-sky-50 text-sky-800",
  Punctuation: "border-slate-200 bg-slate-100 text-slate-700",
  Expression: "border-indigo-200 bg-indigo-50 text-indigo-800",
};

const learnLabels: Record<
  EnglishCoachLearnType,
  { uk: string; en: string }
> = {
  phrase_of_the_day: { uk: "Фраза дня", en: "Phrase of the day" },
  grammar_tip: { uk: "Граматична порада", en: "Grammar tip" },
  level_up: { uk: "Level up", en: "Level up" },
  common_mistake: { uk: "Типова помилка", en: "Common mistake" },
};

const copy = {
  uk: {
    badge: "English Coach v2",
    title: "English Coach — практика в живому діалозі",
    description:
      "Пишіть звичайні робочі питання або повідомлення англійською: коуч спершу відповість по суті, потім м'яко виправить помилки (до 5 за раз), відстежить повторювані патерни та підкаже 1 нову фразу або правило.",
    difficultyLabel: "Рівень",
    difficulties: {
      auto: "Авто",
      beginner: "Beginner",
      intermediate: "Intermediate",
      advanced: "Advanced",
    },
    focusLabel: "Фокус",
    focuses: {
      balanced: "Баланс",
      grammar: "Граматика",
      natural: "Природність",
      workplace: "Робота / IT",
    },
    maxLabel: "Макс. правок",
    reset: "Очистити чат",
    recurringTitle: "Повторювані патерни",
    recurringEmpty: "Поки що без повторюваних помилок",
    clearPatterns: "Скинути",
    scenariosLabel: "Швидкі сценарії для старту",
    placeholder:
      "Напишіть англійською будь-яке питання, статус для менеджера або фразу зі стендапу... (Ctrl/⌘ + Enter для відправки)",
    send: "Надіслати",
    sending: "Коуч аналізує...",
    you: "Ви",
    coach: "English Coach",
    correctionsTitle: "English Corrections",
    recurringBadge: "Повторювана помилка",
    omittedNote: "Частину дрібних правок пропущено, щоб не перевантажувати.",
    exampleLabel: "Приклад",
    detectedLevel: "Визначений рівень",
    emptyStateTitle: "Почніть короткий діалог англійською",
    emptyStateHint:
      "Оберіть готовий сценарій вище або напишіть власне речення — коуч відповість по суті й розбере формулювання.",
  },
  en: {
    badge: "English Coach v2",
    title: "English Coach — practice through real conversation",
    description:
      "Write real work questions or messages in English: the coach answers first, gently fixes up to 5 key mistakes, tracks recurring patterns, and teaches one new tip or phrase every turn.",
    difficultyLabel: "Level",
    difficulties: {
      auto: "Auto",
      beginner: "Beginner",
      intermediate: "Intermediate",
      advanced: "Advanced",
    },
    focusLabel: "Focus",
    focuses: {
      balanced: "Balanced",
      grammar: "Grammar",
      natural: "Natural phrasing",
      workplace: "Workplace / IT",
    },
    maxLabel: "Max fixes",
    reset: "Reset chat",
    recurringTitle: "Recurring patterns",
    recurringEmpty: "No recurring mistakes tracked yet",
    clearPatterns: "Clear",
    scenariosLabel: "Quick starter scenarios",
    placeholder:
      "Write any English question, Slack update, or standup message... (Ctrl/⌘ + Enter to send)",
    send: "Send",
    sending: "Coaching...",
    you: "You",
    coach: "English Coach",
    correctionsTitle: "English Corrections",
    recurringBadge: "Recurring pattern",
    omittedNote: "A few minor issues were omitted to keep feedback focused.",
    exampleLabel: "Example",
    detectedLevel: "Detected level",
    emptyStateTitle: "Start a short conversation in English",
    emptyStateHint:
      "Pick a starter scenario above or write your own message — the coach answers first, then gives focused feedback.",
  },
} as const;

function mergePatterns(
  current: EnglishCoachPattern[],
  reply: EnglishCoachResponse
): EnglishCoachPattern[] {
  const map = new Map<string, EnglishCoachPattern>();
  for (const item of current) {
    map.set(`${item.category}:${item.patternKey.toLowerCase()}`, { ...item });
  }
  for (const correction of reply.corrections) {
    const key = `${correction.category}:${correction.patternKey.toLowerCase()}`;
    const existing = map.get(key);
    if (existing) {
      existing.count = Math.min(100, existing.count + 1);
    } else {
      map.set(key, {
        category: correction.category,
        patternKey: correction.patternKey,
        count: 1,
      });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
}

export function EnglishCoachPanel({ userId }: { userId: string }) {
  const storageKey = `${PATTERNS_STORAGE_KEY}:${userId}`;
  const { language } = useLanguage();
  const text = copy[language];

  const [difficulty, setDifficulty] =
    React.useState<EnglishCoachDifficulty>("auto");
  const [focus, setFocus] = React.useState<EnglishCoachFocus>("workplace");
  const [maxCorrections, setMaxCorrections] = React.useState<3 | 5>(5);
  const [message, setMessage] = React.useState("");
  const [turns, setTurns] = React.useState<CoachTurn[]>([]);
  const subscribe = React.useCallback((notify: () => void) => {
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === storageKey) notify();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [storageKey]);
  const rawPatterns = React.useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null
  );
  const patterns = React.useMemo(() => {
    if (!rawPatterns) return [];
    try {
      return englishCoachPatternSchema.array().max(20).parse(JSON.parse(rawPatterns));
    } catch {
      return [];
    }
  }, [rawPatterns]);
  const [isSending, setIsSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const persistPatterns = React.useCallback((next: EnglishCoachPattern[]) => {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(storageKey, serialized);
      window.dispatchEvent(new StorageEvent("storage", { key: storageKey }));
    } catch {
      // Storage may be unavailable in private browsing.
    }
  }, [storageKey]);

  const sendMessage = React.useCallback(
    async (overrideText?: string) => {
      const content = (overrideText ?? message).trim();
      if (!content || isSending) return;

      setIsSending(true);
      setError(null);

      const history = turns.slice(-5).flatMap((turn) => [
        { role: "user" as const, content: turn.userMessage },
        { role: "assistant" as const, content: turn.reply.normalResponse },
      ]);
      const lastLearnType =
        turns.length > 0
          ? turns[turns.length - 1].reply.learnSomethingNew.type
          : null;

      try {
        const response = await fetch("/api/english/coach", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            message: content,
            history,
            difficulty,
            focus,
            maxCorrections,
            previousPatterns: patterns,
            lastLearnType,
          }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { reply?: EnglishCoachResponse; error?: string }
          | null;

        if (!response.ok || !payload?.reply) {
          throw new Error(
            payload?.error ??
              "Could not get a response from English Coach."
          );
        }

        const nextTurn: CoachTurn = {
          id: crypto.randomUUID(),
          userMessage: content,
          reply: payload.reply,
          createdAt: new Date().toISOString(),
        };

        setTurns((current) => [...current, nextTurn]);
        persistPatterns(mergePatterns(patterns, payload.reply));
        setMessage("");
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not get a response from English Coach."
        );
      } finally {
        setIsSending(false);
      }
    },
    [
      difficulty,
      focus,
      isSending,
      maxCorrections,
      message,
      patterns,
      persistPatterns,
      turns,
    ]
  );

  const recurringPatterns = React.useMemo(
    () => patterns.filter((item) => item.count >= 2),
    [patterns]
  );

  return (
    <Card className="border-border bg-card">
      <CardHeader className="gap-3 border-b border-border/70 pb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="border-primary/30 text-primary">
                <SparklesIcon className="mr-1 size-3.5" />
                {text.badge}
              </Badge>
              {turns.length > 0 ? (
                <Badge variant="secondary">
                  {text.detectedLevel}:{" "}
                  {turns[turns.length - 1].reply.detectedLevel}
                </Badge>
              ) : null}
            </div>
            <CardTitle className="text-xl">{text.title}</CardTitle>
            <CardDescription className="max-w-3xl leading-6">
              {text.description}
            </CardDescription>
          </div>

          {turns.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setTurns([]);
                setError(null);
              }}
            >
              <RotateCcwIcon data-icon="inline-start" />
              {text.reset}
            </Button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              {text.difficultyLabel}:
            </span>
            {(["auto", "beginner", "intermediate", "advanced"] as const).map(
              (item) => (
                <Button
                  key={item}
                  type="button"
                  size="sm"
                  variant={difficulty === item ? "default" : "outline"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setDifficulty(item)}
                >
                  {text.difficulties[item]}
                </Button>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              {text.focusLabel}:
            </span>
            {(["workplace", "balanced", "grammar", "natural"] as const).map(
              (item) => (
                <Button
                  key={item}
                  type="button"
                  size="sm"
                  variant={focus === item ? "default" : "outline"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setFocus(item)}
                >
                  {text.focuses[item]}
                </Button>
              )
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              {text.maxLabel}:
            </span>
            {([3, 5] as const).map((limit) => (
              <Button
                key={limit}
                type="button"
                size="sm"
                variant={maxCorrections === limit ? "default" : "outline"}
                className="h-7 px-2.5 text-xs"
                onClick={() => setMaxCorrections(limit)}
              >
                {limit}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
            {text.scenariosLabel}
          </p>
          <div className="flex flex-wrap gap-2">
            {englishCoachScenarios.map((scenario) => (
              <Button
                key={scenario.id}
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                disabled={isSending}
                onClick={() => {
                  setDifficulty(scenario.difficulty);
                  setFocus(scenario.focus);
                  setMessage(scenario.prompt);
                }}
              >
                {language === "uk" ? scenario.labelUk : scenario.labelEn}
              </Button>
            ))}
          </div>
        </div>

        {recurringPatterns.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <RepeatIcon className="size-3.5" />
                {text.recurringTitle}:
              </span>
              {recurringPatterns.slice(0, 6).map((item) => (
                <Badge
                  key={`${item.category}:${item.patternKey}`}
                  variant="outline"
                  className="border-amber-300 bg-white text-xs text-amber-900"
                >
                  {item.category}: {item.patternKey} ×{item.count}
                </Badge>
              ))}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-amber-900 hover:bg-amber-100"
              onClick={() => persistPatterns([])}
            >
              {text.clearPatterns}
            </Button>
          </div>
        ) : null}

        {turns.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/30 px-5 py-8 text-center">
            <MessageSquareTextIcon className="mx-auto size-7 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium text-foreground">
              {text.emptyStateTitle}
            </p>
            <p className="mx-auto mt-1 max-w-xl text-sm text-muted-foreground">
              {text.emptyStateHint}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {turns.map((turn) => (
              <div key={turn.id} className="space-y-3">
                <div className="ml-auto max-w-3xl rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
                  <p className="text-xs font-medium text-primary">{text.you}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-foreground">
                    {turn.userMessage}
                  </p>
                </div>

                <div className="space-y-3 rounded-xl border border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      {text.coach}
                    </span>
                    {turn.reply.encouragement ? (
                      <span className="text-xs font-medium text-emerald-700">
                        {turn.reply.encouragement}
                      </span>
                    ) : null}
                  </div>

                  {/* Part 1: Normal Response */}
                  <div className="whitespace-pre-wrap text-sm leading-6 text-foreground">
                    {turn.reply.normalResponse}
                  </div>

                  {/* Part 2: English Corrections */}
                  <div className="space-y-2.5 border-t border-border/70 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        {text.correctionsTitle}
                      </p>
                      {!turn.reply.hasErrors ? (
                        <Badge
                          variant="outline"
                          className="border-emerald-200 bg-emerald-50 text-emerald-800"
                        >
                          <CheckCircle2Icon className="mr-1 size-3.5" />
                          {turn.reply.correctionSummary}
                        </Badge>
                      ) : null}
                    </div>

                    {turn.reply.hasErrors && turn.reply.corrections.length > 0 ? (
                      <div className="space-y-2">
                        {turn.reply.corrections.map((item, index) => (
                          <div
                            key={`${turn.id}-corr-${index}`}
                            className="rounded-lg border border-border/80 bg-muted/20 px-3.5 py-2.5 text-sm"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-muted-foreground line-through">
                                {item.original}
                              </span>
                              <span className="text-muted-foreground">→</span>
                              <span className="font-semibold text-foreground">
                                {item.corrected}
                              </span>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[11px]",
                                  categoryStyles[item.category]
                                )}
                              >
                                {item.category}
                              </Badge>
                              {item.isRecurring ? (
                                <Badge
                                  variant="outline"
                                  className="border-amber-300 bg-amber-50 text-[11px] text-amber-900"
                                >
                                  <RepeatIcon className="mr-1 size-3" />
                                  {text.recurringBadge}
                                </Badge>
                              ) : null}
                            </div>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">
                              {item.explanation}
                            </p>
                          </div>
                        ))}
                        {turn.reply.omittedMinorIssues ? (
                          <p className="text-xs text-muted-foreground">
                            {text.omittedNote}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {/* Part 3: Learn Something New */}
                  <div className="rounded-lg border border-sky-200/80 bg-sky-50/50 px-3.5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <LightbulbIcon className="size-4 text-sky-700" />
                      <span className="text-xs font-semibold uppercase tracking-[0.1em] text-sky-900">
                        {
                          learnLabels[turn.reply.learnSomethingNew.type][
                            language
                          ]
                        }
                      </span>
                      <span className="text-sm font-semibold text-foreground">
                        {turn.reply.learnSomethingNew.title}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-6 text-foreground">
                      {turn.reply.learnSomethingNew.content}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {text.exampleLabel}:
                      </span>{" "}
                      {turn.reply.learnSomethingNew.example}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {error ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
          >
            <AlertCircleIcon className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage();
          }}
          className="space-y-2.5"
        >
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                void sendMessage();
              }
            }}
            placeholder={text.placeholder}
            rows={3}
            maxLength={2000}
            className="flex min-h-[84px] w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {message.length} / 2000
            </span>
            <Button
              type="submit"
              disabled={isSending || !message.trim()}
              className="h-9"
            >
              <SendIcon data-icon="inline-start" />
              {isSending ? text.sending : text.send}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
