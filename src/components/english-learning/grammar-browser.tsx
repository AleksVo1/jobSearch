"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRightIcon, BookOpenIcon, BriefcaseBusinessIcon, CheckCircle2Icon, CheckIcon,
  ChevronDownIcon, ChevronRightIcon, CircleIcon, CirclePlayIcon, SearchIcon, XIcon,
} from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import type { GrammarCatalog, GrammarLevel } from "@/features/english-learning/grammar";
import { cn } from "@/lib/utils";
import { columns, headingClass, panel, progressStyle } from "./english-workspace";
import { useGrammarOverview } from "./grammar-progress";

const levels = [
  { id: "A2", uk: "Базові конструкції", en: "Core structures" },
  { id: "B1", uk: "Робочі ситуації", en: "Work situations" },
  { id: "B1+", uk: "Складні речення", en: "Complex sentences" },
  { id: "B2", uk: "Аргументи та звіти", en: "Arguments and reports" },
  { id: "C1", uk: "Точність і стиль", en: "Precision and style" },
] as const;
const rowClass = "flex w-full min-w-0 items-center gap-2.5 py-3.5 text-left text-sm leading-snug hover:text-primary focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-ring";
const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase().replace(/[’‘ʼ]/g, "'").replace(/\s+/g, " ");

