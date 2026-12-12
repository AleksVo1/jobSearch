"use client";

import { format } from "date-fns";
import { LoaderCircleIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  qaCategoryLabels,
  qaLanguageLabels,
  qaLevelLabels,
  qaStatusLabels,
} from "@/features/qa-knowledge-base/types";
import { cn } from "@/lib/utils";
import { badgeClassByStatus, type QaQuestionDetail } from "@/components/qa/qa-shared";

export function QaQuestionDetailSheet({
  open,
  onClose,
  loading,
  question,
}: {
  open: boolean;
  onClose: () => void;
  loading: boolean;
  question: QaQuestionDetail | null;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent side="right" className="w-full max-w-2xl overflow-y-auto border-slate-200 bg-white">
          {loading ? (
            <div className="flex min-h-48 items-center justify-center p-6 text-sm text-slate-500">
              <LoaderCircleIcon className="mr-2 animate-spin" />
              Loading question...
            </div>
          ) : question ? (
            <>
              <SheetHeader>
                <SheetTitle>{question.question}</SheetTitle>
                <SheetDescription>
                  {qaCategoryLabels[question.category]} · {qaLevelLabels[question.level]} · {qaLanguageLabels[question.language]}
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 p-4 pt-0">
                <div className="flex flex-wrap gap-2">
                  <Badge className={cn("rounded-full", badgeClassByStatus[question.status] ?? badgeClassByStatus.new)}>
                    {qaStatusLabels[question.status as keyof typeof qaStatusLabels] ?? question.status}
                  </Badge>
                  {question.answer?.model ? (
                    <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-600">
                      {question.answer.model}
                    </Badge>
                  ) : null}
                </div>
                <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Short Answer</div>
                  <div className="text-sm text-slate-700">{question.answer?.shortAnswer ?? "No answer yet."}</div>
                </section>
                <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Detailed Explanation</div>
                  <div className="whitespace-pre-wrap text-sm text-slate-700">{question.answer?.detailedAnswer ?? "—"}</div>
                </section>
                <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Practical Example</div>
                  <div className="whitespace-pre-wrap text-sm text-slate-700">{question.answer?.practicalExample ?? "—"}</div>
                </section>
                <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Common Mistakes</div>
                  <ul className="space-y-1 text-sm text-slate-700">
                    {(question.answer?.commonMistakes ?? []).length > 0 ? (
                      question.answer!.commonMistakes.map((mistake) => (
                        <li key={mistake}>- {mistake}</li>
                      ))
                    ) : (
                      <li>- —</li>
                    )}
                  </ul>
                </section>
                <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Interview Answer</div>
                  <div className="whitespace-pre-wrap text-sm text-slate-700">{question.answer?.interviewAnswer ?? "—"}</div>
                </section>
                <section className="grid gap-3 rounded-2xl border border-slate-200 p-4 text-sm text-slate-600 sm:grid-cols-2">
                  <div>Created: {format(new Date(question.createdAt), "dd MMM yyyy HH:mm")}</div>
                  <div>Updated: {format(new Date(question.updatedAt), "dd MMM yyyy HH:mm")}</div>
                  <div>Processed: {question.processedAt ? format(new Date(question.processedAt), "dd MMM yyyy HH:mm") : "—"}</div>
                  <div>Status: {qaStatusLabels[question.status as keyof typeof qaStatusLabels] ?? question.status}</div>
                </section>
              </div>
            </>
          ) : (
            <div className="p-6 text-sm text-slate-500">Question details are unavailable.</div>
          )}
      </SheetContent>
    </Sheet>
  );
}
