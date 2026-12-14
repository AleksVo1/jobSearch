"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlertIcon, EyeIcon, EyeOffIcon, LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";

export function VacancyVisibilityError({ compact = false }: { compact?: boolean }) {
  const { language } = useLanguage();
  return (
    <p
      data-native-i18n
      role="alert"
      className={compact
        ? "flex max-w-48 items-start gap-1 text-xs text-card-foreground"
        : "flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-card-foreground"}
    >
      <CircleAlertIcon aria-hidden="true" className={compact ? "mt-0.5 size-3 shrink-0 text-destructive" : "mt-0.5 size-4 shrink-0 text-destructive"} />
      <span className="min-w-0 [overflow-wrap:anywhere]">{language === "uk"
        ? "Не вдалося підтвердити зміну. Оновіть список перед повторною спробою."
        : "Couldn’t confirm the change. Refresh the list before trying again."}</span>
    </p>
  );
}

export function VacancyVisibilityButton({
  vacancyId,
  initiallyHidden,
  hideLabel = "Hide",
  unhideLabel = "Unhide",
  variant = "ghost",
  nativeLabel = false,
  className,
  onOptimisticChange,
  onFailure,
}: {
  vacancyId: string;
  initiallyHidden: boolean;
  hideLabel?: string;
  unhideLabel?: string;
  variant?: "ghost" | "outline";
  nativeLabel?: boolean;
  className?: string;
  onOptimisticChange?: (hidden: boolean) => void;
  onFailure?: () => void;
}) {
  const { language } = useLanguage();
  const router = useRouter();
  const [hidden, setHidden] = useState(initiallyHidden);
  const [pending, setPending] = useState(false);
  const [hasError, setHasError] = useState(false);
  const actionLabel = language === "uk" ? (hidden ? "Відновити" : "Приховати") : (hidden ? unhideLabel : hideLabel);

  async function toggleVisibility() {
    const nextHidden = !hidden;
    setHidden(nextHidden);
    onOptimisticChange?.(nextHidden);
    setPending(true);
    setHasError(false);
    try {
      const response = await fetch("/api/vacancies/visibility", {
        method: hidden ? "DELETE" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ vacancyId }),
      });
      if (!response.ok) throw new Error("Vacancy visibility request failed.");
      const payload: unknown = await response.json();
      if (!payload || typeof payload !== "object" || !("success" in payload) || payload.success !== true) {
        throw new Error("Vacancy visibility was not confirmed.");
      }
      router.refresh();
    } catch {
      setHidden(hidden);
      onFailure?.();
      setHasError(true);
    } finally {
      setPending(false);
    }
  }

  return <div className="flex flex-col items-start gap-1">
    <Button data-native-i18n={nativeLabel ? true : undefined} type="button" variant={variant} size="sm" disabled={pending} onClick={toggleVisibility} className={className} aria-label={actionLabel}>
      {pending ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : hidden ? <EyeIcon data-icon="inline-start" /> : <EyeOffIcon data-icon="inline-start" />}
      {pending ? language === "uk" ? "Зберігаю…" : "Saving…" : actionLabel}
    </Button>
    {hasError && !onFailure && <VacancyVisibilityError compact />}
  </div>;
}
