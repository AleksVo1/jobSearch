"use client";

import { ArrowRightIcon, CheckCircle2Icon, Clock3Icon } from "lucide-react";
import Link from "next/link";
import type { WordDeck } from "@/features/english-learning/word-cards";
import { useLanguage } from "@/components/providers/language-provider";

type PracticeHeroProps = {
  due: number | null;
  fresh: number | null;
  deck: WordDeck;
  disabled?: boolean;
  onStart?: () => void;
  remaining?: number;
};

const action = "mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white px-3 py-3 text-center text-sm font-bold text-[#152aac] hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white md:w-auto md:min-w-52";

export function PracticeHero({ due, fresh, deck, disabled, onStart, remaining }: PracticeHeroProps) {
  const uk = useLanguage().language === "uk";
  const size = due === null || fresh === null ? null : due + fresh;
  const interview = deck === "qa-interview";
  const ongoing = remaining !== undefined && remaining > 0;
  const done = !ongoing && size === 0;
  const title = ongoing ? (uk ? "Продовжуйте практику" : "Keep practising")
    : done ? (uk ? "Усе повторено" : "All caught up")
    : deck === "vocabulary"
      ? size === 5 ? (uk ? "5 слів у контексті" : "5 words in context") : (uk ? "Слова в контексті" : "Words in context")
    : size === 5
      ? interview ? (uk ? "5 фраз для співбесіди" : "5 interview phrases") : (uk ? "5 фраз для роботи" : "5 phrases for work")
      : interview ? (uk ? "Фрази для співбесіди" : "Interview phrases") : (uk ? "Фрази для роботи" : "Phrases for work");
  const caption = ongoing ? (uk ? `Залишилося: ${remaining}` : `Remaining: ${remaining}`)
    : done ? (uk ? "На сьогодні в цьому наборі більше немає карток." : "No more cards in this deck today.")
    : size === null && deck === "vocabulary" ? (uk ? "Оберіть пропущене слово." : "Choose the missing word.")
    : size === null ? (uk ? "Пригадайте фразу в контексті." : "Recall a phrase in context.")
      : uk ? `На повторення: ${due} · Нові: ${fresh}` : `${due} to review · ${fresh} new`;
  const label = ongoing ? (uk ? "Продовжити" : "Continue")
    : done ? (uk ? "До наборів" : "Browse decks") : (uk ? "Почати практику" : "Start practice");
  const Icon = done ? CheckCircle2Icon : Clock3Icon;

  return (
    <section className="relative isolate flex min-w-0 flex-col items-start justify-center overflow-hidden rounded-[1.35rem] bg-[#1827ab] bg-[radial-gradient(80%_132%_at_100%_0%,#7361f2,transparent_95%),linear-gradient(125deg,#1827ab,#293de3_67%,#4056fc)] p-4 text-white shadow-md sm:p-6 md:min-h-64 dark:bg-[radial-gradient(80%_132%_at_100%_0%,#5644b5,transparent_95%),linear-gradient(125deg,#112463,#1d37aa_67%,#3046bd)]">
      <span aria-hidden="true" className="pointer-events-none absolute -right-[29%] -bottom-[62%] -z-10 aspect-square w-[74%] rounded-full shadow-[0_0_0_30px_#fff1,0_0_0_60px_#fff1,0_0_0_90px_#fff1]" />
      <CardsArt />
      <span className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-indigo-50 uppercase">
        <Icon size={15} aria-hidden />{uk ? "Слова" : "Words"}{size === 5 && (uk ? " · 3 хв" : " · 3 min")}
      </span>
      <h2 className="mt-3 mb-2 max-w-[65%] text-[clamp(1.5rem,5vw,2rem)] leading-[1.15] font-bold tracking-tight text-balance">{title}</h2>
      <p className="max-w-[69%] text-[13px] leading-snug text-indigo-50 sm:text-sm">{caption}</p>
      {onStart ? (
        !done && <button type="button" className={action} disabled={disabled} onClick={onStart}>{label}<ArrowRightIcon size={19} aria-hidden /></button>
      ) : (
        <Link className={action} href={done ? "/english-learning?tab=words" : "/english-learning?tab=words&practice=1"}>
          {label}<ArrowRightIcon size={19} aria-hidden />
        </Link>
      )}
    </section>
  );
}

function CardsArt() {
  return (
    <svg className="pointer-events-none absolute top-[9%] right-[2%] -z-10 max-h-[58%] w-[34%] max-w-44" viewBox="0 0 190 182" fill="none" aria-hidden="true">
      <defs>
      <linearGradient id="english-hero-a1" x1="0" y1="0" x2="0.9" y2="1"><stop stopColor="#aff7ff"/><stop offset="1" stopColor="#33c5f2"/></linearGradient>
      <linearGradient id="english-hero-a2" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#9091f8"/><stop offset=".8" stopColor="#dad7ff"/></linearGradient>
      <linearGradient id="english-hero-a3" x1="0" y1="0" x2=".85" y2="1"><stop stopColor="white"/><stop offset="1" stopColor="#f1f2ff"/></linearGradient>
      <filter id="english-hero-shadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="7" stdDeviation="7" floodColor="#0a1266" floodOpacity=".29"/></filter>
      </defs>
      <g filter="url(#english-hero-shadow)"><rect width="88" height="112" x="30" y="38" rx="14" transform="rotate(-19,74,94)" fill="url(#english-hero-a1)" stroke="#b5efff" strokeWidth="2"/>
      <rect width="88" height="112" x="49" y="31" rx="14" transform="rotate(-5,93,87)" fill="url(#english-hero-a2)" stroke="#eeedff" strokeWidth="2"/>
      <g transform="rotate(14,115,92)"><rect width="91" height="113" x="70" y="35" rx="14" fill="url(#english-hero-a3)" stroke="white" strokeWidth="2"/>
      <g fill="#2942db"><path d="M87 95l13-35h9l13 35h-8l-2.5-7H97L95 95zm12-13h11l-5.5-15Z" fillRule="evenodd"/><path d="M124 77c1-8 9-10 16-8 5 1 7 5 7 10v16h-6l-.4-3c-2 3-6 4-9 3-5 0-8-3-8-8 0-4 4-7 9-8l7-1c0-5-8-6-9-1Zm16 6-6 .8c-5 .8-5 6 0 6 4 0 6-3 6-6Z" fillRule="evenodd"/></g>
      <path d="M88 111h54M88 121h32" stroke="#bbc4f9" strokeWidth="5" strokeLinecap="round"/></g></g>
      <path d="M36 11q1 13 14 15-13 2-14 15-2-13-15-15 13-2 15-15Z" fill="#a6fbff"/><path d="M162 6q1 10 10 11-9 1-10 11-2-10-11-11 9-1 11-11ZM46 144q1 10 10 11-9 1-10 11-2-10-11-11 9-1 11-11Z" fill="white"/><circle cx="13" cy="114" r="3" fill="#cce6ff"/><circle cx="179" cy="101" r="4" fill="#b9dfff"/></svg>
  );
}