export function GrammarBrowser({ catalog, initialLevel, practiceScope }: {
  catalog: GrammarCatalog; initialLevel?: GrammarLevel; practiceScope?: string;
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const [expanded, setExpanded] = useState<GrammarLevel | undefined>(initialLevel);
  const [query, setQuery] = useState("");
  const [workOnly, setWorkOnly] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const { lastTopic, counts, error } = useGrammarOverview(catalog, practiceScope);
  const term = normalize(query);
  const matches = catalog.filter((item) => (!workOnly || item.careerFocused)
    && (!term || [item.title.uk, item.title.en, item.level].some((value) => normalize(value).includes(term))));
  const completed = lastTopic ? counts[lastTopic.id] : undefined;

  function clear(all = false) {
    setQuery("");
    setExpanded(undefined);
    if (all) setWorkOnly(false);
    search.current?.focus();
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <h1 className={headingClass}>{uk ? "Граматика" : "Grammar Lab"}</h1>
      <div className={columns}>
        <div className={cn("grid min-w-0 grid-cols-1 gap-3", !lastTopic && !error && "hidden lg:grid")}>
          {lastTopic && (
            <section className={cn(panel, "grid grid-cols-1 gap-3 bg-[radial-gradient(ellipse_at_top_right,var(--accent),transparent_95%)] p-4 sm:p-5")}>
              <p className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-primary uppercase">
                <BookOpenIcon size={16} aria-hidden />{uk ? "Остання тема" : "Last topic"} · {lastTopic.level}
              </p>
              <h2 className="text-xl leading-tight font-bold tracking-tight">{lastTopic.title[language]}</h2>
              {completed !== undefined && (
                <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
                  <progress aria-label={uk ? "Прогрес теми" : "Topic progress"} className={progressStyle} value={completed} max={lastTopic.total} />
                  <span className="tabular-nums">{completed} / {lastTopic.total}</span>
                </div>
              )}
              <Link href={`/english-learning/grammar/${lastTopic.id}`} className="mt-1 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground">
                {completed === lastTopic.total ? (uk ? "Повторити" : "Review") : (uk ? "Продовжити" : "Continue")}<ArrowRightIcon size={18} aria-hidden />
              </Link>
            </section>
          )}
          {error && <p role="status" className="rounded-xl bg-warning p-3 text-sm text-warning-foreground">
            {error === "changed"
              ? (uk ? "Сеанс змінився. Оновіть сторінку." : "Your session changed. Reload this page.")
              : (uk ? "Не вдалося оновити прогрес. Теми доступні для практики." : "Couldn’t refresh progress. You can still practise.")}
          </p>}
          <p className="hidden max-w-prose text-sm leading-relaxed text-muted-foreground lg:block">
            {uk ? "Оберіть рівень або знайдіть тему за назвою українською чи англійською. У кожній темі є три типи вправ."
              : "Select a level or search for a topic in English or Ukrainian. Each topic has three exercise types."}
          </p>
        </div>
        <section className="grid min-w-0 grid-cols-1 gap-3">
          <div className="relative flex items-center">
            <SearchIcon size={18} aria-hidden className="pointer-events-none absolute left-3.5 text-muted-foreground" />
            <input
              type="text" inputMode="search" autoComplete="off" ref={search} maxLength={80}
              aria-label={uk ? "Знайти тему" : "Find a topic"} placeholder={uk ? "Знайти тему…" : "Find a topic…"}
              value={query} onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Escape") clear(); }}
              className="min-h-12 w-full min-w-0 rounded-xl border border-muted-foreground/70 bg-card py-2 pr-12 pl-10 text-base text-card-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
            {query && <button className="absolute right-0.5 grid size-11 place-items-center rounded-xl text-muted-foreground hover:text-primary" type="button"
              onClick={() => clear()} aria-label={uk ? "Очистити пошук" : "Clear search"}><XIcon size={17} aria-hidden /></button>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight" aria-live="polite">{uk ? "Теми" : "Topics"} · {matches.length}</h2>
            <button type="button" aria-pressed={workOnly} onClick={() => setWorkOnly(!workOnly)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-[13px] font-bold aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary">
              {workOnly ? <CheckIcon size={16} aria-hidden /> : <BriefcaseBusinessIcon size={16} aria-hidden />}
              {uk ? "Для роботи" : "Work topics"}
            </button>
          </div>
          {!matches.length ? (
            <div className={cn(panel, "grid gap-2 p-4")}>
              <h3 className="font-semibold">{uk ? "Теми не знайдено" : "No matching topics"}</h3>
              <p className="text-sm text-muted-foreground">{uk ? "Спробуйте коротший запит або іншу мову." : "Try a shorter phrase or the other language."}</p>
              <button className="min-h-11 rounded-xl border border-border text-sm font-bold hover:text-primary" onClick={() => clear(true)} type="button">{uk ? "Скинути фільтри" : "Clear filters"}</button>
            </div>
          ) : term ? (
            <TopicList key={`${workOnly}:${term}`} topics={matches} limit={5} counts={counts} />
          ) : (
            <div className={cn(panel, "divide-y divide-border px-3 sm:px-4")}>
              {levels.map((level) => {
                const topics = matches.filter((item) => item.level === level.id);
                if (!topics.length) return null;
                const done = topics.filter((item) => counts[item.id] === item.total).length;
                const open = expanded === level.id;
                const id = `grammar-level-${level.id}`;
                return (
                  <section key={level.id}>
                    <h3>
                      <button type="button" className={rowClass} aria-expanded={open} aria-controls={id} onClick={() => setExpanded(open ? undefined : level.id)}>
                        <span className={cn("min-w-11 rounded-xl px-1 py-2.5 text-center font-bold", open ? "bg-accent text-primary" : "bg-muted text-foreground")}>{level.id}</span>
                        <span className="grid min-w-0 flex-1 gap-0.5">
                          <strong>{level[language]}</strong>
                          <span className="text-xs font-normal text-muted-foreground">
                            {topics.every((item) => counts[item.id] !== undefined)
                              ? `${uk ? "Завершено" : "Completed"}: ${done} / ${topics.length}`
                              : `${uk ? "Теми" : "Topics"}: ${topics.length}`}
                          </span>
                        </span>
                        <ChevronDownIcon size={17} aria-hidden className={cn("shrink-0", open && "rotate-180")} />
                      </button>
                    </h3>
                    <div id={id} hidden={!open}>
                      {open && <TopicList key={String(workOnly)} topics={topics} limit={3} counts={counts} />}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function TopicList({ topics, counts, limit }: { topics: GrammarCatalog; counts: Record<string, number>; limit: number }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const [more, setMore] = useState(false);
  const firstAdded = useRef<HTMLAnchorElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const remaining = topics.length - limit;
  return (
    <div className="mb-3 grid min-w-0 grid-cols-1 divide-y divide-border rounded-2xl bg-muted px-3">
      {topics.slice(0, more ? topics.length : limit).map((topic, index) => {
        const n = counts[topic.id];
        const done = n === topic.total;
        const Icon = done ? CheckCircle2Icon : n ? CirclePlayIcon : CircleIcon;
        return (
          <Link key={topic.id} ref={index === limit ? firstAdded : undefined} href={`/english-learning/grammar/${topic.id}`} prefetch={false} className={rowClass}>
            <Icon size={17} aria-hidden className={cn("shrink-0", done ? "text-success-foreground" : "text-primary")} />
            <span className="grid min-w-0 flex-1 gap-1">
              <strong>{topic.title[language]}</strong>
              <span className="text-xs text-muted-foreground">
                {topic.level} · {done ? (uk ? "Завершено" : "Complete")
                  : n === undefined ? `${uk ? "Вправ" : "Exercises"}: ${topic.total}`
                  : n === 0 ? (uk ? "Не розпочато" : "Not started") : `${n} / ${topic.total}`}
              </span>
            </span>
            <ChevronRightIcon size={16} aria-hidden className="shrink-0 text-muted-foreground" />
          </Link>
        );
      })}
      {remaining > 0 && <button ref={toggle} type="button" aria-expanded={more} className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-bold text-primary"
        onClick={() => {
          setMore(!more);
          requestAnimationFrame(() => (more ? toggle : firstAdded).current?.focus());
        }}>
        {more ? (uk ? "Згорнути" : "Show less") : uk ? `Ще тем: ${remaining}` : `Show ${remaining} more ${remaining === 1 ? "topic" : "topics"}`}
        <ChevronDownIcon size={15} aria-hidden className={more ? "rotate-180" : undefined} />
      </button>}
    </div>
  );
}
