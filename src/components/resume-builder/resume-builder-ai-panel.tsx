"use client";

import * as React from "react";
import { BrainCircuitIcon, CheckIcon, SparklesIcon, XIcon } from "lucide-react";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { SuggestionChanges } from "@/components/resume-builder/suggestion-changes";

import type { ResumeBuilderAiSuggestions } from "@/features/resume-builder/ai";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const skillGroups = [
  ["testing", "Testing"],
  ["tools", "Tools"],
  ["web", "Web"],
  ["databases", "Databases"],
  ["automation", "Automation"],
  ["mobile", "Mobile"],
  ["processes", "Processes"],
  ["other", "Other"],
] as const;

function getSkillRationale(
  suggestions: ResumeBuilderAiSuggestions,
  group: (typeof skillGroups)[number][0]
) {
  return suggestions.skillInsights.find((item) => item.group === group)?.rationale ?? [];
}

function joinItems(values: string[]) {
  return values.join(", ");
}

function splitItems(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function ResumeBuilderAiPanel({
  suggestions,
  baseline,
  isGenerating,
  canApplyExperience,
  onGenerate,
  onApplyAll,
  onApplySummary,
  onApplySkills,
  onApplyExperience,
  onApplyExperienceItem,
  onClear,
}: {
  suggestions: ResumeBuilderAiSuggestions | null;
  baseline: ResumeBuilderData;
  isGenerating: boolean;
  canApplyExperience: boolean;
  onGenerate: () => void;
  onApplyAll: (next: ResumeBuilderAiSuggestions) => void;
  onApplySummary: (summary: string) => void;
  onApplySkills: (skills: ResumeBuilderAiSuggestions["skills"]) => void;
  onApplyExperience: (
    experience: ResumeBuilderAiSuggestions["experience"]
  ) => void;
  onApplyExperienceItem: (experienceId: string, bullets: string[]) => void;
  onClear: () => void;
}) {
  const [draft, setDraft] = React.useState<ResumeBuilderAiSuggestions | null>(suggestions);

  return (
    <Card className="border-none bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] ring-1 ring-slate-200/80">
      <CardHeader>
        <CardTitle>AI Suggestions</CardTitle>
        <CardDescription>
          Use AI suggestions to improve clarity and structure without adding experience you do not have.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={onGenerate} disabled={isGenerating}>
            <BrainCircuitIcon data-icon="inline-start" />
            {isGenerating ? "Generating..." : "Generate AI Suggestions"}
          </Button>
          {suggestions ? (
            <Button type="button" variant="outline" onClick={onClear}>
              <XIcon data-icon="inline-start" />
              Clear
            </Button>
          ) : null}
          {suggestions ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (draft) {
                  onApplyAll(draft);
                }
              }}
            >
              <CheckIcon data-icon="inline-start" />
              Apply All To Resume
            </Button>
          ) : null}
        </div>

        {!suggestions || !draft ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-600">
            {isGenerating
              ? "Generating AI suggestions..."
              : "Use AI to improve summary, grouped skills, and each experience block based on the current builder draft."}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              <mark className="bg-emerald-100 text-emerald-900 underline decoration-emerald-600 underline-offset-2">Added or changed text</mark>{" "}
              is highlighted below each field compared with the resume used to generate these suggestions.
            </p>
            {draft.atsPriorities.length > 0 ? (
              <div className="rounded-xl bg-rose-50 p-4 ring-1 ring-rose-200">
                <div className="mb-2 flex items-center gap-2">
                  <SparklesIcon className="size-4 text-rose-700" />
                  <p className="font-medium text-slate-900">ATS Priorities Used By AI</p>
                </div>
                <ul className="space-y-2 text-sm text-slate-700">
                  {draft.atsPriorities.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">Improved Summary</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500">
                    Target field: Professional Summary
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onApplySummary(draft.summary)}
                >
                  <CheckIcon data-icon="inline-start" />
                  Apply To Resume
                </Button>
              </div>
              <textarea
                className="min-h-28 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                value={draft.summary}
                onChange={(event) =>
                  setDraft((current) =>
                    current
                      ? {
                          ...current,
                          summary: event.target.value,
                        }
                      : current
                  )
                }
              />
              <SuggestionChanges original={baseline.summary} suggested={draft.summary} />
              {draft.summaryRationale.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {draft.summaryRationale.map((item) => (
                    <p
                      key={item}
                      className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900 ring-1 ring-sky-200"
                    >
                      {item}
                    </p>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">Skill Suggestions</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500">
                    Target fields: Skills groups in Resume Builder
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onApplySkills(draft.skills)}
                >
                  <CheckIcon data-icon="inline-start" />
                  Apply To Resume
                </Button>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {skillGroups.map(([key, label]) => {
                  const rationale = getSkillRationale(draft, key);

                  return draft.skills[key].length > 0 ? (
                    <div key={key} className="rounded-lg bg-white px-3 py-3 ring-1 ring-slate-200">
                      <div className="mb-2">
                        <p className="text-sm font-medium text-slate-900">{label}</p>
                        <p className="mt-1 text-xs uppercase tracking-[0.16em] text-slate-500">
                          Target field: Skills &gt; {label}
                        </p>
                      </div>
                      <textarea
                        className="min-h-24 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                        value={joinItems(draft.skills[key])}
                        onChange={(event) =>
                          setDraft((current) =>
                            current
                              ? {
                                  ...current,
                                  skills: {
                                    ...current.skills,
                                    [key]: splitItems(event.target.value),
                                  },
                                }
                              : current
                          )
                        }
                      />
                      <SuggestionChanges original={joinItems(baseline.skills[key])} suggested={joinItems(draft.skills[key])} />
                      {rationale.length > 0 ? (
                        <div className="mt-3 space-y-2">
                          {rationale.map((item) => (
                            <p
                              key={item}
                              className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900 ring-1 ring-sky-200"
                            >
                              {item}
                            </p>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null;
                })}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">Experience Suggestions</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500">
                    Target fields: Work Experience bullets
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onApplyExperience(draft.experience)}
                  disabled={!canApplyExperience}
                >
                  <CheckIcon data-icon="inline-start" />
                  Apply To Resume
                </Button>
              </div>
              <div className="space-y-3">
                {draft.experience.length > 0 ? (
                  draft.experience.map((item) => (
                    <div key={item.experienceId} className="rounded-lg bg-white px-3 py-3 ring-1 ring-slate-200">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{item.experienceLabel}</p>
                          <p className="mt-1 text-xs uppercase tracking-[0.16em] text-slate-500">
                            Target field: Work Experience &gt; {item.experienceLabel}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            onApplyExperienceItem(item.experienceId, item.suggestedBullets)
                          }
                          disabled={item.suggestedBullets.length === 0}
                        >
                          <CheckIcon data-icon="inline-start" />
                          Apply This Block
                        </Button>
                      </div>
                      {item.suggestedBullets.length > 0 ? (
                        <>
                          <textarea
                            className="min-h-32 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                            value={item.suggestedBullets.join("\n")}
                            onChange={(event) =>
                              setDraft((current) =>
                                current
                                  ? {
                                      ...current,
                                      experience: current.experience.map((experienceItem) =>
                                        experienceItem.experienceId === item.experienceId
                                          ? {
                                              ...experienceItem,
                                              suggestedBullets: event.target.value
                                                .split("\n")
                                                .map((line) => line.trim())
                                                .filter(Boolean),
                                            }
                                          : experienceItem
                                      ),
                                    }
                                  : current
                              )
                            }
                          />
                          <SuggestionChanges
                            original={baseline.workExperience.find((entry) => entry.id === item.experienceId)?.bullets.join("\n") ?? ""}
                            suggested={item.suggestedBullets.join("\n")}
                          />
                          {item.rationale.length > 0 ? (
                            <div className="mt-3 space-y-2">
                              {item.rationale.map((reason) => (
                                <p
                                  key={reason}
                                  className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900 ring-1 ring-sky-200"
                                >
                                  {reason}
                                </p>
                              ))}
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <p className="text-sm text-slate-500">
                          Not enough facts in this block for safe rewriting.
                        </p>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">
                    No work experience suggestions available yet.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
              <div className="mb-2 flex items-center gap-2">
                <SparklesIcon className="size-4 text-amber-700" />
                <p className="font-medium text-slate-900">Action Plan</p>
              </div>
              <ul className="space-y-2 text-sm text-slate-700">
                {suggestions.finalActionPlan.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
