"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Popover } from "@base-ui/react/popover";
import { CopyIcon, InfoIcon, MailIcon, MessageCircleIcon, PlayIcon, SparklesIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button, buttonVariants } from "@/components/ui/button";
import { PageIntro } from "@/components/common/page-intro";
import { useLanguage, type AppLanguage } from "@/components/providers/language-provider";
import { qaLeadsCopy } from "@/components/qa-leads/copy";
import { QaLeadConfigEditor } from "@/components/qa-leads/qa-lead-config-editor";
import { OutreachEditor } from "@/components/qa-leads/outreach-editor";
import { defaultIcpPrompt, defaultLeadQueries, previousDefaultIcpPrompt, leadConfigSchema, leadDraftSchema, type LeadConfig } from "@/features/qa-leads/config";
import { GOOGLE_RESULTS_PER_PAGE, MAX_GOOGLE_PAGES, RESULTS_PER_RUN } from "@/features/qa-leads/search-batches";
import { emptyOutreachSettings, gmailComposeUrl, outreachSettingsSchema, type OutreachSettings } from "@/features/qa-leads/outreach";
import { COMPANY_LEAD_PAGE_SIZE } from "@/features/qa-leads/lead-pagination";
import type { CompanyLeadStats, CompanyLeadStatus } from "@/server/services/company-lead-service";

type Lead = { id: string; name: string; website: string; email: string | null; linkedinUrl: string | null; telegramUrl: string | null; description: string | null; qualification: string; matchEvidence: string | null; regionEvidence: string | null; status: CompanyLeadStatus; extractedAt: string | Date | null };
type RunSummary = { employerCount?: number; nextCursor?: string | null; found: number; created: number; updated: number; matched: number; review: number; rejected: number; skipped: number; failed: number; aiUnavailable: number; searchFailed: boolean; reasons: Record<string, number> };
type LeadCopy = (typeof qaLeadsCopy)[AppLanguage];
const statusTone: Record<CompanyLeadStatus, string> = {
  new: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200",
  contacted: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
  replied: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  not_interested: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
};
const statusDot: Record<CompanyLeadStatus, string> = { new: "bg-sky-500", contacted: "bg-amber-500", replied: "bg-emerald-500", not_interested: "bg-slate-500" };

function reasonLabel(reason: string, copy: LeadCopy) {
  const status = reason.match(/\((\d{3})\)/)?.[1] ?? null;
  if (reason.startsWith("Gemini request failed")) return copy.geminiReason(status);
  if (reason.startsWith("SerpApi request failed")) return copy.serpapiReason(status);
  return copy.reasonLabels[reason as keyof typeof copy.reasonLabels] ?? copy.otherReason;
}

