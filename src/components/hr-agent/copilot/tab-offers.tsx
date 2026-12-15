"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AwardIcon, CalculatorIcon, CopyIcon, LoaderCircleIcon, PlusIcon, SparklesIcon, Trash2Icon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  employmentModels,
  hrWorkFormats,
  type EmploymentModel,
  type HrJobOffer,
  type HrOfferNegotiationResult,
  type HrWorkFormat,
} from "@/features/hr-agent/copilot-schemas";
import type { OfferTotalCompBreakdown } from "@/features/hr-agent/salary-benchmarks";

type OfferWithBreakdown = HrJobOffer & { breakdown: OfferTotalCompBreakdown };

const MODEL_LABELS: Record<EmploymentModel, [string, string]> = {
  fop_3: ["ФОП 3 гр. (~6% + ЄСВ)", "UA FOP 3 (~6% + SSC)"],
  diia_city: ["Дія.City гіг (~10% + ЄСВ)", "Diia.City Gig (~10%)"],
  b2b_eu: ["EU B2B (~18%)", "EU B2B (~18%)"],
  employment: ["Штат / Payroll (~23%)", "Employment / Payroll (~23%)"],
};

export function TabOffers({ aiConfigured }: { aiConfigured: boolean }) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "uk" ? uk : en);

  const [offers, setOffers] = useState<OfferWithBreakdown[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  // Form
  const [companyName, setCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [baseSalary, setBaseSalary] = useState("3500");
  const [currency, setCurrency] = useState<"USD" | "EUR" | "UAH">("USD");
  const [period, setPeriod] = useState<"monthly" | "annual">("monthly");
  const [employmentModel, setEmploymentModel] = useState<EmploymentModel>("fop_3");
  const [bonusAnnual, setBonusAnnual] = useState("0");
  const [equityAnnual, setEquityAnnual] = useState("0");
  const [ptoDays, setPtoDays] = useState("20");
  const [workFormat, setWorkFormat] = useState<HrWorkFormat>("remote");
  const [benefitsNotes, setBenefitsNotes] = useState("");

  // Negotiation
  const [targetOfferId, setTargetOfferId] = useState("");
  const [desiredIncrease, setDesiredIncrease] = useState("10");
  const [prioritiesNote, setPrioritiesNote] = useState("");
  const [negBusy, setNegBusy] = useState(false);
  const [strategy, setStrategy] = useState<HrOfferNegotiationResult | null>(null);

  useEffect(() => {
    fetch(`/api/hr-agent/offers?language=${language}`, { cache: "no-store" })
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data.offers)) {
          setOffers(data.offers);
          if (data.offers[0]) setTargetOfferId(data.offers[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [language]);

  async function addOffer(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/offers?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          companyName,
          roleTitle,
          baseSalary: Number(baseSalary) || 0,
          currency,
          period,
          employmentModel,
          bonusAnnual: Number(bonusAnnual) || 0,
          equityAnnual: Number(equityAnnual) || 0,
          ptoDays: Number(ptoDays) || 20,
          workFormat,
          benefitsNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося зберегти офер.", "Failed to save offer."));
      setOffers(prev => [data.offer, ...prev]);
      setTargetOfferId(data.offer.id);
      setFormOpen(false);
      setCompanyName("");
      setRoleTitle("");
      setBenefitsNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Помилка збереження.", "Save error."));
    } finally {
      setBusy(false);
    }
  }

  async function removeOffer(id: string) {
    setBusy(true);
    try {
      await fetch(`/api/hr-agent/offers?language=${language}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      setOffers(prev => prev.filter(o => o.id !== id));
    } finally {
      setBusy(false);
    }
  }

  async function generateNegotiation() {
    setNegBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/offers/negotiate?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          targetOfferId: targetOfferId || offers[0]?.id,
          desiredIncreasePercent: Number(desiredIncrease) || 10,
          prioritiesNote,
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося згенерувати стратегію торгу.", "Failed to generate negotiation strategy."));
      setStrategy(data.strategy);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Помилка генерації.", "Generation error."));
    } finally {
      setNegBusy(false);
    }
  }

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      // ignore
    }
  }

  const bestNetId = offers.length > 1
    ? [...offers].sort((a, b) => b.breakdown.monthlyNetEstimate - a.breakdown.monthlyNetEstimate)[0]?.id
    : null;

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <CalculatorIcon className="size-4 text-primary" />
            {t("Калькулятор і порівняння оферів (Total Comp Gross → Net)", "Offer Comparison & Net Total Comp Calculator")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("Порівняйте 2–3 пропозиції за чистим доходом на руки (ФОП / Дія.City / EU B2B / Штат), бонусами, опціонами та відпусткою.", "Compare 2–3 offers by net take-home pay, bonuses, equity, and PTO value.")}
          </p>
        </div>
        <Button size="sm" onClick={() => setFormOpen(v => !v)}>
          <PlusIcon />
          {t("Додати офер", "Add Offer")}
        </Button>
      </div>

      {formOpen && (
        <form onSubmit={addOffer} className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1 text-xs font-medium">
              {t("Компанія", "Company")}
              <Input required value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="Acme Tech" />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              {t("Посада", "Role")}
              <Input required value={roleTitle} onChange={e => setRoleTitle(e.target.value)} placeholder="Senior Fullstack Engineer" />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              {t("Базова ставка", "Base salary")}
              <Input required type="number" min={100} value={baseSalary} onChange={e => setBaseSalary(e.target.value)} />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              {t("Період / Валюта", "Period / Currency")}
              <div className="flex gap-1.5">
                <select className="h-10 flex-1 rounded-lg border border-input bg-background px-2 text-xs" value={period} onChange={e => setPeriod(e.target.value as "monthly" | "annual")}>
                  <option value="monthly">{t("Місяць", "Monthly")}</option>
                  <option value="annual">{t("Рік", "Annual")}</option>
                </select>
                <select className="h-10 w-20 rounded-lg border border-input bg-background px-2 text-xs" value={currency} onChange={e => setCurrency(e.target.value as "USD" | "EUR" | "UAH")}>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="UAH">UAH</option>
                </select>
              </div>
            </label>
            <label className="grid gap-1 text-xs font-medium">
              {t("Модель оподаткування", "Tax / Engagement model")}
              <select className="h-10 rounded-lg border border-input bg-background px-2 text-xs" value={employmentModel} onChange={e => setEmploymentModel(e.target.value as EmploymentModel)}>
                {employmentModels.map(m => <option key={m} value={m}>{t(...MODEL_LABELS[m])}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium">
              {t("Річний бонус", "Annual bonus")}
              <Input type="number" min={0} value={bonusAnnual} onChange={e => setBonusAnnual(e.target.value)} />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              {t("Опціони / Equity на рік", "Annual Equity")}
              <Input type="number" min={0} value={equityAnnual} onChange={e => setEquityAnnual(e.target.value)} />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              {t("Оплачувана відпустка (днів)", "Paid PTO days")}
              <Input type="number" min={0} max={60} value={ptoDays} onChange={e => setPtoDays(e.target.value)} />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-medium">
              {t("Формат", "Work format")}
              <select className="h-10 rounded-lg border border-input bg-background px-2 text-xs" value={workFormat} onChange={e => setWorkFormat(e.target.value as HrWorkFormat)}>
                {hrWorkFormats.map(w => <option key={w} value={w}>{w}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium">
              {t("Бенефіти / примітки (страховка, перегляд ЗП, техніка)", "Benefits & review notes")}
              <Input value={benefitsNotes} onChange={e => setBenefitsNotes(e.target.value)} placeholder={t("Медстрахування, перегляд кожні 6 міс.", "Health insurance, 6-month salary review")} />
            </label>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{busy && <LoaderCircleIcon className="animate-spin" />}{t("Зберегти офер", "Save Offer")}</Button>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>{t("Скасувати", "Cancel")}</Button>
          </div>
        </form>
      )}

      {!loading && offers.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            {t("Додайте 1–3 офери, щоб порівняти чистий дохід (Net Total Comp) і згенерувати скрипт переговорів.", "Add 1–3 offers to compare Net Total Comp and generate counter-offer scripts.")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {offers.map(offer => {
            const isBest = bestNetId === offer.id;
            return (
              <Card key={offer.id} className={isBest ? "border-emerald-500/50" : ""}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-1.5 text-base">
                        {isBest && <AwardIcon className="size-4 text-emerald-500" />}
                        {offer.companyName}
                      </CardTitle>
                      <CardDescription>{offer.roleTitle} · {offer.workFormat}</CardDescription>
                    </div>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void removeOffer(offer.id)}>
                      <Trash2Icon className="size-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-primary/10 p-2.5">
                      <p className="text-[11px] text-primary">{t("Чистими / міс (Net)", "Est. Net / mo")}</p>
                      <p className="mt-0.5 text-lg font-bold text-primary">
                        {offer.breakdown.monthlyNetEstimate.toLocaleString()} {offer.currency}
                      </p>
                    </div>
                    <div className="rounded-lg bg-muted p-2.5">
                      <p className="text-[11px] text-muted-foreground">{t("Total Comp / рік", "Annual Gross")}</p>
                      <p className="mt-0.5 text-lg font-semibold">
                        {offer.breakdown.annualGross.toLocaleString()} {offer.currency}
                      </p>
                    </div>
                  </div>
                  <dl className="space-y-1 text-xs text-muted-foreground">
                    <div className="flex justify-between">
                      <dt>{t("Модель:", "Model:")}</dt>
                      <dd className="font-medium text-foreground">{t(...MODEL_LABELS[offer.employmentModel])}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>{t("Ефективні податки:", "Effective tax:")}</dt>
                      <dd className="font-medium text-foreground">~{offer.breakdown.effectiveTaxRatePercent}%</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>{t("Бонус + Equity/рік:", "Bonus + Equity/yr:")}</dt>
                      <dd className="font-medium text-foreground">{(offer.bonusAnnual + offer.equityAnnual).toLocaleString()} {offer.currency}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>{t("Відпустка (PTO):", "Paid PTO:")}</dt>
                      <dd className="font-medium text-foreground">{offer.ptoDays} {t("дн.", "days")} (~{offer.breakdown.ptoDollarValueAnnual.toLocaleString()} {offer.currency})</dd>
                    </div>
                  </dl>
                  {offer.benefitsNotes && <p className="rounded bg-muted/50 p-2 text-xs text-muted-foreground">{offer.benefitsNotes}</p>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* AI Salary Negotiation & Counter-Offer Generator */}
      {offers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Генератор переговорів (Counter-Offer) і фідбеку", "Salary Negotiation & Counter-Offer Coach")}</CardTitle>
            <CardDescription>
              {t("Отримайте аргументований лист для торгу без ризику втратити офер + тези для дзвінка.", "Get a diplomatic counter-offer email backed by market data + call talking points.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="grid gap-1 text-xs font-medium">
                {t("Який офер покращуємо", "Target offer to negotiate")}
                <select className="h-10 rounded-lg border border-input bg-background px-2 text-sm" value={targetOfferId} onChange={e => setTargetOfferId(e.target.value)}>
                  {offers.map(o => <option key={o.id} value={o.id}>{o.companyName} — {o.roleTitle}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("Бажане підвищення (%)", "Desired increase (%)")}
                <Input type="number" min={1} max={50} value={desiredIncrease} onChange={e => setDesiredIncrease(e.target.value)} />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("Ваші пріоритети (необов’язково)", "Your priorities (optional)")}
                <Input value={prioritiesNote} onChange={e => setPrioritiesNote(e.target.value)} placeholder={t("Напр. signing bonus або перегляд за 3 міс.", "e.g. signing bonus or 3-mo review")} />
              </label>
            </div>
            <Button disabled={negBusy || !aiConfigured} onClick={generateNegotiation}>
              {negBusy ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
              {negBusy ? t("Готуємо стратегію торгу…", "Building negotiation plan…") : t("Згенерувати Counter-Offer і аргументи", "Generate Counter-Offer & Strategy")}
            </Button>

            {strategy && (
              <div className="space-y-4">
                <p className="rounded-lg bg-muted p-3 text-sm leading-6">{strategy.assessment}</p>
                <div className="grid gap-3 md:grid-cols-2 text-xs leading-5">
                  <div className="rounded-xl border border-border p-3">
                    <p className="font-semibold text-primary">{t("Ваші сильні аргументи", "Leverage Points")}</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4">{strategy.leveragePoints.map((p, i) => <li key={i}>{p}</li>)}</ul>
                  </div>
                  <div className="rounded-xl border border-border p-3">
                    <p className="font-semibold text-primary">{t("Тези для усної розмови", "Verbal Call Talking Points")}</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4">{strategy.verbalTalkingPoints.map((p, i) => <li key={i}>{p}</li>)}</ul>
                  </div>
                </div>
                <div className="space-y-2 rounded-xl border border-primary/30 bg-card p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">{t("Лист із контрпропозицією (Counter-Offer)", "Counter-Offer Email")}</p>
                    <Button size="sm" variant="outline" onClick={() => copy("counter", strategy.counterOfferEmail)}>
                      <CopyIcon className="size-3.5" />
                      {copied === "counter" ? t("Скопійовано", "Copied") : t("Копіювати", "Copy")}
                    </Button>
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{strategy.counterOfferEmail}</p>
                </div>
                <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">{t("Шаблон запиту конструктивного фідбеку після відмови", "Rejection Feedback Request Template")}</p>
                    <Button size="sm" variant="outline" onClick={() => copy("reject", strategy.rejectionFeedbackEmail)}>
                      <CopyIcon className="size-3.5" />
                      {copied === "reject" ? t("Скопійовано", "Copied") : t("Копіювати", "Copy")}
                    </Button>
                  </div>
                  <p className="whitespace-pre-wrap text-xs leading-6 text-muted-foreground">{strategy.rejectionFeedbackEmail}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
