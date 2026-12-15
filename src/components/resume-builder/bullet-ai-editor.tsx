"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { resumeBuilderBulletRewriteSchema, type ResumeBuilderBulletRewrite } from "@/features/resume-builder/ai";
import type { ResumeBuilderData } from "@/features/resume-builder/types";

// The parent keys this component by the source bullet and role context.
export function BulletAiEditor({ documentId, resume, experienceId, bulletIndex, onApply }: {
  documentId: string;
  resume: ResumeBuilderData;
  experienceId: string;
  bulletIndex: number;
  onApply: (text: string) => void;
}) {
  const { language } = useLanguage();
  const label = (en: string, uk: string) => language === "uk" ? uk : en;
  const [evidence, setEvidence] = useState("");
  const [result, setResult] = useState<ResumeBuilderBulletRewrite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function generate() {
    if (controller.current) return;
    const request = new AbortController();
    controller.current = request;
    setPending(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch(`/api/resume-builder/${documentId}/ai/bullet`, {
        method: "POST", headers: { "content-type": "application/json" }, signal: request.signal,
        body: JSON.stringify({ data: resume, experienceId, bulletIndex, evidence }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error ?? label("Could not generate suggestions.", "Не вдалося згенерувати варіанти."));
      const parsed = resumeBuilderBulletRewriteSchema.safeParse(payload);
      if (!parsed.success) throw new Error(label("The AI response was invalid. Try again.", "ШІ повернув некоректну відповідь. Повторіть запит."));
      if (!request.signal.aborted) setResult(parsed.data);
    } catch (failure) {
      if (!request.signal.aborted) setError(failure instanceof Error ? failure.message : label("Could not improve this bullet.", "Помилка ШІ."));
    } finally {
      if (!request.signal.aborted) { setPending(false); controller.current = null; }
    }
  }

  return <div className="mt-3 space-y-3">
    <label className="block text-xs text-foreground">
      {label(
        "Add facts that support this bullet, such as the number of tests, defects or devices, or an actual result.",
        "Наведіть факти для цього пункту: кількість тестів, дефектів чи пристроїв або конкретний результат.",
      )}
      <textarea className="mt-1 block w-full min-w-0 max-w-full resize-y rounded border border-input bg-background p-2 text-foreground" maxLength={1000} disabled={pending} value={evidence}
        onChange={(event) => { setEvidence(event.target.value); setResult(null); setError(null); }} />
    </label>
    <Button type="button" size="sm" variant="outline" className="h-auto min-h-9 max-w-full whitespace-normal py-2" disabled={pending} onClick={() => void generate()}>
      {pending ? label("Generating…", "Генеруємо…") : label("Improve with AI", "Покращити за допомогою ШІ")}
    </Button>
    {error ? <p role="alert" className="text-xs text-foreground">{error}</p> : null}
    {result?.variants.map((variant, index) => <div key={index} className="space-y-2 rounded border border-border bg-info p-3 text-sm text-foreground">
      <p className="font-medium">{variant.label}</p><p>{variant.text}</p>
      <Button type="button" size="sm" variant="outline" className="h-auto min-h-9 max-w-full whitespace-normal py-2" onClick={() => onApply(variant.text)}>
        {label("Apply this option", "Застосувати цей варіант")}
      </Button>
    </div>)}
  </div>;
}
