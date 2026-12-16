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
} from "lucide-react";

import type { AtsCheckResult } from "@/features/ats/types";
import type { ResumeMatchResult } from "@/features/ai/resume-match";
import type { ResumeFileType } from "@/features/resume/types";
import { JobText } from "@/components/common/job-text";
import { AtsAnalysisReport } from "@/components/resume/ats-analysis-report";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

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

function formatBytes(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function statusLabel(status: AtsCheckResult["status"]) {
  switch (status) {
    case "excellent":
      return "Excellent";
    case "good":
      return "Good";
    case "medium":
      return "Medium";
    case "high_risk":
      return "High Risk";
  }
}

function recommendationLabel(value: ResumeMatchResult["recommendation"]) {
  switch (value) {
    case "apply":
      return "Apply";
    case "maybe_apply":
      return "Maybe apply";
    case "not_relevant":
      return "Not relevant";
  }
}

const APPLICATION_MATCH_TARGET = 88;

function MatchReadiness({ percentage }: { percentage: number }) {
  const isReady = percentage >= APPLICATION_MATCH_TARGET;
  const missingPoints = APPLICATION_MATCH_TARGET - percentage;

  return (
    <div className={isReady ? "rounded-xl border border-border bg-success p-3 text-sm text-success-foreground" : "rounded-xl border border-border bg-warning p-3 text-sm text-warning-foreground"}>
      <p className="font-medium">{isReady ? "Готово до відгуку" : `До цілі ${missingPoints} в.п.`}</p>
      <p className="mt-1">
        {isReady
          ? `Сумісність ${percentage}% відповідає орієнтиру ${APPLICATION_MATCH_TARGET}% перед подачею.`
          : `Орієнтир перед подачею: ${APPLICATION_MATCH_TARGET}%. Перевірте «Missing Or Not Found» і додавайте лише навички, які маєте в реальному досвіді.`}
      </p>
    </div>
  );
}

export function ResumeAtsCheckCard({ initialResume, initialAtsCheck, vacancies }: { initialResume: ResumeSummary | null; initialAtsCheck: AtsCheckResult | null; vacancies: VacancyOption[]; }) {
  const router = useRouter();
  const [resume, setResume] = React.useState(initialResume);
  const [atsCheck, setAtsCheck] = React.useState(initialAtsCheck);
  const [matchResult, setMatchResult] = React.useState<ResumeMatchResult | null>(null);
  const [showExtractedText, setShowExtractedText] = React.useState(false);
  const [isUploadOpen, setIsUploadOpen] = React.useState(false);
  const [selectedVacancyId, setSelectedVacancyId] = React.useState("");
  const [selectedFileName, setSelectedFileName] = React.useState(initialResume?.fileName ?? "No file selected");
  const [error, setError] = React.useState<string | null>(null);
  const [isUploading, startUploadTransition] = React.useTransition();
  const [isChecking, startCheckTransition] = React.useTransition();
  const [isMatching, startMatchTransition] = React.useTransition();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleUpload = () => {
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError("Choose a resume file before uploading.");
      return;
    }

    startUploadTransition(async () => {
      setError(null);
      try {
        const formData = new FormData();
        formData.set("resume", file);
        const response = await fetch("/api/resume/upload", { method: "POST", body: formData });
        const payload = (await response.json().catch(() => null)) as { error?: string; resume?: ResumeSummary } | null;
        if (!response.ok || !payload?.resume) throw new Error(payload?.error ?? "Resume upload failed.");
        setResume(payload.resume);
        setSelectedFileName(payload.resume.fileName);
        setAtsCheck(null);
        setMatchResult(null);
        setIsUploadOpen(false);
        // The previous Workspace can still be in the client's Back/Forward cache.
        router.refresh();
      } catch (uploadError) {
        setError(uploadError instanceof Error ? uploadError.message : "Resume upload failed.");
      }
    });
  };

  const openUpload = () => {
    if (fileInputRef.current) fileInputRef.current.value = "";
    setSelectedFileName(resume?.fileName ?? "Файл не вибрано");
    setIsUploadOpen(true);
  };

  const handleRunCheck = () => {
    if (!resume) {
      setError("Upload a resume first.");
      return;
    }
    startCheckTransition(async () => {
      setError(null);
      try {
        const response = await fetch(`/api/resume/${resume.id}/ats-check?force=1`, { method: "POST" });
        const payload = (await response.json().catch(() => null)) as { error?: string; atsCheck?: AtsCheckResult; checkedAt?: string } | null;
        if (!response.ok || !payload?.atsCheck) throw new Error(payload?.error ?? "ATS check failed.");
        setAtsCheck(payload.atsCheck);
        router.refresh();
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "ATS check failed.");
      }
    });
  };

  const handleMatch = () => {
    if (!resume) {
      setError("Upload a resume first.");
      return;
    }
    if (!selectedVacancyId) {
      setError("Select a vacancy for match analysis.");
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
        if (!response.ok || !payload?.result) throw new Error(payload?.error ?? "Vacancy match request failed.");
        setMatchResult(payload.result);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Vacancy match request failed.");
      }
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-5 [overflow-wrap:anywhere]">
      <header className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">ATS-перевірка резюме</h1>
          {resume ? <div className="mt-2 flex min-w-0 items-center gap-2 text-sm text-muted-foreground"><FileTextIcon className="size-4 shrink-0" /><a href={resume.fileUrl} target="_blank" rel="noreferrer" className="min-w-0 max-w-[420px] flex-1 truncate font-medium text-primary hover:underline">{resume.fileName}</a><span className="shrink-0">· {formatBytes(resume.fileSizeBytes)}</span></div> : <p className="mt-1 text-sm text-muted-foreground">Завантажте резюме для ATS-аналізу.</p>}
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-2 lg:flex lg:shrink-0">
          {resume ? <Button variant="outline" onClick={openUpload} className="h-auto min-h-10 min-w-0 whitespace-normal px-2 text-center"><UploadIcon data-icon="inline-start" /><JobText uk="Замінити резюме" en="Replace resume" /></Button> : null}
          {resume ? <Button variant="outline" onClick={handleRunCheck} disabled={isChecking} className="h-auto min-h-10 min-w-0 whitespace-normal px-2 text-center">{isChecking ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <FileSearch2Icon data-icon="inline-start" />}<JobText uk={atsCheck ? "Перевірити ще раз" : "Перевірити резюме"} en={atsCheck ? "Check again" : "Check resume"} /></Button> : <Button onClick={openUpload} className="col-span-2 h-auto min-h-10 min-w-0 whitespace-normal px-2 text-center"><UploadIcon data-icon="inline-start" /><JobText uk="Завантажити резюме" en="Upload resume" /></Button>}
          {atsCheck ? <Link href="/resume-builder" className={`${buttonVariants()} col-span-2 h-auto min-h-10 min-w-0 whitespace-normal px-2 text-center lg:col-span-1`}>Покращити в Resume Builder <span aria-hidden="true">→</span></Link> : null}
        </div>
      </header>

      <Sheet open={isUploadOpen} onOpenChange={setIsUploadOpen}>
        <SheetContent side="bottom" className="mx-auto max-h-[85dvh] w-full max-w-xl rounded-t-2xl">
          <SheetHeader><SheetTitle><JobText uk={resume ? "Замінити резюме" : "Завантажити резюме"} en={resume ? "Replace resume" : "Upload resume"} /></SheetTitle><SheetDescription><JobText uk="Оберіть PDF, DOCX або TXT. Після завантаження запустіть перевірку резюме." en="Choose PDF, DOCX, or TXT. After uploading, run the resume check." /></SheetDescription></SheetHeader>
          <div className="space-y-4 p-4">
            <label htmlFor="resume-upload-input" className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 text-sm hover:border-ring"><UploadIcon className="size-4 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate">{selectedFileName}</span><span className="shrink-0 text-primary">Обрати файл</span></label>
            <input id="resume-upload-input" ref={fileInputRef} type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" className="sr-only" onChange={(event) => setSelectedFileName(event.target.files?.[0]?.name ?? "Файл не вибрано")} />
            <Button onClick={handleUpload} disabled={isUploading} className="h-11 w-full">{isUploading ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}<JobText uk="Підтвердити завантаження" en="Confirm upload" /></Button>
          </div>
        </SheetContent>
      </Sheet>

      {error ? <div role="alert" className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-foreground">{error}</div> : null}

      {atsCheck ? <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-5">
          <Card className="bg-card">
            <CardContent className="space-y-5 p-4 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-[164px_minmax(0,1fr)] sm:items-center">
                <div className="rounded-xl bg-background p-4 text-foreground"><div className="flex items-center gap-1.5 text-sm text-muted-foreground">ATS-оцінка <span title="Орієнтовна перевірка за правилами сервісу; результати конкретних ATS можуть відрізнятися." className="inline-flex cursor-help"><InfoIcon className="size-4" /></span></div><p className="mt-2 text-4xl font-semibold">{atsCheck.score}<span className="text-xl text-muted-foreground"> / 100</span></p><Badge variant="secondary" className="mt-2">{statusLabel(atsCheck.status)}</Badge></div>
                <div className="min-w-0 space-y-3"><div><h2 className="text-lg font-semibold text-foreground">Підсумок перевірки</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{atsCheck.summary}</p></div><div className="flex min-w-0 flex-wrap gap-1.5 [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal">{atsCheck.detectedSkills.slice(0, 6).map((skill) => <Badge key={skill} variant="secondary">{skill}</Badge>)}{atsCheck.detectedSkills.length > 6 ? <Badge variant="outline">+{atsCheck.detectedSkills.length - 6}</Badge> : null}</div></div>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-3 xl:grid-cols-5">
                {[["Пройдено", `${atsCheck.analysis.checks.filter((check) => check.status === "pass").length}/${atsCheck.analysis.checks.length}`], ["Увага", String(atsCheck.issues.length)], ["Слів", String(atsCheck.analysis.metrics.wordCount)], ["Сторінок", String(atsCheck.analysis.metrics.estimatedPages)], ["З метриками", `${atsCheck.analysis.metrics.quantifiedBulletCount}/${atsCheck.analysis.metrics.bulletCount}`]].map(([label, value]) => <div key={label} className="rounded-lg bg-muted px-3 py-2"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{value}</p></div>)}
              </div>
            </CardContent>
          </Card>

          {atsCheck.issues.length ? <section className="rounded-xl border border-border bg-warning px-4 py-3"><h2 className="text-sm font-semibold text-warning-foreground">Потребують уваги: {atsCheck.issues.length}</h2><div className="mt-2 flex min-w-0 flex-wrap gap-2 [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal">{atsCheck.issues.slice(0, 4).map((issue) => <Badge key={issue.code} variant="outline" className="border-border bg-card text-warning-foreground">{issue.title}</Badge>)}</div></section> : null}
          <AtsAnalysisReport atsCheck={atsCheck} onShowExtractedText={() => setShowExtractedText((value) => !value)} showExtractedText={showExtractedText} />
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card className="bg-card"><CardHeader className="pb-3"><CardTitle className="text-base">Порівняти з вакансією</CardTitle><CardDescription>Перевірте відповідність резюме конкретним вимогам.</CardDescription></CardHeader><CardContent className="space-y-3">
            <NativeSelect containerClassName="w-full" aria-label="Виберіть вакансію" value={selectedVacancyId} onChange={(event) => setSelectedVacancyId(event.target.value)}><option value="">Виберіть вакансію</option>{vacancies.map((vacancy) => <option key={vacancy.id} value={vacancy.id}>{vacancy.title} · {vacancy.companyName}</option>)}</NativeSelect>
            <Button variant="outline" onClick={handleMatch} disabled={!resume || isMatching} className="h-auto min-h-10 w-full min-w-0 whitespace-normal px-2 py-1.5 text-center">{isMatching ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <FileSearch2Icon data-icon="inline-start" />}Проаналізувати відповідність</Button>
            {matchResult ? <div className="space-y-3 border-t border-border pt-3"><div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Збіг</span><span className="text-2xl font-semibold">{matchResult.matchPercentage}%</span></div><Badge>{recommendationLabel(matchResult.recommendation)}</Badge><MatchReadiness percentage={matchResult.matchPercentage} /><details className="rounded-lg border border-border p-3"><summary className="cursor-pointer text-sm font-medium">Деталі порівняння</summary><div className="mt-3 space-y-3 text-sm"><div><p className="font-medium">Сильні збіги</p>{matchResult.strongMatches.map((item) => <p key={item} className="text-muted-foreground">· {item}</p>)}</div><div><p className="font-medium">Можливі прогалини</p>{matchResult.possibleGaps.map((item) => <p key={item} className="text-muted-foreground">· {item}</p>)}</div><div><p className="font-medium">Ключові слова, якщо це відповідає досвіду</p><div className="mt-1 flex min-w-0 flex-wrap gap-1 [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal">{matchResult.tailoredResume.keywordsToAddIfTrue.map((item) => <Badge key={item} variant="outline">{item}</Badge>)}</div></div></div></details></div> : null}
          </CardContent></Card>

          <Card className="bg-card"><CardHeader className="pb-2"><CardTitle className="text-base">Як покращити результат</CardTitle></CardHeader><CardContent className="space-y-3">{atsCheck.improvements.length ? <ol className="space-y-2 text-sm text-foreground">{atsCheck.improvements.slice(0, 3).map((item, index) => <li key={`${item.title}-${index}`} className="flex gap-2"><TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-warning-foreground" /><span>{item.title}</span></li>)}</ol> : <p className="text-sm text-muted-foreground">Критичних покращень не знайдено.</p>}<Link href="/resume-builder" className={`${buttonVariants()} h-auto min-h-10 w-full min-w-0 whitespace-normal px-2 py-1.5 text-center`}>Виправити в конструкторі <span aria-hidden="true">→</span></Link></CardContent></Card>
        </aside>
      </div> : <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-6 text-sm text-muted-foreground"><JobText uk={resume ? "Запустіть перевірку, щоб побачити ATS-оцінку й рекомендації." : "Завантажте резюме, щоб перевірити його сумісність з ATS."} en={resume ? "Run a check to see the ATS score and recommendations." : "Upload a resume to check its ATS compatibility."} /></div>}
    </div>
  );
}
