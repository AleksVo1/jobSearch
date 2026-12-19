"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { CheckIcon, ChevronDownIcon, LoaderCircleIcon, SparklesIcon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { useSearchPreferencesDraft } from "@/components/settings/search-preferences-draft";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  itDomainDefinitions,
  itStackOptions,
  type ItDomain,
} from "@/features/vacancies/domains";
import { cn } from "@/lib/utils";

interface DomainPreferencesCardProps {
  initialDomains: ItDomain[];
  initialStacks: string[];
  initialCustomKeywords: string[];
  savedNotice?: boolean;
  saveError?: boolean;
  saveAction: (formData: FormData) => void | Promise<void>;
}

export function DomainPreferencesCard({
  initialDomains,
  initialStacks,
  initialCustomKeywords,
  savedNotice = false,
  saveError = false,
  saveAction,
}: DomainPreferencesCardProps) {
  const { language } = useLanguage();
  const uk = language === "uk";

  const [selectedDomains, setSelectedDomains] = useState<ItDomain[]>(
    initialDomains, // empty for a new account: no pre-selected direction
  );
  const [selectedStacks, setSelectedStacks] = useState<string[]>(initialStacks);
  const [customKeywordsInput, setCustomKeywordsInput] = useState(
    initialCustomKeywords.join(", "),
  );
  const [showNonTech, setShowNonTech] = useState(
    initialDomains.includes("non_tech_it"),
  );

  const setDirty = useSearchPreferencesDraft()?.setDirty;
  const appliedStacks = selectedStacks.filter((stack) =>
    itStackOptions.some((opt) => opt.id === stack && selectedDomains.includes(opt.domain)),
  );
  const dirty = !sameChoices(selectedDomains, initialDomains)
    || !sameChoices(appliedStacks, initialStacks)
    || customKeywordsInput.trim() !== initialCustomKeywords.join(", ");
  useEffect(() => {
    setDirty?.(dirty);
  }, [dirty, setDirty]);

  const coreDomains = itDomainDefinitions.filter((d) => d.group === "core");
  const nonTechDomains = itDomainDefinitions.filter((d) => d.group === "non_tech");
  const visibleStacks = itStackOptions.filter((stack) =>
    selectedDomains.includes(stack.domain),
  );

  function toggleDomain(domain: ItDomain) {
    setSelectedDomains((prev) => {
      if (prev.includes(domain)) {
        return prev.filter((item) => item !== domain);
      }
      return [...prev, domain];
    });
  }

  function toggleStack(stackId: string) {
    setSelectedStacks((prev) =>
      prev.includes(stackId)
        ? prev.filter((item) => item !== stackId)
        : [...prev, stackId],
    );
  }

  return (
    <Card className="border-border shadow-sm" data-native-i18n>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-xl">
              <SparklesIcon className="size-5 text-primary" aria-hidden="true" />
              {uk ? "Ваші IT-напрями пошуку" : "Your IT search directions"}
            </CardTitle>
            <CardDescription>
              {uk
                ? "Оберіть напрями та стеки, які підтягуватимуться з DOU, Djinni та robota.ua. Для найшвидшої синхронізації рекомендуємо 1–3 напрями або конкретні стеки."
                : "Select roles and stacks to sync from DOU, Djinni, and robota.ua. Keeping 1–3 domains or specific stacks keeps sync fast."}
            </CardDescription>
          </div>
          {savedNotice && !dirty ? (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full bg-success px-3 py-1 text-xs font-medium text-success-foreground"
            >
              <CheckIcon className="size-3.5" aria-hidden="true" />
              {uk ? "Налаштування збережено" : "Preferences saved"}
            </span>
          ) : null}
        </div>
        {saveError ? (
          <p role="alert" className="text-sm text-destructive">
            {uk ? "Не вдалося зберегти напрями. Спробуйте ще раз." : "Could not save directions. Please try again."}
          </p>
        ) : null}
      </CardHeader>

      <CardContent>
        <form action={saveAction} className="space-y-5">
          {selectedDomains.map((domain) => (
            <input key={domain} type="hidden" name="selectedDomains" value={domain} />
          ))}
          {appliedStacks.map((stack) => (
              <input key={stack} type="hidden" name="selectedStacks" value={stack} />
            ))}

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {uk ? "Технічні, продуктові й дизайн-напрями" : "Engineering, Product & Design domains"}
            </p>
            <div className="flex flex-wrap gap-2">
              {coreDomains.map((domain) => {
                const active = selectedDomains.includes(domain.id);
                return (
                  <button
                    key={domain.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleDomain(domain.id)}
                    className={cn(
                      "inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-background text-foreground hover:bg-muted",
                    )}
                  >
                    {active ? <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" /> : null}
                    <span>{uk ? domain.labelUk : domain.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {visibleStacks.length > 0 ? (
            <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {uk
                  ? "Уточнити стек (Backend / Mobile / Data — опційно)"
                  : "Refine stack (Backend / Mobile / Data — optional)"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {visibleStacks.map((stack) => {
                  const active = selectedStacks.includes(stack.id);
                  return (
                    <button
                      key={stack.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleStack(stack.id)}
                      className={cn(
                        "inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                        active
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {active ? <CheckIcon className="size-3 shrink-0" aria-hidden="true" /> : null}
                      <span>{uk ? stack.labelUk : stack.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-border bg-background">
            <button
              type="button"
              onClick={() => setShowNonTech((v) => !v)}
              className="flex min-h-11 w-full items-center justify-between px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-muted/50"
            >
              <span>
                {uk
                  ? "Нетехнічні ролі в IT (HR, Recruiting, Marketing, Sales)"
                  : "Non-Tech IT roles (HR, Recruiting, Marketing, Sales)"}
              </span>
              <ChevronDownIcon
                className={cn("size-4 text-muted-foreground transition-transform", showNonTech && "rotate-180")}
                aria-hidden="true"
              />
            </button>
            {showNonTech ? (
              <div className="flex flex-wrap gap-2 border-t border-border p-3">
                {nonTechDomains.map((domain) => {
                  const active = selectedDomains.includes(domain.id);
                  return (
                    <button
                      key={domain.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleDomain(domain.id)}
                      className={cn(
                        "inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-medium transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-sm"
                          : "border-border bg-background text-foreground hover:bg-muted",
                      )}
                    >
                      {active ? <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" /> : null}
                      <span>{uk ? domain.labelUk : domain.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                {uk
                  ? "Власні ключові слова для robota.ua (через кому, до 5)"
                  : "Custom keywords for robota.ua (comma-separated, up to 5)"}
              </span>
              <Input
                name="customKeywords"
                value={customKeywordsInput}
                onChange={(e) => setCustomKeywordsInput(e.target.value)}
                placeholder={uk ? "Напр.: QA Manager, Playwright, Next.js" : "e.g. QA Manager, Playwright, Next.js"}
                className="min-h-10 rounded-xl"
              />
            </label>
            <SaveDirectionsButton uk={uk} disabled={!selectedDomains.length} />
          </div>
          {savedNotice && !dirty ? (
            <Link href="/vacancies" className="inline-block text-sm font-medium text-primary underline underline-offset-4">
              {uk ? "Переглянути вакансії" : "Browse vacancies"}
            </Link>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}

function sameChoices(left: readonly string[], right: readonly string[]) {
  return left.length === right.length && left.every((choice) => right.includes(choice));
}

function SaveDirectionsButton({ uk, disabled }: { uk: boolean; disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={disabled || pending} aria-busy={pending} className="min-h-10 rounded-xl px-5">
      {pending ? <LoaderCircleIcon className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
      {pending ? (uk ? "Зберігаємо…" : "Saving…") : (uk ? "Зберегти напрями" : "Save directions")}
    </Button>
  );
}
