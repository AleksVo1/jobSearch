"use client";

import { qaLeadsCopy } from "@/components/qa-leads/copy";
import type { AppLanguage } from "@/components/providers/language-provider";
import type { OutreachSettings } from "@/features/qa-leads/outreach";

export function OutreachEditor({ settings, language, generating, error, generatedFor, open, onToggle, onChange }: {
  settings: OutreachSettings;
  language: AppLanguage;
  generating: boolean;
  error: string;
  generatedFor: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  onChange: (settings: OutreachSettings) => void;
}) {
  const copy = qaLeadsCopy[language];
  return <details open={open} onToggle={(event) => onToggle(event.currentTarget.open)} className="rounded-xl border bg-card p-4">
    <summary className="cursor-pointer text-sm font-medium">{copy.outreachTitle}</summary>
    <div className="mt-4 grid gap-4">
      <p className="text-sm text-muted-foreground">{copy.outreachHint}</p>
      <label className="grid gap-2 text-sm font-medium">{copy.subjectLabel}
        <input className="h-10 w-full rounded-lg border bg-background px-3 font-normal" maxLength={160} value={settings.subject} onChange={(event) => onChange({ ...settings, subject: event.target.value })} />
      </label>
      <label className="grid gap-2 text-sm font-medium">{copy.messageLabel}
        <textarea className="min-h-44 w-full rounded-lg border bg-background p-3 font-normal" maxLength={4000} value={settings.message} onChange={(event) => onChange({ ...settings, message: event.target.value })} />
      </label>
      <label className="grid gap-2 text-sm font-medium">{copy.resumeLabel}
        <textarea className="min-h-36 w-full rounded-lg border bg-background p-3 font-normal" maxLength={12000} value={settings.resumeText} onChange={(event) => onChange({ ...settings, resumeText: event.target.value })} placeholder={copy.resumePlaceholder} />
      </label>
      <p className="text-xs text-muted-foreground">{copy.resumeHint}</p>
      <label className="grid gap-2 text-sm font-medium">{copy.gmailAccountLabel}
        <input type="email" className="h-10 w-full rounded-lg border bg-background px-3 font-normal" value={settings.gmailAccount} onChange={(event) => onChange({ ...settings, gmailAccount: event.target.value })} placeholder={copy.gmailAccountPlaceholder} />
      </label>
      {generatedFor ? <p className="text-sm text-muted-foreground">{copy.generatedFor(generatedFor)}</p> : null}
      {generating ? <p className="text-sm text-muted-foreground">{copy.generatingMessage}</p> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </div>
  </details>;
}