function RunFeedback({ summary, copy }: { summary: RunSummary; copy: LeadCopy }) {
  const reasons = Object.entries(summary.reasons ?? {}).filter(([, count]) => count > 0);
  const details = copy.runDetails(summary.rejected, summary.skipped, summary.failed, summary.aiUnavailable);
  return <section role="status" aria-live="polite" className="rounded-xl border border-border bg-card p-4 text-sm shadow-sm">
    <div className="flex items-center gap-1.5">
      <h2 className="font-heading font-medium text-foreground">{summary.searchFailed ? copy.runInterrupted : copy.runFinished}</h2>
      {reasons.length ? <Popover.Root>
        <Popover.Trigger type="button" aria-label={copy.reasonsTitle} className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"><InfoIcon className="size-4" /></Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="start" sideOffset={8} className="z-50">
            <Popover.Popup className="w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg outline-none">
              <Popover.Title className="font-heading text-sm font-medium">{copy.reasonsTitle}</Popover.Title>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">{reasons.map(([reason, count]) => <li key={reason} className="flex items-start justify-between gap-4"><span>{reasonLabel(reason, copy)}</span><span className="shrink-0 tabular-nums font-medium text-foreground">{count}</span></li>)}</ul>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root> : null}
    </div>
    {summary.employerCount !== undefined ? <p className="mt-2 text-muted-foreground">{copy.vacancyEmployerCount(summary.employerCount)}</p> : null}
    <p className="mt-2 text-foreground">{copy.runResult(summary.found, summary.created ?? 0, summary.updated ?? 0)}</p>
    <p className="mt-1 text-muted-foreground">{copy.qualificationResult(summary.matched, summary.review)}</p>
    {details ? <p className="mt-1 text-muted-foreground">{details}</p> : null}
    {summary.searchFailed ? <p className="mt-3 text-destructive">{copy.retrySearch}</p> : null}
  </section>;
}

function CompanyStats({ stats, copy }: { stats: CompanyLeadStats; copy: LeadCopy }) {
  return <aside className="h-fit rounded-xl border bg-card p-4 xl:sticky xl:top-6">
    <h2 className="font-heading text-sm font-medium">{copy.statsTitle}</h2>
    <p className="mt-1 text-3xl font-semibold tracking-tight">{stats.total}</p>
    <p className="text-xs text-muted-foreground">{copy.statsTotal}</p>
    <dl className="mt-4 space-y-2 text-sm">{(Object.entries(copy.statuses) as [CompanyLeadStatus, string][]).map(([status, label]) => <div key={status} className="flex items-center justify-between gap-3"><dt><span className={`mr-2 inline-block size-2 rounded-full ${statusDot[status]}`} />{label}</dt><dd className="font-medium tabular-nums">{stats[status]}</dd></div>)}</dl>
  </aside>;
}

const CONFIG_STORAGE_KEY = "qa-leads-search-config-v1";
const PAGE_STORAGE_KEY = "qa-leads-search-page-v2";
const EMPLOYER_CURSOR_STORAGE_KEY = "qa-leads-employer-cursor-v1";
const OUTREACH_STORAGE_KEY = "qa-leads-outreach-v2";
const defaultConfig: LeadConfig = { icpPrompt: defaultIcpPrompt, queries: defaultLeadQueries };

export function QaLeadsClient({ initialCompanies, initialTotal, initialStats }: { initialCompanies: Lead[]; initialTotal: number; initialStats: CompanyLeadStats }) {
  const router = useRouter();
  const { language } = useLanguage();
  const copy = qaLeadsCopy[language];
  const [companies, setCompanies] = useState(initialCompanies);
  const [companyPage, setCompanyPage] = useState(1);
  const [companyTotal, setCompanyTotal] = useState(initialTotal);
  const [companyStats, setCompanyStats] = useState(initialStats);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const pageCount = Math.max(1, Math.ceil(companyTotal / COMPANY_LEAD_PAGE_SIZE));
  const [config, setConfig] = useState<LeadConfig>(defaultConfig);
  const [outreach, setOutreach] = useState<OutreachSettings>(emptyOutreachSettings);
  const [outreachOpen, setOutreachOpen] = useState(false);
  const [draftOpened, setDraftOpened] = useState(false);
  const [outreachError, setOutreachError] = useState<"resumeRequired" | "outreachGenerateError" | "anotherCompanyDraft" | "outreachRequired" | null>(null);
  const [generatingOutreach, setGeneratingOutreach] = useState(false);
  const [generatedFor, setGeneratedFor] = useState<{ id: string; name: string } | null>(null);
  const [searchPage, setSearchPage] = useState(0);
  const [employerCursor, setEmployerCursor] = useState<string | null>("");
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [runError, setRunError] = useState(false);
  const totalBatches = config.queries.length * MAX_GOOGLE_PAGES * GOOGLE_RESULTS_PER_PAGE / RESULTS_PER_RUN;
  const [generating, setGenerating] = useState(false);
  const [configError, setConfigError] = useState("");
  const [configNotice, setConfigNotice] = useState("");
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(window.localStorage.getItem(CONFIG_STORAGE_KEY) ?? "null");
        const parsed = leadDraftSchema.safeParse(saved);
        const oldDefaultProfile = parsed.success && (parsed.data.icpPrompt.includes("Do not infer whether a studio has an internal QA team.") || parsed.data.icpPrompt === previousDefaultIcpPrompt);
        if (oldDefaultProfile) window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(defaultConfig));
        else if (parsed.success) setConfig(parsed.data);
        const profile = parsed.success && !oldDefaultProfile ? parsed.data.icpPrompt.trim() : defaultIcpPrompt;
        const employerProgress = JSON.parse(window.localStorage.getItem(EMPLOYER_CURSOR_STORAGE_KEY) ?? "null");
        if (employerProgress?.profile === profile && (typeof employerProgress.cursor === "string" || employerProgress.cursor === null)) {
          setEmployerCursor(employerProgress.cursor);
        }
        const savedOutreach = outreachSettingsSchema.safeParse(JSON.parse(window.localStorage.getItem(OUTREACH_STORAGE_KEY) ?? "null"));
        if (savedOutreach.success) setOutreach(savedOutreach.data);
        const savedPage = Number(window.localStorage.getItem(PAGE_STORAGE_KEY));
        const queryCount = parsed.success && !oldDefaultProfile ? parsed.data.queries.length : defaultLeadQueries.length;
        if (!oldDefaultProfile && Number.isInteger(savedPage) && savedPage >= 0 && savedPage <= queryCount * MAX_GOOGLE_PAGES * GOOGLE_RESULTS_PER_PAGE / RESULTS_PER_RUN) setSearchPage(savedPage);
      } catch { /* Use the default profile. */ }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  function changeConfig(next: LeadConfig) {
    setConfig(next); setConfigError(""); setConfigNotice("");
    setRunSummary(null); setRunError(false);
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next));
    setSearchPage(0); window.localStorage.setItem(PAGE_STORAGE_KEY, "0");
    if (next.icpPrompt !== config.icpPrompt) resetEmployerSearch();
  }
  function resetEmployerSearch() {
    setEmployerCursor("");
    window.localStorage.removeItem(EMPLOYER_CURSOR_STORAGE_KEY);
  }
  function resetConfig() { changeConfig(defaultConfig); }
  function changeOutreach(next: OutreachSettings) {
    if (next.subject !== outreach.subject || next.message !== outreach.message) setGeneratedFor(null);
    setOutreach(next); setOutreachError(null); setDraftOpened(false);
    window.localStorage.setItem(OUTREACH_STORAGE_KEY, JSON.stringify(next));
  }
  async function generateOutreach(company: Lead) {
    setOutreachOpen(true);
    if (outreach.resumeText.trim().length < 50) { setOutreachError("resumeRequired"); return; }
    setGeneratingOutreach(true); setOutreachError(null);
    try {
      const response = await fetch("/api/qa-leads/outreach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ language, resumeText: outreach.resumeText, companyName: company.name, companyDescription: company.description ?? "", companyServices: company.matchEvidence ?? "" }) });
      if (response.status === 401) { router.replace("/qa-leads/unlock"); return; }
      if (!response.ok) throw new Error("Generation failed");
      const draft = await response.json() as { subject: string; message: string };
      const next = { ...outreach, subject: draft.subject, message: draft.message };
      setOutreach(next); setDraftOpened(false); window.localStorage.setItem(OUTREACH_STORAGE_KEY, JSON.stringify(next));
      setGeneratedFor({ id: company.id, name: company.name });
    } catch { setOutreachError("outreachGenerateError"); }
    finally { setGeneratingOutreach(false); }
  }
  function openGmail(company: Lead) {
    if (!company.email) return;
    if (generatedFor && generatedFor.id !== company.id) { setOutreachOpen(true); setOutreachError("anotherCompanyDraft"); return; }
    if (!outreachSettingsSchema.safeParse(outreach).success || !outreach.gmailAccount || !outreach.subject.trim() || !outreach.message.trim()) { setOutreachOpen(true); setOutreachError("outreachRequired"); return; }
    window.open(gmailComposeUrl(outreach.gmailAccount, company.email, outreach.subject, outreach.message), "_blank", "noopener,noreferrer");
    setDraftOpened(true);
  }
  function messageReadyFor(company: Lead) {
    if (generatedFor && generatedFor.id !== company.id) { setOutreachOpen(true); setOutreachError("anotherCompanyDraft"); return false; }
    if (!outreach.message.trim()) { setOutreachOpen(true); setOutreachError("outreachRequired"); return false; }
    return true;
  }
  async function generateQueries() {
    if (config.icpPrompt.trim().length < 20 || config.icpPrompt.length > 1800) { setConfigError(copy.configError); return; }
    setGenerating(true); setConfigError(""); setConfigNotice("");
    try {
      const response = await fetch("/api/qa-leads/queries", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ icpPrompt: config.icpPrompt }) });
      if (response.status === 401) { router.replace("/qa-leads/unlock"); return; }
      const payload = await response.json() as { queries?: string[]; fallback?: boolean; reason?: string };
      if (!response.ok) { setConfigError(copy.generateErrorFor(payload.reason ?? "unavailable")); return; }
      if (!payload.queries || !leadConfigSchema.safeParse({ ...config, queries: payload.queries }).success) throw new Error("Invalid generated queries");
      changeConfig({ ...config, queries: payload.queries });
      if (payload.fallback) setConfigNotice(copy.fallbackQueries);
    } catch { setConfigError(copy.generateError); }
    finally { setGenerating(false); }
  }
  const [saving, setSaving] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [deleteError, setDeleteError] = useState(false);
  async function loadCompanies(page: number) {
    setLoadingCompanies(true);
    try {
      const response = await fetch(`/api/qa-leads?page=${page}`);
      if (response.status === 401) { router.replace("/qa-leads/unlock"); return; }
      if (!response.ok) throw new Error("Could not load companies");
      const payload = await response.json() as { companies: Lead[]; total: number; stats: CompanyLeadStats };
      setCompanies(payload.companies); setCompanyTotal(payload.total); setCompanyStats(payload.stats); setCompanyPage(page);
    } catch { setStatusError(copy.loadCompaniesError); }
    finally { setLoadingCompanies(false); }
  }
  async function deleteLead() {
    const company = deleteTarget;
    if (!company || deleting) return;
    setDeleting(company.id);
    setDeleteError(false);
    try {
      const response = await fetch(`/api/qa-leads?id=${encodeURIComponent(company.id)}`, { method: "DELETE" });
      if (response.status === 401) { setDeleteTarget(null); router.replace("/qa-leads/unlock"); return; }
      if (!response.ok) throw new Error(copy.deleteError);
      setDeleteTarget(null);
      await loadCompanies(companyPage > 1 && companies.length === 1 ? companyPage - 1 : companyPage);
    } catch { setDeleteError(true); }
    finally { setDeleting(null); }
  }
  async function updateStatus(id: string, status: CompanyLeadStatus) {
    setSaving(id);
    setStatusError("");
    try {
      const response = await fetch("/api/qa-leads", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, status }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error);
      await loadCompanies(companyPage);
    } catch { setStatusError(copy.statusError); }
    finally { setSaving(null); }
  }
  async function runParser(fromVacancies = false) {
    if (fromVacancies ? employerCursor === null : searchPage >= totalBatches) return;
    const parsed = fromVacancies
      ? leadConfigSchema.pick({ icpPrompt: true }).safeParse({ icpPrompt: config.icpPrompt })
      : leadConfigSchema.safeParse({ ...config, queries: config.queries.map((query) => query.trim()) });
    if (!parsed.success) { setConfigError(copy.configError); return; }
    setRunning(true); setRunSummary(null); setRunError(false);
    try {
      const body = fromVacancies ? { ...parsed.data, cursor: employerCursor } : { ...parsed.data, page: searchPage };
      const response = await fetch("/api/qa-leads/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (response.status === 401) { router.replace("/qa-leads/unlock"); return; }
      const payload = await response.json() as RunSummary;
      if (!response.ok) throw new Error(copy.runError);
      setRunSummary(payload);
      await loadCompanies(1);
      if (payload.searchFailed) return;
      if (fromVacancies) {
        const cursor = payload.nextCursor ?? null;
        setEmployerCursor(cursor);
        window.localStorage.setItem(EMPLOYER_CURSOR_STORAGE_KEY, JSON.stringify({ profile: parsed.data.icpPrompt, cursor }));
      } else {
        const nextPage = searchPage + 1;
        setSearchPage(nextPage);
        window.localStorage.setItem(PAGE_STORAGE_KEY, String(nextPage));
      }
    } catch { setRunError(true); }
    finally { setRunning(false); }
  }
  async function copyAndOpen(company: Lead) { if (!company.linkedinUrl || !messageReadyFor(company)) return; await navigator.clipboard.writeText(outreach.message); window.open(company.linkedinUrl, "_blank", "noopener,noreferrer"); }
  function openTelegram(company: Lead) { if (!company.telegramUrl || !messageReadyFor(company)) return; window.open(`https://t.me/share/url?url=${encodeURIComponent(company.telegramUrl)}&text=${encodeURIComponent(outreach.message)}`, "_blank", "noopener,noreferrer"); }
  return (
    <>
      <div className="space-y-6">
        <PageIntro title={copy.title} description={copy.description} />
        <QaLeadConfigEditor config={config} language={language} generating={generating} error={configError} notice={configNotice} onChange={changeConfig} onGenerate={generateQueries} onReset={resetConfig} />
        <OutreachEditor settings={outreach} language={language} generating={generatingOutreach} error={outreachError ? copy[outreachError] : ""} generatedFor={generatedFor?.name ?? ""} open={outreachOpen} onToggle={setOutreachOpen} onChange={changeOutreach} />
        {draftOpened ? <p role="status" className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-foreground">{copy.draftOpenedNotice}</p> : null}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
            <p className="text-sm text-muted-foreground">{copy.serverKeys} {copy.searchPage(searchPage + 1, totalBatches)}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={running || searchPage === 0} onClick={() => { setSearchPage(0); setRunSummary(null); setRunError(false); window.localStorage.setItem(PAGE_STORAGE_KEY, "0"); }}>{copy.restartSearch}</Button>
              <Button disabled={running || searchPage >= totalBatches} onClick={() => runParser()}><PlayIcon />{running ? copy.running : copy.run}</Button>
              {employerCursor === null
                ? <Button variant="outline" disabled={running} onClick={resetEmployerSearch}>{copy.restartVacancyEmployers}</Button>
                : <Button variant="outline" disabled={running} onClick={() => runParser(true)}>{copy.runVacancyEmployers}</Button>}
            </div>
          </div>
          {runSummary ? <RunFeedback summary={runSummary} copy={copy} /> : null}
          {runError ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">{copy.runError}</p> : null}
          {employerCursor === null ? <p className="text-sm text-muted-foreground">{copy.vacancyEmployersComplete}</p> : null}
          {searchPage >= totalBatches ? <p className="text-sm text-muted-foreground">{copy.searchComplete}</p> : null}
          {statusError ? <p role="alert" className="text-sm text-destructive">{statusError}</p> : null}
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[950px] text-sm">
              <thead className="border-b bg-muted/40 text-left text-muted-foreground">
                <tr><th className="p-3 font-medium">{copy.company}</th><th className="p-3 font-medium">{copy.contacts}</th><th className="p-3 font-medium">{copy.details}</th><th className="p-3 font-medium">{copy.qualification}</th><th className="p-3 font-medium">{copy.status}</th><th className="p-3 font-medium">{copy.actions}</th></tr>
              </thead>
              <tbody>
                {companies.map((company) => <tr key={company.id} className="border-b last:border-0 align-top">
                  <td className="p-3"><a href={company.website} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">{company.name}</a><p className="mt-1 max-w-52 truncate text-xs text-muted-foreground">{company.website}</p></td>
                  <td className="p-3"><div className="flex gap-1">
                    {company.email ? <Button size="sm" variant="outline" onClick={() => openGmail(company)} title={copy.email}><MailIcon />{copy.gmailDraftButton}</Button> : null}
                    {company.telegramUrl ? <Button size="icon-xs" variant="outline" onClick={() => openTelegram(company)} aria-label={copy.telegram}><MessageCircleIcon /></Button> : null}
                    {company.linkedinUrl ? <Button size="icon-xs" variant="outline" onClick={() => copyAndOpen(company)} aria-label={copy.linkedin}><CopyIcon /></Button> : null}
                    <Button size="icon-xs" variant="outline" disabled={generatingOutreach} onClick={() => generateOutreach(company)} aria-label={`${copy.generateMessage}: ${company.name}`}><SparklesIcon /></Button>
                  </div></td>
                  <td className="max-w-xs p-3 text-xs leading-5 text-muted-foreground">
                    <div className="line-clamp-3 wrap-anywhere" title={company.description ?? undefined}>{company.description ?? "—"}</div>
                  </td>
                  <td className="max-w-xs p-3 text-xs leading-5">
                    <div
                      className="line-clamp-3 wrap-anywhere"
                      title={[company.qualification === "matched" ? copy.matched : copy.review, company.matchEvidence, company.regionEvidence].filter(Boolean).join("\n")}
                    >
                      <span className="block truncate font-medium">{company.qualification === "matched" ? copy.matched : copy.review}</span>
                      {company.matchEvidence ? <span className="block truncate text-muted-foreground">{copy.matchEvidence}: “{company.matchEvidence}”</span> : null}
                      {company.regionEvidence ? <span className="block truncate text-muted-foreground">{copy.regionEvidence}: “{company.regionEvidence}”</span> : null}
                    </div>
                  </td>
                  <td className="p-3"><select aria-label={copy.status} disabled={saving === company.id} value={company.status} onChange={(event) => updateStatus(company.id, event.target.value as CompanyLeadStatus)} className={`h-8 rounded-full border px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-50 ${statusTone[company.status]}`}>{Object.entries(copy.statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></td>
                  <td className="p-3"><Button size="sm" variant="destructive" disabled={deleting === company.id} onClick={() => { setDeleteTarget(company); setDeleteError(false); }} aria-label={`${copy.delete}: ${company.name}`}><Trash2Icon />{copy.delete}</Button></td>
                </tr>)}
                {!companies.length ? <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">{copy.empty}</td></tr> : null}
              </tbody>
            </table>
          </div>
          <CompanyStats stats={companyStats} copy={copy} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <p>{copy.companyPagination(companyPage, pageCount, companyTotal)}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={loadingCompanies || companyPage <= 1} onClick={() => loadCompanies(companyPage - 1)}>{copy.previousPage}</Button>
              <Button variant="outline" size="sm" disabled={loadingCompanies || companyPage >= pageCount} onClick={() => loadCompanies(companyPage + 1)}>{copy.nextPage}</Button>
            </div>
          </div>
        </div>
      </div>
      <Dialog.Root open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open && !deleting) { setDeleteTarget(null); setDeleteError(false); } }}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-[2px]" />
          <Dialog.Viewport className="fixed inset-0 z-[101] grid place-items-center overflow-y-auto p-4">
            <Dialog.Popup className="w-full max-w-md rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-2xl shadow-slate-950/20 outline-none">
              <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive"><Trash2Icon className="size-5" /></div>
              <Dialog.Title className="font-heading text-lg font-medium text-foreground">{copy.deleteTitle}</Dialog.Title>
              <Dialog.Description className="mt-2 break-words text-sm leading-6 text-muted-foreground">{copy.deleteConfirm(deleteTarget?.name ?? "")}</Dialog.Description>
              {deleteError ? <p role="alert" className="mt-4 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">{copy.deleteError}</p> : null}
              <div className="mt-6 flex justify-end gap-2">
                <Dialog.Close type="button" className={buttonVariants({ variant: "outline" })} disabled={Boolean(deleting)}>{copy.cancel}</Dialog.Close>
                <Button type="button" variant="destructive" disabled={Boolean(deleting)} onClick={deleteLead}><Trash2Icon />{deleting ? copy.deleting : copy.delete}</Button>
              </div>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
