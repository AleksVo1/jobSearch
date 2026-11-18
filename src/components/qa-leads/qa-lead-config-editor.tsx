"use client";

import { Button } from "@/components/ui/button";
import { qaLeadsCopy } from "@/components/qa-leads/copy";
import type { AppLanguage } from "@/components/providers/language-provider";
import type { LeadConfig } from "@/features/qa-leads/config";

export function QaLeadConfigEditor({ config, language, generating, error, notice, onChange, onGenerate, onReset }: {
  config: LeadConfig;
  language: AppLanguage;
  generating: boolean;
  error: string;
  notice: string;
  onChange: (config: LeadConfig) => void;
  onGenerate: () => void;
  onReset: () => void;
}) {
  const copy = qaLeadsCopy[language];
  return <details className="rounded-xl border bg-card p-4">
    <summary className="cursor-pointer text-sm font-medium">{copy.configTitle}</summary>
    <div className="mt-4 grid gap-4">
      <label className="grid gap-2 text-sm font-medium">{copy.icpLabel}
        <textarea className="min-h-32 w-full rounded-lg border bg-background p-3 text-sm font-normal" maxLength={1800} value={config.icpPrompt} onChange={(event) => onChange({ ...config, icpPrompt: event.target.value })} />
      </label>
      <label className="grid gap-2 text-sm font-medium">{copy.queriesLabel}
        <textarea className="min-h-28 w-full rounded-lg border bg-background p-3 text-sm font-normal" value={config.queries.join("\n")} onChange={(event) => onChange({ ...config, queries: event.target.value.split("\n") })} />
      </label>
      <p className="text-xs text-muted-foreground">{copy.configHint}</p>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={generating} onClick={onGenerate}>{generating ? copy.generating : copy.generateQueries}</Button><Button variant="ghost" onClick={onReset}>{copy.resetConfig}</Button></div>
    </div>
  </details>;
}
