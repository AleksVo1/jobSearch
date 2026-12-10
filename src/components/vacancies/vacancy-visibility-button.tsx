"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EyeIcon, EyeOffIcon, LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";

export function VacancyVisibilityButton({
  vacancyId,
  initiallyHidden,
  hideLabel = "Hide",
  unhideLabel = "Unhide",
  variant = "ghost",
  className,
  onOptimisticChange,
  onFailure,
}: {
  vacancyId: string;
  initiallyHidden: boolean;
  hideLabel?: string;
  unhideLabel?: string;
  variant?: "ghost" | "outline";
  className?: string;
  onOptimisticChange?: (hidden: boolean) => void;
  onFailure?: (message: string) => void;
}) {
  const { language } = useLanguage();
  const router = useRouter();
  const [hidden, setHidden] = useState(initiallyHidden);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actionLabel = language === "uk" ? (hidden ? "Відновити" : "Приховати") : (hidden ? unhideLabel : hideLabel);

  async function toggleVisibility() {
    const nextHidden = !hidden;
    setHidden(nextHidden);
    onOptimisticChange?.(nextHidden);
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/vacancies/visibility", {
        method: hidden ? "DELETE" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ vacancyId }),
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(language === "uk" ? "Не вдалося оновити стан вакансії." : payload?.error || "Could not update vacancy visibility.");
      router.refresh();
    } catch (cause) {
      setHidden(hidden);
      const message = language === "uk" ? "Не вдалося оновити стан вакансії. Спробуйте ще раз." : cause instanceof Error ? cause.message : "Could not update vacancy visibility.";
      onFailure?.(message);
      setError(message);
    } finally {
      setPending(false);
    }
  }

  return <div className="flex flex-col items-start gap-1">
    <Button type="button" variant={variant} size="sm" disabled={pending} onClick={toggleVisibility} className={className} aria-label={actionLabel}>
      {pending ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : hidden ? <EyeIcon data-icon="inline-start" /> : <EyeOffIcon data-icon="inline-start" />}
      {pending ? language === "uk" ? "Зберігаю…" : "Saving…" : actionLabel}
    </Button>
    {error && <p role="alert" className="max-w-48 text-xs text-rose-700">{error}</p>}
  </div>;
}
