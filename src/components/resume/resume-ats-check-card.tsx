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

export function ResumeAtsCheckCard({
  initialResume,
  initialAtsCheck,
  vacancies,
}: {
  initialResume: ResumeSummary | null;
  initialAtsCheck: AtsCheckResult | null;
  vacancies: VacancyOption[];
}) {
  const [resume, setResume] = React.useState(initialResume);
  const [atsCheck, setAtsCheck] = React.useState(initialAtsCheck);
  const [aiImprovements, setAiImprovements] = React.useState<AtsAiImprovementResult | null>(null);
  const [matchResult, setMatchResult] = React.useState<ResumeMatchResult | null>(null);
  const [selectedVacancyId, setSelectedVacancyId] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isUploading, startUploadTransition] = React.useTransition();
  const [isChecking, startCheckTransition] = React.useTransition();
  const [isGeneratingAi, startAiTransition] = React.useTransition();
  const [isMatching, startMatchTransition] = React.useTransition();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleUpload = () => {
    const file = fileInputRef.current?.files?.[0];

    if (!file) {
      setError("Оберіть файл резюме перед завантаженням.");
      return;
    }

    startUploadTransition(async () => {
      setError(null);

      try {
        const formData = new FormData();
        formData.set("resume", file);

        const response = await fetch("/api/resume/upload", {
          method: "POST",
          body: formData,
        });

        const payload = (await response.json().catch(() => null)) as
          | {
              error?: string;
              resume?: ResumeSummary;
            }
          | null;

        if (!response.ok || !payload?.resume) {
          throw new Error(payload?.error ?? "Resume upload failed.");
        }

        setResume(payload.resume);
        setAtsCheck(null);
        setAiImprovements(null);
        setMatchResult(null);
      } catch (uploadError) {
        setError(
          uploadError instanceof Error ? uploadError.message : "Resume upload failed."
        );
      }
    });
  };

  const handleRunCheck = () => {
    if (!resume) {
      setError("Спочатку завантажте резюме.");
      return;
    }

    startCheckTransition(async () => {
      setError(null);

      try {
        const response = await fetch(`/api/resume/${resume.id}/ats-check`, {
          method: "POST",
        });

        const payload = (await response.json().catch(() => null)) as
          | { error?: string; atsCheck?: AtsCheckResult }
          | null;

        if (!response.ok || !payload?.atsCheck) {
          throw new Error(payload?.error ?? "ATS check failed.");
        }

        setAtsCheck(payload.atsCheck);
        setAiImprovements(null);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "ATS check failed."
        );
      }
    });
  };

  const handleGenerateAi = () => {
    if (!resume) {
      setError("Спочатку завантажте резюме.");
      return;
    }

    startAiTransition(async () => {
      setError(null);

      try {
        const response = await fetch(`/api/resume/${resume.id}/ai-improvements`, {
          method: "POST",
        });

        const payload = (await response.json().catch(() => null)) as
          | { error?: string; improvements?: AtsAiImprovementResult }
          | null;

        if (!response.ok || !payload?.improvements) {
          throw new Error(payload?.error ?? "AI improvements request failed.");
        }

        setAiImprovements(payload.improvements);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "AI improvements request failed."
        );
      }
    });
  };

  const handleMatch = () => {
    if (!resume) {
      setError("Спочатку завантажте резюме.");
      return;
    }

    if (!selectedVacancyId) {
      setError("Оберіть вакансію для аналізу match.");
      return;
    }

    startMatchTransition(async () => {
      setError(null);

      try {
        const response = await fetch(`/api/resume/${resume.id}/match-vacancy`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({ vacancyId: selectedVacancyId }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { error?: string; result?: ResumeMatchResult }
          | null;

        if (!response.ok || !payload?.result) {
          throw new Error(payload?.error ?? "Vacancy match request failed.");
        }

        setMatchResult(payload.result);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Vacancy match request failed."
        );
      }
    });
  };

  return (
    <Card className="border-none bg-[linear-gradient(160deg,#f8fafc_0%,#eefbf6_32%,#e0f2fe_100%)] ring-1 ring-sky-200/80">
      <CardHeader className="gap-4">
        <div className="space-y-2">
          <CardTitle className="text-3xl">ATS Resume Check</CardTitle>
          <CardDescription className="max-w-3xl text-base text-slate-600">
            Завантажте резюме, щоб перевірити, наскільки добре його читають ATS-системи, що саме потрібно виправити і який текст можна покращити без вигадування досвіду.
          </CardDescription>
        </div>

        <div className="grid gap-4 rounded-2xl border border-white/70 bg-white/75 p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <label className="block">
            <span className="mb-2 block text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
              Resume Upload
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              className="block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium"
            />
          </label>

          <Button onClick={handleUpload} disabled={isUploading} className="min-w-44">
            {isUploading ? (
              <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
            ) : (
              <UploadIcon data-icon="inline-start" />
            )}
            Upload Resume
          </Button>
        </div>

        {resume ? (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-700">
            <a
              href={resume.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-sky-700 underline-offset-4 hover:underline"
            >
              Файл: {resume.fileName}
            </a>
            <Badge variant="outline">{resume.fileType.toUpperCase()}</Badge>
            <Badge variant="outline">{formatBytes(resume.fileSizeBytes)}</Badge>
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="grid gap-6">
        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <Button onClick={handleRunCheck} disabled={!resume || isChecking}>
            {isChecking ? (
              <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
            ) : (
              <FileSearch2Icon data-icon="inline-start" />
            )}
            {atsCheck ? "Перевірити ще раз" : "Перевірити резюме"}
          </Button>

          {atsCheck ? (
            <Button
              variant="outline"
              onClick={handleGenerateAi}
              disabled={!resume || isGeneratingAi}
            >
              {isGeneratingAi ? (
                <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
              ) : (
                <SparklesIcon data-icon="inline-start" />
              )}
              Згенерувати покращення через AI
            </Button>
          ) : null}
        </div>

        {atsCheck ? (
          <>
            <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
              <Card size="sm" className="bg-slate-950 text-white ring-0">
                <CardHeader>
                  <CardTitle>ATS Score</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="text-4xl font-semibold">{atsCheck.score} / 100</div>
                  <Badge variant="secondary">{statusLabel(atsCheck.status)}</Badge>
                </CardContent>
              </Card>

              <Card size="sm" className="bg-white/85 ring-slate-200">
                <CardHeader>
                  <CardTitle>Результат перевірки</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-slate-700">
                  <p>{atsCheck.summary}</p>
                  <div className="flex flex-wrap gap-2">
                    {atsCheck.detectedSkills.slice(0, 8).map((skill) => (
                      <Badge key={skill} variant="outline">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card size="sm" className="bg-white/85 ring-slate-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle2Icon className="size-4 text-emerald-600" />
                    Що добре
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-slate-700">
                  {atsCheck.goodPoints.length > 0 ? (
                    atsCheck.goodPoints.map((item) => <p key={item}>• {item}</p>)
                  ) : (
                    <p className="text-slate-500">Сильні сторони ще не визначені.</p>
                  )}
                </CardContent>
              </Card>

              <Card size="sm" className="bg-white/85 ring-slate-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TriangleAlertIcon className="size-4 text-amber-600" />
                    Що потрібно покращити
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {atsCheck.issues.length > 0 ? (
                    atsCheck.issues.map((issue) => {
                      const improvement = atsCheck.improvements.find(
                        (item) => item.issueCode === issue.code
                      );

                      return (
                        <div key={issue.code} className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-sm text-slate-700">
                          <div className="mb-2 flex flex-wrap items-center gap-2">
                            <p className="font-medium text-slate-900">{issue.title}</p>
                            <Badge variant="outline">{issue.severity}</Badge>
                          </div>
                          <p className="mb-2">{issue.description}</p>
                          <p className="mb-3 text-slate-600">
                            <span className="font-medium text-slate-900">Чому це погано для ATS:</span>{" "}
                            {issue.impact}
                          </p>
                          {improvement ? (
                            <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                              <p className="font-medium text-emerald-900">{improvement.title}</p>
                              <p>{improvement.howToFix}</p>
                              {improvement.example ? (
                                <pre className="overflow-x-auto rounded-md bg-white px-3 py-2 text-xs text-slate-700 whitespace-pre-wrap">
                                  {improvement.example}
                                </pre>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-sm text-slate-500">Критичних проблем не знайдено.</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {aiImprovements ? (
              <Card size="sm" className="bg-white/90 ring-slate-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BrainCircuitIcon className="size-4 text-sky-700" />
                    AI-generated improvements
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 text-sm text-slate-700 lg:grid-cols-2">
                  <div className="space-y-3">
                    <div>
                      <p className="mb-1 font-medium text-slate-900">Покращений Summary</p>
                      <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                        {aiImprovements.improvedSummary}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 font-medium text-slate-900">Покращений Skills block</p>
                      <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs whitespace-pre-wrap">
                        {aiImprovements.improvedSkillsBlock}
                      </pre>
                    </div>
                    <div>
                      <p className="mb-1 font-medium text-slate-900">Покращений Experience</p>
                      {aiImprovements.improvedExperienceBullets.map((item) => (
                        <p key={item}>• {item}</p>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <p className="mb-1 font-medium text-slate-900">Keywords, які можна додати, якщо це правда</p>
                      {aiImprovements.keywordsToAddIfTrue.length > 0 ? (
                        aiImprovements.keywordsToAddIfTrue.map((item) => <p key={item}>• {item}</p>)
                      ) : (
                        <p className="text-slate-500">Нові keywords не запропоновані.</p>
                      )}
                    </div>
                    <div>
                      <p className="mb-1 font-medium text-slate-900">Що не потрібно додавати</p>
                      {aiImprovements.shouldNotAdd.length > 0 ? (
                        aiImprovements.shouldNotAdd.map((item) => <p key={item}>• {item}</p>)
                      ) : (
                        <p className="text-slate-500">Критичних заборонених додавань не знайдено.</p>
                      )}
                    </div>
                    <div>
                      <p className="mb-1 font-medium text-slate-900">Короткий action plan</p>
                      {aiImprovements.finalActionPlan.map((item) => (
                        <p key={item}>• {item}</p>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            <Card size="sm" className="bg-white/90 ring-slate-200">
              <CardHeader>
                <CardTitle>Optional: Match with selected vacancy</CardTitle>
                <CardDescription>
                  Аналізує збіг активного резюме з конкретною вакансією без окремого великого блоку на сторінці.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                  <label className="block">
                    <span className="mb-2 block text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
                      Select vacancy
                    </span>
                    <select
                      value={selectedVacancyId}
                      onChange={(event) => setSelectedVacancyId(event.target.value)}
                      className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="">Select vacancy</option>
                      {vacancies.map((vacancy) => (
                        <option key={vacancy.id} value={vacancy.id}>
                          {vacancy.title} - {vacancy.companyName}
                        </option>
                      ))}
                    </select>
                  </label>

                  <Button variant="outline" onClick={handleMatch} disabled={!resume || isMatching}>
                    {isMatching ? (
                      <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
                    ) : (
                      <FileSearch2Icon data-icon="inline-start" />
                    )}
                    Analyze Match
                  </Button>
                </div>

                {matchResult ? (
                  <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 lg:grid-cols-[180px_minmax(0,1fr)]">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-slate-900">Match</p>
                      <p className="text-4xl font-semibold text-slate-950">
                        {matchResult.matchPercentage}%
                      </p>
                      <Badge>{recommendationLabel(matchResult.recommendation)}</Badge>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="text-sm text-slate-700">
                        <p className="mb-2 font-medium text-slate-900">Добре збігається</p>
                        {matchResult.strongMatches.map((item) => (
                          <p key={item}>• {item}</p>
                        ))}
                      </div>
                      <div className="text-sm text-slate-700">
                        <p className="mb-2 font-medium text-slate-900">Не вистачає або не знайдено</p>
                        {matchResult.possibleGaps.map((item) => (
                          <p key={item}>• {item}</p>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <div className="grid gap-3">
              <details className="rounded-xl border border-slate-200 bg-white/80 p-4">
                <summary className="cursor-pointer text-sm font-medium text-slate-900">
                  Показати витягнутий текст
                </summary>
                <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-xs text-slate-700">
                  {atsCheck.extractedTextPreview ?? "Витягнутий текст недоступний."}
                </pre>
              </details>

              <details className="rounded-xl border border-slate-200 bg-white/80 p-4">
                <summary className="cursor-pointer text-sm font-medium text-slate-900">
                  Показати розпізнані дані
                </summary>
                <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-xs text-slate-700">
                  {JSON.stringify(atsCheck.parsedDataPreview, null, 2)}
                </pre>
              </details>
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-sky-200 bg-white/75 px-5 py-6 text-sm text-slate-600">
            Завантажте резюме і запустіть ATS Check. Після цього в цьому ж блоці з’являться score, проблеми, конкретні способи виправлення, AI-покращення і vacancy match.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
