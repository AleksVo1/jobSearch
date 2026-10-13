"use client";

import { useMemo } from "react";
import { getTextChanges } from "@/features/resume-builder/text-changes";

export function SuggestionChanges({ original, suggested }: { original: string; suggested: string }) {
  const changes = useMemo(() => getTextChanges(original, suggested), [original, suggested]);
  return (
    <div className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
      <p className="mb-1 text-xs font-medium text-slate-500">Changes compared with original</p>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
        {changes.map((part, index) => part.changed ? (
          <mark key={index} className="rounded-sm bg-emerald-100 text-emerald-900 underline decoration-emerald-600 underline-offset-2">
            {part.text}
          </mark>
        ) : <span key={index}>{part.text}</span>)}
        {!suggested && <span className="text-slate-500">No suggested text.</span>}
      </p>
    </div>
  );
}
