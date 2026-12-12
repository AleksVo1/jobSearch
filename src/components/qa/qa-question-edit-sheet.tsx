"use client";

import { LoaderCircleIcon } from "lucide-react";

import { CustomSelect } from "@/components/common/custom-select";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  QaKnowledgeBaseCategory,
  QaKnowledgeBaseLanguage,
  QaKnowledgeBaseLevel,
} from "@/features/qa-knowledge-base/types";
import {
  categoryOptions,
  editStatusOptions,
  languageOptions,
  levelOptions,
} from "@/components/qa/qa-shared";

export function QaQuestionEditSheet({
  open,
  onClose,
  text,
  onTextChange,
  category,
  onCategoryChange,
  language,
  onLanguageChange,
  level,
  onLevelChange,
  status,
  onStatusChange,
  onSave,
  saving,
}: {
  open: boolean;
  onClose: () => void;
  text: string;
  onTextChange: (value: string) => void;
  category: QaKnowledgeBaseCategory;
  onCategoryChange: (value: QaKnowledgeBaseCategory) => void;
  language: QaKnowledgeBaseLanguage;
  onLanguageChange: (value: QaKnowledgeBaseLanguage) => void;
  level: QaKnowledgeBaseLevel;
  onLevelChange: (value: QaKnowledgeBaseLevel) => void;
  status: string;
  onStatusChange: (value: string) => void;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" className="w-full max-w-xl overflow-y-auto border-slate-200 bg-white">
          <SheetHeader>
            <SheetTitle>Edit Question</SheetTitle>
            <SheetDescription>Update the question text, category, language, level, or status.</SheetDescription>
          </SheetHeader>
          <div className="grid gap-4 p-4 pt-0">
            <textarea
              value={text}
              onChange={(event) => onTextChange(event.target.value)}
              className="min-h-40 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-slate-300"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <CustomSelect
                value={category}
                onValueChange={(value) => onCategoryChange(value as QaKnowledgeBaseCategory)}
                options={categoryOptions.filter((item) => item.value !== "all")}
                ariaLabel="Edit category"
                buttonClassName="h-10 rounded-xl"
              />
              <CustomSelect
                value={language}
                onValueChange={(value) => onLanguageChange(value as QaKnowledgeBaseLanguage)}
                options={languageOptions}
                ariaLabel="Edit language"
                buttonClassName="h-10 rounded-xl"
              />
              <CustomSelect
                value={level}
                onValueChange={(value) => onLevelChange(value as QaKnowledgeBaseLevel)}
                options={levelOptions}
                ariaLabel="Edit level"
                buttonClassName="h-10 rounded-xl"
              />
              <CustomSelect
                value={status}
                onValueChange={onStatusChange}
                options={editStatusOptions}
                ariaLabel="Edit status"
                buttonClassName="h-10 rounded-xl"
              />
            </div>
          </div>
          <SheetFooter className="border-t border-slate-200">
            <Button variant="outline" className="rounded-xl" onClick={() => onClose()}>
              Cancel
            </Button>
            <Button
              className="rounded-xl"
              onClick={onSave}
              disabled={!text.trim() || saving}
            >
              {saving ? <LoaderCircleIcon className="animate-spin" /> : null}
              Save
            </Button>
          </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
