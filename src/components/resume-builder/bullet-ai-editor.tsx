"use client";

import { useEffect, useRef, useState } from "react";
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
      if (!response.ok) throw new Error(payload?.error ?? "Не вдалося згенерувати варіанти.");
      const parsed = resumeBuilderBulletRewriteSchema.safeParse(payload);
      if (!parsed.success) throw new Error("AI повернув некоректну відповідь. Повторіть запит.");
      if (!request.signal.aborted) setResult(parsed.data);
    } catch (failure) {
      if (!request.signal.aborted) setError(failure instanceof Error ? failure.message : "Помилка AI.");
    } finally {
      if (!request.signal.aborted) { setPending(false); controller.current = null; }
    }
  }

  return <div className="mt-3 space-y-3">
    <label className="block text-xs text-foreground">Підтверджені деталі саме для цього пункту: кількість тестів, дефектів, пристроїв або фактичний результат.
      <textarea className="mt-1 block w-full min-w-0 max-w-full resize-y rounded border border-input bg-background p-2 text-foreground" maxLength={1000} disabled={pending} value={evidence}
        onChange={(event) => { setEvidence(event.target.value); setResult(null); setError(null); }} />
    </label>
    <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => void generate()}>{pending ? "Генеруємо..." : "Покращити через AI"}</Button>
    {error ? <p role="alert" className="text-xs text-foreground">{error}</p> : null}
    {result?.variants.map((variant, index) => <div key={index} className="space-y-2 rounded border border-border bg-info p-3 text-sm text-foreground">
      <p className="font-medium">{variant.label}</p><p>{variant.text}</p>
      <Button type="button" size="sm" variant="outline" onClick={() => onApply(variant.text)}>Застосувати цей варіант</Button>
    </div>)}
  </div>;
}
