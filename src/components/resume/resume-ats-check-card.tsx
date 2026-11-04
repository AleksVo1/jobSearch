"use client";

import * as React from "react";
import {
  BrainCircuitIcon,
  CheckCircle2Icon,
  FileSearch2Icon,
  LoaderCircleIcon,
  SparklesIcon,
  TriangleAlertIcon,
  UploadIcon,
} from "lucide-react";

import type { AtsAiImprovementResult, AtsCheckResult } from "@/features/ats/types";
import type { ResumeMatchResult } from "@/features/ai/resume-match";
import type { ResumeFileType } from "@/features/resume/types";
import { AtsAnalysisReport } from "@/components/resume/ats-analysis-report";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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
    <div className={isReady ? "rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" : "rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"}>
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
  const [resume, setResume] = React.useState(initialResume);
  const [atsCheck, setAtsCheck] = React.useState(initialAtsCheck);
  const [aiImprovements, setAiImprovements] = React.useState<AtsAiImprovementResult | null>(null);
  const [matchResult, setMatchResult] = React.useState<ResumeMatchResult | null>(null);
  const [showExtractedText, setShowExtractedText] = React.useState(false);
  const [selectedVacancyId, setSelectedVacancyId] = React.useState("");
  const [selectedFileName, setSelectedFileName] = React.useState(initialResume?.fileName ?? "No file selected");
  const [error, setError] = React.useState<string | null>(null);
  const [isUploading, startUploadTransition] = React.useTransition();
  const [isChecking, startCheckTransition] = React.useTransition();
  const [isGeneratingAi, startAiTransition] = React.useTransition();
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
        setAiImprovements(null);
        setMatchResult(null);
      } catch (uploadError) {
        setError(uploadError instanceof Error ? uploadError.message : "Resume upload failed.");
      }
    });
  };

  const handleRunCheck = () => {
    if (!resume) {
      setError("Upload a resume first.");
      return;
    }
    startCheckTransition(async () => {
      setError(null);
      try {
        const response = await fetch(`/api/resume/${resume.id}/ats-check`, { method: "POST" });
        const payload = (await response.json().catch(() => null)) as { error?: string; atsCheck?: AtsCheckResult } | null;
        if (!response.ok || !payload?.atsCheck) throw new Error(payload?.error ?? "ATS check failed.");
        setAtsCheck(payload.atsCheck);
        setAiImprovements(null);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "ATS check failed.");
      }
    });
  };

  const handleGenerateAi = () => {
    if (!resume) {
      setError("Upload a resume first.");
      return;
    }
    startAiTransition(async () => {
      setError(null);
      try {
        const response = await fetch(`/api/resume/${resume.id}/ai-improvements`, { method: "POST" });
        const payload = (await response.json().catch(() => null)) as { error?: string; improvements?: AtsAiImprovementResult } | null;
        if (!response.ok || !payload?.improvements) throw new Error(payload?.error ?? "AI improvements request failed.");
        setAiImprovements(payload.improvements);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "AI improvements request failed.");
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
    <Card className="min-w-0 border-none bg-[linear-gradient(160deg,#f8fafc_0%,#eefbf6_32%,#e0f2fe_100%)] ring-1 ring-sky-200/80">
      <CardHeader className="gap-3 px-5 py-5">
        <div className="space-y-2">
          <CardTitle className="text-2xl">ATS Resume Check</CardTitle>
          <CardDescription className="max-w-3xl text-sm leading-6 text-slate-600">
            Upload your resume to check ATS readability, identify weak sections, and get improvement suggestions based only on your real experience.
          </CardDescription>
        </div>

        <div className="grid w-full gap-3 rounded-2xl border border-white/70 bg-white/75 p-3 shadow-sm md:grid-cols-[minmax(0,1fr)_180px] md:items-center">
          <label htmlFor="resume-upload-input" className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-sky-300 bg-white px-3 py-2 transition hover:border-sky-500">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
              <UploadIcon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-slate-900">{selectedFileName}</span>
              <span className="block text-xs text-slate-500">PDF, DOCX, or TXT · choose a new file to replace it</span>
            </span>
            <input
              id="resume-upload-input"
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              className="hidden"
              onChange={(event) => setSelectedFileName(event.target.files?.[0]?.name ?? "No file selected")}
            />
          </label>

          <Button onClick={handleUpload} disabled={isUploading} className="h-10 w-full">
            {isUploading ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}
            Upload Resume
          </Button>
        </div>

        {resume ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-sm text-slate-700">
            <a href={resume.fileUrl} target="_blank" rel="noreferrer" className="font-medium text-sky-700 underline-offset-4 hover:underline">File: {resume.fileName}</a>
            <Badge variant="outline">{resume.fileType.toUpperCase()}</Badge>
            <Badge variant="outline">{formatBytes(resume.fileSizeBytes)}</Badge>
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="grid gap-4 px-5 pb-5">
        {error ? <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        <div className="flex flex-wrap gap-3">
          <Button onClick={handleRunCheck} disabled={!resume || isChecking}>
            {isChecking ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <FileSearch2Icon data-icon="inline-start" />}
            {atsCheck ? "Run Check Again" : "Run ATS Check"}
          </Button>
          {atsCheck ? (
            <Button variant="outline" onClick={handleGenerateAi} disabled={!resume || isGeneratingAi}>
              {isGeneratingAi ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <SparklesIcon data-icon="inline-start" />}
              Generate Improvements
            </Button>
          ) : null}
        </div>

        {atsCheck ? (
          <>
            <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
              <Card size="sm" className="bg-slate-950 text-white ring-0">
                <CardHeader><CardTitle>ATS Score</CardTitle></CardHeader>
                <CardContent className="space-y-2"><div className="text-4xl font-semibold">{atsCheck.score} / 100</div><Badge variant="secondary">{statusLabel(atsCheck.status)}</Badge></CardContent>
              </Card>

              <Card size="sm" className="bg-white/85 ring-slate-200">
                <CardHeader><CardTitle>Check Summary</CardTitle></CardHeader>
                <CardContent className="space-y-3 text-sm text-slate-700"><p>{atsCheck.summary}</p><div className="flex flex-wrap gap-2">{atsCheck.detectedSkills.slice(0, 16).map((skill) => <Badge key={skill} variant="outline">{skill}</Badge>)}</div></CardContent>
              </Card>
            </div>

            <AtsAnalysisReport analysis={atsCheck.analysis} />

            <details className="group rounded-2xl border border-slate-200 bg-white/85">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-medium text-slate-900">
                Попередній перегляд розпарсеного профілю
                <span className="text-xs font-normal text-slate-500">Як ATS бачить контакти та хронологію</span>
              </summary>
              <div className="grid gap-4 border-t border-slate-200 p-5 text-sm text-slate-700 lg:grid-cols-2">
                <div className="grid gap-2">
                  {[
                    ["Ім'я", atsCheck.parsedDataPreview.profile?.name],
                    ["Email", atsCheck.parsedDataPreview.profile?.email],
                    ["Телефон", atsCheck.parsedDataPreview.profile?.phone],
                    ["Локація", atsCheck.parsedDataPreview.profile?.location],
                  ].map(([label, value]) => <p key={label as string} className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"><span>{label}</span><span className={value ? "text-right font-medium text-slate-900" : "text-right text-rose-700"}>{value || "Не розпізнано"}</span></p>)}
                  <p className="rounded-lg bg-slate-50 px-3 py-2">Посилання: {atsCheck.parsedDataPreview.profile?.links.length ? atsCheck.parsedDataPreview.profile.links.join(", ") : "Не розпізнано"}</p>
                </div>
                <div className="space-y-2">
                  <p className="font-medium text-slate-900">Хронологія досвіду</p>
                  {atsCheck.parsedDataPreview.profile?.timeline.length ? atsCheck.parsedDataPreview.profile.timeline.map((item, index) => <div key={`${item.period}-${index}`} className="rounded-lg border border-slate-200 px-3 py-2"><p className="font-medium text-slate-900">{item.title || "Посаду не розпізнано"}</p><p>{item.company || "Компанію не розпізнано"} · {item.period}</p><p className="text-slate-500">Розпізнано пунктів: {item.bulletCount}</p></div>) : <p className="text-slate-500">Періоди досвіду не розпізнано.</p>}
                </div>
              </div>
              {atsCheck.extractedTextPreview ? <div className="border-t border-slate-200 px-5 py-4"><Button type="button" size="sm" variant="outline" onClick={() => setShowExtractedText((current) => !current)}>{showExtractedText ? "Сховати Plain-Text тест" : "Показати Plain-Text тест"}</Button>{showExtractedText ? <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-4 text-xs text-slate-100">{atsCheck.extractedTextPreview}</pre> : null}</div> : null}
            </details>

            <details className="group rounded-2xl border border-slate-200 bg-white/85">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-medium text-slate-900">
                Построковий аналіз пунктів досвіду
                <span className="text-xs font-normal text-slate-500">Дієслово, метрика, контекст і слабкі фрази</span>
              </summary>
              <div className="space-y-2 border-t border-slate-200 p-5">
                {atsCheck.parsedDataPreview.bulletInspection?.length ? atsCheck.parsedDataPreview.bulletInspection.map((bullet) => {
                  const isStrong = bullet.hasActionVerb && bullet.hasMetric && bullet.contextKeywords.length > 0 && bullet.weakPhrases.length === 0 && !bullet.isDuplicate;
                  const lengthLabel = bullet.wordCount < 12 ? "Закороткий пункт" : bullet.wordCount > 28 ? "Задовгий пункт" : "Оптимальна довжина";
                  return <div key={bullet.index} className={isStrong ? "rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-sm" : "rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-sm"}>
                    <p className="font-medium text-slate-900">{bullet.index}. {bullet.text}</p>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs"><Badge variant="outline" className={bullet.hasActionVerb ? "border-emerald-200 text-emerald-800" : "border-rose-200 text-rose-800"}>{bullet.hasActionVerb ? "Дієслово дії" : "Немає дієслова"}</Badge><Badge variant="outline" className={bullet.hasMetric ? "border-emerald-200 text-emerald-800" : "border-amber-200 text-amber-800"}>{bullet.hasMetric ? "Є метрика" : "Немає метрики"}</Badge><Badge variant="outline" className={lengthLabel === "Оптимальна довжина" ? "border-emerald-200 text-emerald-800" : "border-amber-200 text-amber-800"}>{lengthLabel}: {bullet.wordCount} слів</Badge>{bullet.contextKeywords.map((keyword) => <Badge key={keyword} variant="outline">{keyword}</Badge>)}{bullet.weakPhrases.map((phrase) => <Badge key={phrase} variant="outline" className="border-rose-200 text-rose-800">Слабка фраза: {phrase}</Badge>)}{bullet.isDuplicate ? <Badge variant="outline" className="border-rose-200 text-rose-800">Дублікат</Badge> : null}</div>
                  </div>;
                }) : <p className="text-sm text-slate-500">Пункти досвіду не розпізнано.</p>}
              </div>
            </details>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card size="sm" className="bg-white/85 ring-slate-200">
                <CardHeader><CardTitle className="flex items-center gap-2"><CheckCircle2Icon className="size-4 text-emerald-600" />What Works Well</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm text-slate-700">{atsCheck.goodPoints.length > 0 ? atsCheck.goodPoints.map((item) => <p key={item}>• {item}</p>) : <p className="text-slate-500">No strong points identified yet.</p>}</CardContent>
              </Card>

              <Card size="sm" className="bg-white/85 ring-slate-200">
                <CardHeader><CardTitle className="flex items-center gap-2"><TriangleAlertIcon className="size-4 text-amber-600" />What Needs Improvement</CardTitle></CardHeader>
                <CardContent className="space-y-4">{atsCheck.issues.length > 0 ? atsCheck.issues.map((issue) => {
                  const improvement = atsCheck.improvements.find((item) => item.issueCode === issue.code);
                  return (
                    <div key={issue.code} className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-sm text-slate-700">
                      <div className="mb-2 flex flex-wrap items-center gap-2"><p className="font-medium text-slate-900">{issue.title}</p><Badge variant="outline">{issue.severity}</Badge></div>
                      <p className="mb-2">{issue.description}</p>
                      <p className="mb-3 text-slate-600"><span className="font-medium text-slate-900">Why this hurts ATS:</span> {issue.impact}</p>
                      {improvement ? <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3"><p className="font-medium text-emerald-900">{improvement.title}</p><p>{improvement.howToFix}</p>{improvement.example ? <pre className="overflow-x-auto whitespace-pre-wrap rounded-md bg-white px-3 py-2 text-xs text-slate-700">{improvement.example}</pre> : null}</div> : null}
                    </div>
                  );
                }) : <p className="text-sm text-slate-500">No critical issues found.</p>}</CardContent>
              </Card>
            </div>

            {aiImprovements ? (
              <Card size="sm" className="bg-white/90 ring-slate-200">
                <CardHeader><CardTitle className="flex items-center gap-2"><BrainCircuitIcon className="size-4 text-sky-700" />AI-generated improvements</CardTitle></CardHeader>
                <CardContent className="grid gap-4 text-sm text-slate-700 lg:grid-cols-2">
                  <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-3 text-sm text-sky-900 lg:col-span-2">AI suggestions are based only on the information already present in your resume. Review every change before using it.</div>
                  <div className="space-y-3"><div><p className="mb-1 font-medium text-slate-900">Improved Summary</p><p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">{aiImprovements.improvedSummary}</p></div><div><p className="mb-1 font-medium text-slate-900">Improved Skills Block</p><pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">{aiImprovements.improvedSkillsBlock}</pre></div><div><p className="mb-1 font-medium text-slate-900">Improved Experience</p>{aiImprovements.improvedExperienceBullets.map((item) => <p key={item}>• {item}</p>)}</div></div>
                  <div className="space-y-3"><div><p className="mb-1 font-medium text-slate-900">Keywords You Can Add If True</p>{aiImprovements.keywordsToAddIfTrue.length > 0 ? aiImprovements.keywordsToAddIfTrue.map((item) => <p key={item}>• {item}</p>) : <p className="text-slate-500">No new keywords suggested.</p>}</div><div><p className="mb-1 font-medium text-slate-900">What Should Not Be Added</p>{aiImprovements.shouldNotAdd.length > 0 ? aiImprovements.shouldNotAdd.map((item) => <p key={item}>• {item}</p>) : <p className="text-slate-500">No blocked additions detected.</p>}</div><div><p className="mb-1 font-medium text-slate-900">Short Action Plan</p>{aiImprovements.finalActionPlan.map((item) => <p key={item}>• {item}</p>)}</div></div>
                </CardContent>
              </Card>
            ) : null}

            <Card size="sm" className="bg-white/90 ring-slate-200">
              <CardHeader><CardTitle>Compare with a Vacancy</CardTitle><CardDescription>Compare your active resume against a specific vacancy without leaving this page.</CardDescription></CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px] md:items-end">
                  <label className="block"><span className="mb-2 block text-xs font-medium uppercase tracking-[0.18em] text-slate-500">Select vacancy</span><select value={selectedVacancyId} onChange={(event) => setSelectedVacancyId(event.target.value)} className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Select vacancy</option>{vacancies.map((vacancy) => <option key={vacancy.id} value={vacancy.id}>{vacancy.title} - {vacancy.companyName}</option>)}</select></label>
                  <Button variant="outline" onClick={handleMatch} disabled={!resume || isMatching} className="h-10 w-full">{isMatching ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <FileSearch2Icon data-icon="inline-start" />}Analyze Match</Button>
                </div>

                {matchResult ? (
                  <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 lg:grid-cols-[180px_minmax(0,1fr)]">
                    <div className="space-y-2"><p className="text-sm font-medium text-slate-900">Match</p><p className="text-4xl font-semibold text-slate-950">{matchResult.matchPercentage}%</p><Badge>{recommendationLabel(matchResult.recommendation)}</Badge><MatchReadiness percentage={matchResult.matchPercentage} /></div>
                    <div className="grid gap-4 md:grid-cols-2"><div className="text-sm text-slate-700"><p className="mb-2 font-medium text-slate-900">Strong Matches</p>{matchResult.strongMatches.length > 0 ? matchResult.strongMatches.map((item) => <p key={item}>• {item}</p>) : <p className="text-slate-500">No strong matches identified yet.</p>}</div><div className="text-sm text-slate-700"><p className="mb-2 font-medium text-slate-900">Missing Or Not Found</p>{matchResult.possibleGaps.length > 0 ? matchResult.possibleGaps.map((item) => <p key={item}>• {item}</p>) : <p className="text-slate-500">No major gaps identified.</p>}</div></div>
                    <div className="grid gap-4 md:grid-cols-2"><div className="text-sm text-slate-700"><p className="mb-2 font-medium text-slate-900">Tailored Summary</p><p>{matchResult.tailoredResume.summary}</p></div><div className="text-sm text-slate-700"><p className="mb-2 font-medium text-slate-900">Keywords To Add If True</p>{matchResult.tailoredResume.keywordsToAddIfTrue.length > 0 ? matchResult.tailoredResume.keywordsToAddIfTrue.map((item) => <p key={item}>• {item}</p>) : <p className="text-slate-500">No extra keywords to verify.</p>}</div></div>
                    <div className="grid gap-4 md:grid-cols-2"><div className="text-sm text-slate-700"><p className="mb-2 font-medium text-slate-900">Skills To Highlight</p><div className="flex flex-wrap gap-2">{matchResult.tailoredResume.skillsToHighlight.length > 0 ? matchResult.tailoredResume.skillsToHighlight.map((item) => <Badge key={item} variant="outline">{item}</Badge>) : <p className="text-slate-500">No priority skills selected.</p>}</div></div><div className="text-sm text-slate-700"><p className="mb-2 font-medium text-slate-900">Experience To Highlight</p>{matchResult.tailoredResume.experiencePointsToHighlight.length > 0 ? matchResult.tailoredResume.experiencePointsToHighlight.map((item) => <p key={item}>• {item}</p>) : <p className="text-slate-500">No experience highlights selected.</p>}</div></div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-sky-200 bg-white/75 px-5 py-6 text-sm text-slate-600">Upload a resume and run ATS Check. This area will then show your score, issues, concrete fixes, AI improvements, and vacancy match insights.</div>
        )}
      </CardContent>
    </Card>
  );
}
