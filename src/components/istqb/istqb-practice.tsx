"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { IstqbExam } from "./istqb-exam";

const IstqbQuestionBank = dynamic(
  () => import("./istqb-question-bank").then((mod) => mod.IstqbQuestionBank),
  {
    loading: () => (
      <div className="mx-auto w-full max-w-3xl rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
        Завантаження банку питань…
      </div>
    ),
  }
);

export function IstqbPractice() {
  const [showBank, setShowBank] = useState(false);
  return showBank ? (
    <IstqbQuestionBank onOpenExam={() => setShowBank(false)} />
  ) : (
    <IstqbExam onOpenBank={() => setShowBank(true)} />
  );
}
