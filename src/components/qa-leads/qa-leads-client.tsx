"use client";

import { CopyIcon, ExternalLinkIcon, MailIcon, MessageCircleIcon, PlayIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { PageIntro } from "@/components/common/page-intro";
import { useLanguage } from "@/components/providers/language-provider";
import { qaLeadsCopy } from "@/components/qa-leads/copy";
import { QaLeadConfigEditor } from "@/components/qa-leads/qa-lead-config-editor";
import { defaultIcpPrompt, defaultLeadQueries, leadConfigSchema, leadDraftSchema, type LeadConfig } from "@/features/qa-leads/config";
import { GOOGLE_RESULTS_PER_PAGE, MAX_GOOGLE_PAGES, RESULTS_PER_RUN } from "@/features/qa-leads/search-batches";
import type { CompanyLeadStatus } from "@/server/services/company-lead-service";

type Lead = { id: string; name: string; website: string; email: string | null; linkedinUrl: string | null; telegramUrl: string | null; description: string | null; qualification: string; matchEvidence: string | null; regionEvidence: string | null; status: CompanyLeadStatus; extractedAt: string | Date | null };
const CONFIG_STORAGE_KEY = "qa-leads-search-config-v1";
const PAGE_STORAGE_KEY = "qa-leads-search-page-v2";
const defaultConfig: LeadConfig = { icpPrompt: defaultIcpPrompt, queries: defaultLeadQueries };

export function QaLeadsClient({ initialCompanies }: { initialCompanies: Lead[] }) {
  const router = useRouter();
  const { language } = useLanguage();
  const copy = qaLeadsCopy[language];
  const [companies, setCompanies] = useState(initialCompanies);
  const [config, setConfig] = useState<LeadConfig>(defaultConfig);
  const [searchPage, setSearchPage] = useState(0);
  const totalBatches = config.queries.length * MAX_GOOGLE_PAGES * GOOGLE_RESULTS_PER_PAGE / RESULTS_PER_RUN;
  const [generating, setGenerating] = useState(false);
  const [configError, setConfigError] = useState("");
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(window.localStorage.getItem(CONFIG_STORAGE_KEY) ?? "null");
        const parsed = leadDraftSchema.safeParse(saved);
        if (parsed.success) setConfig(parsed.data);
        const savedPage = Number(window.localStorage.getItem(PAGE_STORAGE_KEY));
        const queryCount = parsed.success ? parsed.data.queries.length : defaultLeadQueries.length;
        if (Number.isInteger(savedPage) && savedPage >= 0 && savedPage <= queryCount * MAX_GOOGLE_PAGES * GOOGLE_RESULTS_PER_PAGE / RESULTS_PER_RUN) setSearchPage(savedPage);
      } catch { /* Use the default profile. */ }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  function changeConfig(next: LeadConfig) {
    setConfig(next); setConfigError("");
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next));
    setSearchPage(0); window.localStorage.setItem(PAGE_STORAGE_KEY, "0");
  }
  function resetConfig() { changeConfig(defaultConfig); }
  async function generateQueries() {
    if (config.icpPrompt.trim().length < 20 || config.icpPrompt.length > 1800) { setConfigError(copy.configError); return; }
    setGenerating(true); setConfigError("");
    try {
      const response = await fetch("/api/qa-leads/queries", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ icpPrompt: config.icpPrompt }) });
      if (response.status === 401) { router.replace("/qa-leads/unlock"); return; }
      if (!response.ok) throw new Error(copy.generateError);
      const payload = await response.json() as { queries: string[] };
      changeConfig({ ...config, queries: payload.queries });
    } catch { setConfigError(copy.generateError); }
    finally { setGenerating(false); }
  }
  const [saving, setSaving] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [runMessage, setRunMessage] = useState("");
  const [statusError, setStatusError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  async function deleteLead(company: Lead) {
    if (!window.confirm(copy.deleteConfirm(company.name))) return;
    setDeleting(company.id);
    setStatusError("");
    try {
      const response = await fetch(`/api/qa-leads?id=${encodeURIComponent(company.id)}`, { method: "DELETE" });
      if (response.status === 401) { router.replace("/qa-leads/unlock"); return; }
      if (!response.ok) throw new Error(copy.deleteError);
      setCompanies((items) => items.filter((item) => item.id !== company.id));
    } catch { setStatusError(copy.deleteError); }
    finally { setDeleting(null); }
  }
  async function updateStatus(id: string, status: CompanyLeadStatus) {
    setSaving(id);
    setStatusError("");
    try {
      const response = await fetch("/api/qa-leads", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, status }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error);
      setCompanies((items) => items.map((item) => item.id === id ? { ...item, status: payload.company.status } : item));
    } catch { setStatusError(copy.statusError); }
    finally { setSaving(null); }
  }
  async function runParser() {
    if (searchPage >= totalBatches) { setRunMessage(copy.searchComplete); return; }
    const parsed = leadConfigSchema.safeParse({ ...config, queries: config.queries.map((query) => query.trim()) });
    if (!parsed.success) { setConfigError(copy.configError); return; }
    setRunning(true); setRunMessage("");
    try {
      const response = await fetch("/api/qa-leads/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...parsed.data, page: searchPage }) });
      if (response.status === 401) { router.replace("/qa-leads/unlock"); return; }
      const payload = await response.json();
      if (!response.ok) throw new Error(copy.runError);
      const reasons = Object.entries(payload.reasons ?? {}).map(([reason, count]) => `${reason}: ${count}`).join(", ") || "—";
      setRunMessage(`${copy.runResult(payload.found, payload.created ?? 0, payload.updated ?? 0, payload.failed)} ${copy.qualificationResult(payload.matched ?? 0, payload.review ?? 0)} ${copy.runDetails(payload.rejected ?? 0, payload.skipped ?? 0, payload.aiUnavailable ?? 0, reasons)}${payload.searchFailed ? ` ${copy.retrySearch}` : ""}`);
      const leadsResponse = await fetch("/api/qa-leads");
      const leads = await leadsResponse.json();
      if (leadsResponse.ok) setCompanies(leads.companies);
      if (!payload.searchFailed) {
        const nextPage = searchPage + 1;
        setSearchPage(nextPage);
        window.localStorage.setItem(PAGE_STORAGE_KEY, String(nextPage));
      }
    } catch { setRunMessage(copy.runError); }
    finally { setRunning(false); }
  }
  async function copyAndOpen(url: string) { await navigator.clipboard.writeText(copy.proposal); window.open(url, "_blank", "noopener,noreferrer"); }
  return <div className="space-y-6"><PageIntro title={copy.title} description={copy.description} /><QaLeadConfigEditor config={config} language={language} generating={generating} error={configError} onChange={changeConfig} onGenerate={generateQueries} onReset={resetConfig} /><div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3"><p className="text-sm text-muted-foreground">{copy.serverKeys} {copy.searchPage(searchPage + 1, totalBatches)}</p><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={running || searchPage === 0} onClick={() => { setSearchPage(0); window.localStorage.setItem(PAGE_STORAGE_KEY, "0"); }}>{copy.restartSearch}</Button><Button disabled={running || searchPage >= totalBatches} onClick={runParser}><PlayIcon />{running ? copy.running : copy.run}</Button></div></div>{runMessage ? <p className="rounded-lg bg-muted px-3 py-2 text-sm">{runMessage}</p> : null}{searchPage >= totalBatches ? <p className="text-sm text-muted-foreground">{copy.searchComplete}</p> : null}{statusError ? <p role="alert" className="text-sm text-destructive">{statusError}</p> : null}<div className="overflow-x-auto rounded-xl border bg-card"><table className="w-full min-w-[950px] text-sm"><thead className="border-b bg-muted/40 text-left text-muted-foreground"><tr><th className="p-3 font-medium">{copy.company}</th><th className="p-3 font-medium">{copy.contacts}</th><th className="p-3 font-medium">{copy.details}</th><th className="p-3 font-medium">{copy.qualification}</th><th className="p-3 font-medium">{copy.status}</th><th className="p-3 font-medium">{copy.actions}</th></tr></thead><tbody>{companies.map((company) => <tr key={company.id} className="border-b last:border-0 align-top"><td className="p-3"><a href={company.website} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">{company.name}</a><p className="mt-1 max-w-52 truncate text-xs text-muted-foreground">{company.website}</p></td><td className="p-3"><div className="flex gap-1">{company.email ? <Button size="icon-xs" variant="outline" render={<a href={`mailto:${company.email}?subject=${encodeURIComponent(copy.proposalSubject)}&body=${encodeURIComponent(copy.proposal)}`} aria-label={copy.email} />}><MailIcon /></Button> : null}{company.telegramUrl ? <Button size="icon-xs" variant="outline" render={<a href={`https://t.me/share/url?url=${encodeURIComponent(company.telegramUrl)}&text=${encodeURIComponent(copy.proposal)}`} target="_blank" rel="noreferrer" aria-label={copy.telegram} />}><MessageCircleIcon /></Button> : null}{company.linkedinUrl ? <Button size="icon-xs" variant="outline" onClick={() => copyAndOpen(company.linkedinUrl!)} aria-label={copy.linkedin}><CopyIcon /></Button> : null}</div></td><td className="max-w-xs p-3 text-xs leading-5 text-muted-foreground">{company.description ?? "—"}</td><td className="max-w-xs p-3 text-xs leading-5"><p className="font-medium">{company.qualification === "matched" ? copy.matched : copy.review}</p>{company.matchEvidence ? <p className="mt-1 text-muted-foreground">{copy.matchEvidence}: “{company.matchEvidence}”</p> : null}{company.regionEvidence ? <p className="mt-1 text-muted-foreground">{copy.regionEvidence}: “{company.regionEvidence}”</p> : null}</td><td className="p-3"><select aria-label={copy.status} disabled={saving === company.id} value={company.status} onChange={(event) => updateStatus(company.id, event.target.value as CompanyLeadStatus)} className="h-8 rounded-md border bg-background px-2 text-xs">{Object.entries(copy.statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></td><td className="p-3"><div className="flex items-center gap-1"><Button size="sm" variant="ghost" render={<a href={company.website} target="_blank" rel="noreferrer" />}><ExternalLinkIcon />{copy.site}</Button><Button size="sm" variant="destructive" disabled={deleting === company.id} onClick={() => deleteLead(company)} aria-label={`${copy.delete}: ${company.name}`}><Trash2Icon />{deleting === company.id ? copy.deleting : copy.delete}</Button></div></td></tr>)}{!companies.length ? <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">{copy.empty}</td></tr> : null}</tbody></table></div></div></div>;
}
