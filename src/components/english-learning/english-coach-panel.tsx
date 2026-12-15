"use client";

import * as React from "react";
import Link from "next/link";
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
import { ListenButton } from "./listen-button";

interface CoachTurn {
  id: string;
  userMessage: string;
  reply: EnglishCoachResponse;
  mistakesSaved?: number;
  createdAt: string;
}

const PATTERNS_STORAGE_KEY = "jobsearch.english-coach.patterns.v1";

const categoryStyles: Record<EnglishCoachCategory, string> = {
  Spelling: "border-border bg-warning text-warning-foreground",
  Grammar: "border-border bg-accent text-accent-foreground",
  "Word Choice": "border-border bg-info text-info-foreground",
  Punctuation: "border-border bg-muted text-muted-foreground",
  Expression: "border-border bg-secondary text-secondary-foreground",
};

// Keep the coach's category keys stable in saved patterns and API requests.
const categoryLabels: Record<EnglishCoachCategory, { uk: string; en: string }> = {
  Spelling: { uk: "Правопис", en: "Spelling" },
  Grammar: { uk: "Граматика", en: "Grammar" },
  "Word Choice": { uk: "Добір слів", en: "Word choice" },
  Punctuation: { uk: "Пунктуація", en: "Punctuation" },
  Expression: { uk: "Формулювання", en: "Phrasing" },
};

const learnLabels: Record<
  EnglishCoachLearnType,
  { uk: string; en: string }
> = {
  phrase_of_the_day: { uk: "Фраза дня", en: "Phrase of the day" },
  grammar_tip: { uk: "Граматична порада", en: "Grammar tip" },
  level_up: { uk: "Як сказати природніше", en: "More natural phrasing" },
  common_mistake: { uk: "Типова помилка", en: "Common mistake" },
};

