"use client";

import { LoaderCircleIcon } from "lucide-react";

import { CustomSelect } from "@/components/common/custom-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type {
  QaKnowledgeBaseCategory,
  QaKnowledgeBaseLanguage,
  QaKnowledgeBaseLevel,
} from "@/features/qa-knowledge-base/types";
import {
  addQuestionCategoryOptions,
  languageOptions,
  levelOptions,
  type ImportSummary,
  type ProcessingSummary,
} from "@/components/qa/qa-shared";

export function QaQuestionImportSheet({
  open,
  onOpenChange,
  t,
  text,
  onTextChange,
  category,
  onCategoryChange,
  language,
  onLanguageChange,
  level,
  onLevelChange,
  onSubmit,
  submitting,
  summary,
  processingSummary,
  error,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  t: (uk: string, en: string) => string;
  text: string;
  onTextChange: (value: string) => void;
  category: QaKnowledgeBaseCategory;
  onCategoryChange: (value: QaKnowledgeBaseCategory) => void;
  language: QaKnowledgeBaseLanguage;
  onLanguageChange: (value: QaKnowledgeBaseLanguage) => void;
  level: QaKnowledgeBaseLevel;
  onLevelChange: (value: QaKnowledgeBaseLevel) => void;
  onSubmit: () => void;
  submitting: boolean;
  summary: ImportSummary | null;
  processingSummary: ProcessingSummary | null;
  error: string | null;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto border-slate-200 bg-white">
        <Card id="qa-bulk-import-card" className="border-0 shadow-none">
        <CardHeader className="flex-row items-center justify-between gap-4 py-4">
          <div>
            <CardTitle className="text-base">{t("Додати питання", "Add Questions")}</CardTitle>
            <CardDescription className="mt-1">{t("Масовий імпорт із перевіркою дублів.", "Bulk import with duplicate detection.")}</CardDescription>
          </div>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="shrink-0 rounded-xl">{t("Закрити", "Close")}</Button>
        </CardHeader>
        <CardContent className="grid gap-3 pt-0">
          <textarea
            value={text}
            onChange={(event) => onTextChange(event.target.value)}
            placeholder={"1. What is smoke testing?\n2. What is regression testing?\n3. How do you test an API endpoint?"}
            className="min-h-28 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-slate-300"
          />
          <div className="grid gap-3 md:grid-cols-4">
            <CustomSelect
              value={category}
              onValueChange={(value) => onCategoryChange(value as QaKnowledgeBaseCategory)}
              options={[...addQuestionCategoryOptions]}
              ariaLabel="Category"
              buttonClassName="h-10 rounded-xl"
            />
            <CustomSelect
              value={language}
              onValueChange={(value) => onLanguageChange(value as QaKnowledgeBaseLanguage)}
              options={languageOptions}
              ariaLabel="Language"
              buttonClassName="h-10 rounded-xl"
            />
            <CustomSelect
              value={level}
              onValueChange={(value) => onLevelChange(value as QaKnowledgeBaseLevel)}
              options={levelOptions}
              ariaLabel="Level"
              buttonClassName="h-10 rounded-xl"
            />
            <Button onClick={onSubmit} disabled={submitting || !text.trim()} className="h-10 rounded-xl px-5">
              {submitting ? <LoaderCircleIcon className="animate-spin" /> : null}
              Add Questions
            </Button>
          </div>
          {summary ? (
            <div className="grid gap-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700 sm:grid-cols-2 xl:grid-cols-4">
              <div>Added: <span className="font-semibold text-slate-950">{summary.added}</span></div>
              <div>Already exists: <span className="font-semibold text-slate-950">{summary.duplicates}</span></div>
              <div>Invalid / empty: <span className="font-semibold text-slate-950">{summary.invalid}</span></div>
              <div>New for AI processing: <span className="font-semibold text-slate-950">{summary.pendingProcessing}</span></div>
            </div>
          ) : null}
          {processingSummary ? (
            <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              AI processing: {processingSummary.processed} answered, {processingSummary.failed} rejected or failed, {processingSummary.skipped} skipped.
            </div>
          ) : null}
          {error ? <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
        </CardContent>
      </Card>
      </SheetContent>
    </Sheet>
  );
}
