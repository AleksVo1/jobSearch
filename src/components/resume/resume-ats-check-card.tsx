"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileSearch2Icon,
  FileTextIcon,
  InfoIcon,
  LoaderCircleIcon,
  TriangleAlertIcon,
  UploadIcon,
  XIcon,
} from "lucide-react";

import type { AtsCheckResult } from "@/features/ats/types";
import type { ResumeMatchResult } from "@/features/ai/resume-match";
import type { ResumeFileType } from "@/features/resume/types";
import { hasOriginalAtsFeedback, localizeAtsFeedback } from "@/features/ats/localize-feedback";
import { atsNumber, atsPercent, atsUi, atsUiError, type AtsUiError, type AtsUiLocale } from "@/features/ats/ui-copy";
import { resumeMetadataSchema, validateResumeFile } from "@/features/resume/schemas";
import { useLanguage } from "@/components/providers/language-provider";
import { AtsAnalysisReport } from "@/components/resume/ats-analysis-report";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

interface ResumeSummary {
  id: string;
  fileName: string;
  fileType: ResumeFileType;
  fileSizeBytes: number;
  fileUrl: string;
}

interface VacancyOption {
  id: string;
  title: string;
  companyName: string;
}

const SCORE_LABEL = {
  excellent: "scoreExcellent",
  good: "scoreGood",
  medium: "scoreMedium",
  high_risk: "scoreHighRisk",
} as const;

const MATCH_RECOMMENDATION = {
  apply: "apply",
  maybe_apply: "maybeApply",
  not_relevant: "notRelevant",
} as const;

const APPLICATION_MATCH_TARGET = 88;

function MatchReadiness({ percentage, language }: { percentage: number; language: AtsUiLocale }) {
  const isReady = percentage >= APPLICATION_MATCH_TARGET;
  const t = atsUi(language);
  const target = atsPercent(language, APPLICATION_MATCH_TARGET);

  return (
    <div className={isReady ? "rounded-xl border border-border bg-success p-3 text-sm text-success-foreground" : "rounded-xl border border-border bg-warning p-3 text-sm text-warning-foreground"}>
      <p className="font-medium">
        {isReady ? t("matchTargetReached") : <>{t("target")}: {target} · −{atsNumber(language).format(APPLICATION_MATCH_TARGET - percentage)} {t("percentagePoints")}</>}
      </p>
      <p className="mt-1">{isReady ? t("targetCaveat") : t("gapAdvice")}</p>
    </div>
  );
}