const copy = {
  uk: {
    badge: "Мовний коуч",
    title: "Англійська для роботи",
    description:
      "Напишіть повідомлення англійською. Коуч відповість, пояснить виправлення й запропонує корисну фразу або правило.",
    difficultyLabel: "Рівень",
    difficulties: {
      auto: "Авто",
      beginner: "Початковий",
      intermediate: "Середній",
      advanced: "Просунутий",
    },
    focusLabel: "Акцент",
    focuses: {
      balanced: "Баланс",
      grammar: "Граматика",
      natural: "Природність",
      workplace: "Робота / IT",
    },
    maxLabel: "Макс. правок",
    reset: "Очистити чат",
    recurringTitle: "Часті помилки",
    recurringEmpty: "Поки що без повторюваних помилок",
    clearPatterns: "Скинути",
    scenariosLabel: "Сценарії для розмови",
    messageLabel: "Повідомлення англійською",
    placeholder:
      "Поставте запитання або опишіть, як просувається робота. Надіслати: Ctrl/⌘ + Enter.",
    send: "Надіслати",
    sending: "Коуч відповідає…",
    you: "Ви",
    coach: "Коуч",
    correctionsTitle: "Розбір повідомлення",
    recurringBadge: "Повторювана помилка",
    omittedNote: "Частину дрібних правок пропущено, щоб не перевантажувати.",
    exampleLabel: "Приклад",
    detectedLevel: "Орієнтовний рівень",
    errors: {
      auth: "Увійдіть у профіль, щоб продовжити розмову з коучем.",
      input: "Перевірте повідомлення. Воно має містити від 1 до 2 000 символів.",
      limited: "Забагато запитів. Зачекайте трохи й повторіть спробу.",
      failed: "Не вдалося отримати відповідь коуча. Спробуйте ще раз.",
    },
    emptyStateTitle: "Почніть короткий діалог англійською",
    emptyStateHint:
      "Оберіть сценарій або напишіть власне повідомлення.",
  },
  en: {
    badge: "English coach",
    title: "English for work",
    description:
      "Write a message in English. Your coach will reply, explain any corrections and suggest a useful phrase or grammar tip.",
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
    recurringTitle: "Recurring mistakes",
    recurringEmpty: "No recurring mistakes tracked yet",
    clearPatterns: "Clear",
    scenariosLabel: "Conversation starters",
    messageLabel: "Message in English",
    placeholder:
      "Ask a question or share a work update. Press Ctrl/⌘ + Enter to send.",
    send: "Send",
    sending: "Coach is replying…",
    you: "You",
    coach: "Coach",
    correctionsTitle: "Writing feedback",
    recurringBadge: "Recurring mistake",
    omittedNote: "A few minor issues were omitted to keep feedback focused.",
    exampleLabel: "Example",
    detectedLevel: "Estimated level",
    errors: {
      auth: "Sign in to continue chatting with your coach.",
      input: "Check your message. It must be between 1 and 2,000 characters long.",
      limited: "Too many requests. Wait a moment and try again.",
      failed: "Your coach couldn’t reply. Please try again.",
    },
    emptyStateTitle: "Start a short conversation in English",
    emptyStateHint:
      "Choose a conversation starter or write your own message.",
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
  const [error, setError] = React.useState<keyof typeof text.errors | null>(null);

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
          | { reply?: EnglishCoachResponse; mistakesSaved?: number }
          | null;

        if (!response.ok || !payload?.reply) {
          // Keep a key so an open alert follows the current UI language.
          if (response.status === 401) setError("auth");
          else if (response.status === 400) setError("input");
          else if (response.status === 429) setError("limited");
          else setError("failed");
          return;
        }

        const nextTurn: CoachTurn = {
          id: crypto.randomUUID(),
          userMessage: content,
          reply: payload.reply,
          mistakesSaved: payload.mistakesSaved ?? 0,
          createdAt: new Date().toISOString(),
        };

        setTurns((current) => [...current, nextTurn]);
        persistPatterns(mergePatterns(patterns, payload.reply));
        setMessage("");
      } catch {
        setError("failed");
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
    <Card className="min-w-0 border-border bg-card [overflow-wrap:anywhere]">
      <CardHeader className="gap-3 border-b border-border/70 pb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="border-primary/30 text-primary">
                <SparklesIcon className="mr-1 size-3.5" />
                {text.badge}
              </Badge>
              {turns.length > 0 ? (
                <Badge variant="secondary" className="block max-w-full whitespace-normal">
                  {text.detectedLevel}:{" "}
                  {text.difficulties[turns[turns.length - 1].reply.detectedLevel]}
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
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-warning px-3.5 py-2.5 text-warning-foreground">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <RepeatIcon className="size-3.5" />
                {text.recurringTitle}:
              </span>
              {recurringPatterns.slice(0, 6).map((item) => (
                <Badge
                  key={`${item.category}:${item.patternKey}`}
                  variant="outline"
                  className="block max-w-full border-border bg-card text-xs whitespace-normal text-card-foreground"
                >
                  {categoryLabels[item.category][language]}: <span lang="en">{item.patternKey}</span> ×{item.count}
                </Badge>
              ))}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-warning-foreground hover:bg-card hover:text-card-foreground"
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
                      <span lang="en" className="text-xs font-medium text-success-foreground">
                        {turn.reply.encouragement}
                      </span>
                    ) : null}
                  </div>

                  {/* Part 1: Normal Response */}
                  <div className="space-y-2">
                    <div lang="en" className="whitespace-pre-wrap text-sm leading-6 text-foreground">
                      {turn.reply.normalResponse}
                    </div>
                    <ListenButton text={turn.reply.normalResponse} compact />
                  </div>

                  {/* Part 2: English Corrections */}
                  <div className="space-y-2.5 border-t border-border/70 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        {text.correctionsTitle}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {turn.mistakesSaved && turn.mistakesSaved > 0 ? (
                          <Link
                            href="/english-learning?tab=mistakes"
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground hover:opacity-90"
                          >
                            {language === "uk"
                              ? `+${turn.mistakesSaved} у Банк помилок →`
                              : `+${turn.mistakesSaved} saved to Mistake Bank →`}
                          </Link>
                        ) : null}
                        {!turn.reply.hasErrors ? (
                          <Badge
                            variant="outline"
                            className="max-w-full border-border bg-success whitespace-normal text-success-foreground"
                          >
                            <CheckCircle2Icon className="mr-1 size-3.5" />
                            <span lang="en">{turn.reply.correctionSummary}</span>
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    {turn.reply.hasErrors && turn.reply.corrections.length > 0 ? (
                      <div className="space-y-2">
                        {turn.reply.corrections.map((item, index) => (
                          <div
                            key={`${turn.id}-corr-${index}`}
                            className="rounded-lg border border-border/80 bg-muted/20 px-3.5 py-2.5 text-sm"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span lang="en" className="text-muted-foreground line-through">
                                  {item.original}
                                </span>
                                <span className="text-muted-foreground">→</span>
                                <span lang="en" className="font-semibold text-foreground">
                                  {item.corrected}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "max-w-full text-[11px] whitespace-normal",
                                    categoryStyles[item.category]
                                  )}
                                >
                                  {categoryLabels[item.category][language]}
                                </Badge>
                                {item.isRecurring ? (
                                  <Badge
                                    variant="outline"
                                    className="max-w-full border-border bg-warning text-[11px] whitespace-normal text-warning-foreground"
                                  >
                                    <RepeatIcon className="mr-1 size-3" />
                                    {text.recurringBadge}
                                  </Badge>
                                ) : null}
                              </div>
                              <ListenButton text={item.corrected} showSlow compact />
                            </div>
                            <p lang="en" className="mt-1 text-xs leading-5 text-muted-foreground">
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
                  <div className="rounded-lg border border-border bg-info px-3.5 py-3 text-info-foreground">
                    <div className="flex flex-wrap items-center gap-2">
                      <LightbulbIcon className="size-4 shrink-0" />
                      <span className="text-xs font-semibold uppercase tracking-[0.1em]">
                        {
                          learnLabels[turn.reply.learnSomethingNew.type][
                            language
                          ]
                        }
                      </span>
                      <span lang="en" className="text-sm font-semibold text-foreground">
                        {turn.reply.learnSomethingNew.title}
                      </span>
                    </div>
                    <p lang="en" className="mt-1.5 text-sm leading-6 text-foreground">
                      {turn.reply.learnSomethingNew.content}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs leading-5 text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {text.exampleLabel}:
                        </span>{" "}
                        <span lang="en">{turn.reply.learnSomethingNew.example}</span>
                      </p>
                      <ListenButton text={turn.reply.learnSomethingNew.example} showSlow compact />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {error ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-card px-3 py-2 text-sm text-card-foreground"
          >
            <AlertCircleIcon className="size-4 shrink-0 text-destructive" />
            <span>{text.errors[error]}</span>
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
            aria-label={text.messageLabel}
            placeholder={text.placeholder}
            rows={3}
            maxLength={2000}
            className="flex min-h-[84px] w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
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
