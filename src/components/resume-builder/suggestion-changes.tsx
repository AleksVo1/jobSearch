"use client";

import { useMemo } from "react";
import { getTextChanges } from "@/features/resume-builder/text-changes";

export function SuggestionChanges({ original, suggested }: { original: string; suggested: string }) {
  const changes = useMemo(() => getTextChanges(original, suggested), [original, suggested]);
  return (
    <div className="mt-2 rounded-lg border border-border bg-card px-3 py-2">
      <p className="mb-1 text-xs font-medium text-muted-foreground">Changes compared with original</p>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
        {changes.map((part, index) => part.changed ? (
          <mark key={index} className="rounded-sm bg-success text-success-foreground underline decoration-success-foreground underline-offset-2">
            {part.text}
          </mark>
        ) : <span key={index}>{part.text}</span>)}
        {!suggested && <span className="text-muted-foreground">No suggested text.</span>}
      </p>
    </div>
  );
}