export function ResumeAtsCheckCard({ initialResume, initialAtsCheck, vacancies }: { initialResume: ResumeSummary | null; initialAtsCheck: AtsCheckResult | null; vacancies: VacancyOption[]; }) {
  const router = useRouter();
  const { language } = useLanguage();
  const t = atsUi(language);
  const number = atsNumber(language);
  const [resume, setResume] = React.useState(initialResume);
  const [rawCheck, setAtsCheck] = React.useState(initialAtsCheck);
  const atsCheck = React.useMemo(() => rawCheck ? localizeAtsFeedback(rawCheck, language) : null, [rawCheck, language]);
  const hasOriginalFeedback = React.useMemo(() => rawCheck ? hasOriginalAtsFeedback(rawCheck) : false, [rawCheck]);
  const [matchResult, setMatchResult] = React.useState<ResumeMatchResult | null>(null);
  const [showExtractedText, setShowExtractedText] = React.useState(false);
  const [isUploadOpen, setIsUploadOpen] = React.useState(false);
  const [selectedVacancyId, setSelectedVacancyId] = React.useState("");
  const [selectedFileName, setSelectedFileName] = React.useState<string | null>(null);
  const [error, setError] = React.useState<AtsUiError | null>(null);
  const [isUploading, startUploadTransition] = React.useTransition();
  const [isChecking, startCheckTransition] = React.useTransition();
  const [isMatching, startMatchTransition] = React.useTransition();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleUpload = () => {
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError("fileRequired");
      return;
    }
    try {
      validateResumeFile(file);
    } catch (validationError) {
      setError(atsUiError(400, validationError instanceof Error ? validationError.message : null, "uploadFailed"));
      return;
    }
    if (!resumeMetadataSchema.shape.fileName.safeParse(file.name).success) {
      setError("fileNameInvalid");
      return;
    }

    startUploadTransition(async () => {
      setError(null);
      try {
        const formData = new FormData();
        formData.set("resume", file);
        const response = await fetch("/api/resume/upload", { method: "POST", body: formData });
        const payload = (await response.json().catch(() => null)) as { error?: string; resume?: ResumeSummary } | null;
        if (!response.ok || !payload?.resume) {
          setError(atsUiError(response.status, payload?.error, "uploadFailed"));
          return;
        }
        setResume(payload.resume);
        setSelectedFileName(null);
        setAtsCheck(null);
        setMatchResult(null);
        setIsUploadOpen(false);
        // The previous Workspace can still be in the client's Back/Forward cache.
        router.refresh();
      } catch {
        setError("uploadFailed");
      }
    });
  };

  const openUpload = () => {
    if (fileInputRef.current) fileInputRef.current.value = "";
    setSelectedFileName(null);
    setError(null);
    setIsUploadOpen(true);
  };

  const handleRunCheck = () => {
    if (!resume) {
      setError("uploadFirst");
      return;
    }
    startCheckTransition(async () => {
      setError(null);
      try {
        const response = await fetch(`/api/resume/${resume.id}/ats-check?force=1`, { method: "POST" });
        const payload = (await response.json().catch(() => null)) as { error?: string; atsCheck?: AtsCheckResult; checkedAt?: string } | null;
        if (!response.ok || !payload?.atsCheck) {
          setError(atsUiError(response.status, payload?.error, "checkFailed"));
          return;
        }
        setAtsCheck(payload.atsCheck);
        router.refresh();
      } catch {
        setError("checkFailed");
      }
    });
  };

  const handleMatch = () => {
    if (!resume) {
      setError("uploadFirst");
      return;
    }
    if (!selectedVacancyId) {
      setError("vacancyRequired");
      return;
    }
    startMatchTransition(async () => {
      setError(null);
      try {
        const response = await fetch(`/api/resume/${resume.id}/match-vacancy`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ vacancyId: selectedVacancyId }),
        });
        const payload = (await response.json().catch(() => null)) as { error?: string; result?: ResumeMatchResult } | null;
        if (!response.ok || !payload?.result) {
          setError(atsUiError(response.status, payload?.error, "matchFailed"));
          return;
        }
        setMatchResult(payload.result);
      } catch {
        setError("matchFailed");
      }
    });
  };

  const errorAlert = error && (
    <div id={isUploadOpen ? "resume-upload-error" : undefined} role="alert" className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-foreground">{t(error)}</div>
  );

  return (
    <div data-native-i18n className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-5 [overflow-wrap:anywhere]">
      <header className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{t("pageTitle")}</h1>
          {resume ? <div className="mt-2 flex min-w-0 items-center gap-2 text-sm text-muted-foreground"><FileTextIcon className="size-4 shrink-0" /><a href={resume.fileUrl} target="_blank" rel="noreferrer" className="min-w-0 max-w-[420px] flex-1 truncate font-medium text-primary hover:underline">{resume.fileName}</a><span className="shrink-0">· {new Intl.NumberFormat(language, { style: "unit", unit: "megabyte", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(resume.fileSizeBytes / 1024 / 1024)}</span></div> : <p className="mt-1 text-sm text-muted-foreground">{t("uploadFirst")}</p>}
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-2 lg:flex lg:shrink-0">
          {resume ? <Button variant="outline" onClick={openUpload} className="h-auto min-h-10 min-w-0 whitespace-normal px-2 text-center"><UploadIcon data-icon="inline-start" />{t("replaceResume")}</Button> : null}
          {resume ? <Button variant="outline" onClick={handleRunCheck} disabled={isChecking} className="h-auto min-h-10 min-w-0 whitespace-normal px-2 text-center">{isChecking ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <FileSearch2Icon data-icon="inline-start" />}{t(isChecking ? "checking" : atsCheck ? "checkAgain" : "checkResume")}</Button> : <Button onClick={openUpload} className="col-span-2 h-auto min-h-10 min-w-0 whitespace-normal px-2 text-center"><UploadIcon data-icon="inline-start" />{t("uploadResume")}</Button>}
          {atsCheck ? <Link href="/resume-builder" className={`${buttonVariants()} col-span-2 h-auto min-h-10 min-w-0 whitespace-normal px-2 text-center lg:col-span-1`}>{t("improveResume")} <span aria-hidden="true">→</span></Link> : null}
        </div>
      </header>

      <Sheet open={isUploadOpen} onOpenChange={(open) => { setIsUploadOpen(open); setError(null); }}>
        <SheetContent data-native-i18n side="bottom" showCloseButton={false} className="mx-auto max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl">
          <SheetClose aria-label={t("close")} render={<Button variant="ghost" className="absolute top-3 right-3" size="icon-sm" />}>
            <XIcon aria-hidden="true" />
          </SheetClose>
          <SheetHeader className="pr-14">
            <SheetTitle>{t(resume ? "replaceResume" : "uploadResume")}</SheetTitle>
            <SheetDescription>{t("uploadInstructions")}</SheetDescription>
          </SheetHeader>
          <div className="space-y-4 p-4">
            <label htmlFor="resume-upload-input" className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 text-sm hover:border-ring">
              <UploadIcon className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate">{selectedFileName ?? t("noFile")}</span>
              <span className="shrink-0 text-primary">{t("chooseFile")}</span>
            </label>
            <input id="resume-upload-input" ref={fileInputRef} type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" className="sr-only" aria-label={t("chooseFile")} aria-describedby={error ? "resume-upload-error" : undefined} onChange={(event) => {
              setSelectedFileName(event.target.files?.[0]?.name ?? null);
              setError(null);
            }} />
            {isUploadOpen ? errorAlert : null}
            <Button onClick={handleUpload} disabled={isUploading} className="h-11 w-full">
              {isUploading ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}
              {t(isUploading ? "uploading" : "confirmUpload")}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {isUploadOpen ? null : errorAlert}

      {atsCheck ? <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-5">
          <Card className="bg-card">
            <CardContent className="space-y-5 p-4 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-[164px_minmax(0,1fr)] sm:items-center">
                <div className="rounded-xl bg-background p-4 text-foreground"><div className="flex items-center gap-1.5 text-sm text-muted-foreground">{t("score")} <span tabIndex={0} aria-label={t("scoreHelp")} title={t("scoreHelp")} className="inline-flex cursor-help rounded-sm focus-visible:outline-2 focus-visible:outline-ring"><InfoIcon aria-hidden="true" className="size-4" /></span></div><p className="mt-2 text-4xl font-semibold">{atsCheck.score}<span className="text-xl text-muted-foreground"> / 100</span></p><Badge variant="secondary" className="mt-2">{t(SCORE_LABEL[atsCheck.status])}</Badge></div>
                <div className="min-w-0 space-y-3"><div><h2 className="text-lg font-semibold text-foreground">{t("summary")}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{atsCheck.summary}</p>{hasOriginalFeedback && <p className="mt-1 text-sm text-muted-foreground">{t("originalFeedback")}</p>}</div><div className="flex min-w-0 flex-wrap gap-1.5 [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal">{atsCheck.detectedSkills.slice(0, 6).map((skill) => <Badge key={skill} variant="secondary">{skill}</Badge>)}{atsCheck.detectedSkills.length > 6 ? <Badge variant="outline">+{atsCheck.detectedSkills.length - 6}</Badge> : null}</div></div>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-3 xl:grid-cols-5">
                {[[t("passed"), `${atsCheck.analysis.checks.filter((check) => check.status === "pass").length}/${atsCheck.analysis.checks.length}`], [t("issues"), number.format(atsCheck.issues.length)], [t("words"), number.format(atsCheck.analysis.metrics.wordCount)], [t("pages"), number.format(atsCheck.analysis.metrics.estimatedPages)], [t("quantified"), `${atsCheck.analysis.metrics.quantifiedBulletCount}/${atsCheck.analysis.metrics.bulletCount}`]].map(([label, value]) => <div key={label} className="rounded-lg bg-muted px-3 py-2"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{value}</p></div>)}
              </div>
            </CardContent>
          </Card>

          {atsCheck.issues.length ? <section className="rounded-xl border border-border bg-warning px-4 py-3"><h2 className="text-sm font-semibold text-warning-foreground">{t("needsAttention")}: {number.format(atsCheck.issues.length)}</h2><div className="mt-2 flex min-w-0 flex-wrap gap-2 [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal">{atsCheck.issues.slice(0, 4).map((issue) => <Badge key={issue.code} variant="outline" className="border-border bg-card text-warning-foreground">{issue.title}</Badge>)}</div></section> : null}
          <AtsAnalysisReport atsCheck={atsCheck} onShowExtractedText={() => setShowExtractedText((value) => !value)} showExtractedText={showExtractedText} />
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card className="bg-card"><CardHeader className="pb-3"><CardTitle className="text-base">{t("compareTitle")}</CardTitle><CardDescription>{t("compareIntro")}</CardDescription></CardHeader><CardContent className="space-y-3">
            <NativeSelect containerClassName="w-full" aria-label={t("chooseVacancy")} value={selectedVacancyId} onChange={(event) => setSelectedVacancyId(event.target.value)}><option value="">{t("chooseVacancy")}</option>{vacancies.map((vacancy) => <option key={vacancy.id} value={vacancy.id}>{vacancy.title} · {vacancy.companyName}</option>)}</NativeSelect>
            <Button variant="outline" onClick={handleMatch} disabled={!resume || isMatching} className="h-auto min-h-10 w-full min-w-0 whitespace-normal px-2 py-1.5 text-center">{isMatching ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <FileSearch2Icon data-icon="inline-start" />}{t(isMatching ? "comparing" : "compare")}</Button>
            {matchResult ? <div className="space-y-3 border-t border-border pt-3"><div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">{t("fit")}</span><span className="text-2xl font-semibold">{atsPercent(language, matchResult.matchPercentage)}</span></div><Badge>{t(MATCH_RECOMMENDATION[matchResult.recommendation])}</Badge><MatchReadiness percentage={matchResult.matchPercentage} language={language} /><details className="rounded-lg border border-border p-3"><summary className="cursor-pointer text-sm font-medium">{t(language === "en" ? "compareDetailsOriginal" : "compareDetails")}</summary><div className="mt-3 space-y-3 text-sm"><div><p className="font-medium">{t("strongMatches")}</p>{matchResult.strongMatches.map((item) => <p key={item} lang="uk" className="text-muted-foreground">· {item}</p>)}</div><div><p className="font-medium">{t("possibleGaps")}</p>{matchResult.possibleGaps.map((item) => <p key={item} lang="uk" className="text-muted-foreground">· {item}</p>)}</div><div><p className="font-medium">{t("matchKeywords")}</p><div className="mt-1 flex min-w-0 flex-wrap gap-1 [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal">{matchResult.tailoredResume.keywordsToAddIfTrue.map((item) => <Badge key={item} variant="outline">{item}</Badge>)}</div></div></div></details></div> : null}
          </CardContent></Card>

          <Card className="bg-card"><CardHeader className="pb-2"><CardTitle className="text-base">{t("improvements")}</CardTitle></CardHeader><CardContent className="space-y-3">{atsCheck.improvements.length ? <ol className="space-y-2 text-sm text-foreground">{atsCheck.improvements.slice(0, 3).map((item, index) => <li key={`${item.title}-${index}`} className="flex gap-2"><TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-warning-foreground" /><span>{item.title}</span></li>)}</ol> : <p className="text-sm text-muted-foreground">{t("noImprovements")}</p>}<Link href="/resume-builder" className={`${buttonVariants()} h-auto min-h-10 w-full min-w-0 whitespace-normal px-2 py-1.5 text-center`}>{t("improveResume")} <span aria-hidden="true">→</span></Link></CardContent></Card>
        </aside>
      </div> : <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-6 text-sm text-muted-foreground">{t(resume ? "emptyScore" : "empty")}</div>}
    </div>
  );
}
