"use client";

import * as React from "react";
import { BrainCircuitIcon, CheckIcon, SparklesIcon, XIcon } from "lucide-react";

import type { ResumeBuilderAiSuggestions } from "@/features/resume-builder/ai";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ResumeBuilderAiPanel({
  suggestions,
  isGenerating,
  canApplyExperience,
  onGenerate,
  onApplyAll,
  onApplySummary,
  onApplySkills,
  onApplyExperience,
  onClear,
}: {
  suggestions: ResumeBuilderAiSuggestions | null;
  isGenerating: boolean;
  canApplyExperience: boolean;
  onGenerate: () => void;
  onApplyAll: () => void;
  onApplySummary: () => void;
  onApplySkills: () => void;
  onApplyExperience: () => void;
  onClear: () => void;
}) {
  return (
    <Card className="border-none bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] ring-1 ring-slate-200/80">
      <CardHeader>
        <CardTitle>AI Suggestions</CardTitle>
        <CardDescription>
          Review suggestions first. AI suggestions rewrite existing facts only and do not apply automatically.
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
            <Button type="button" variant="outline" onClick={onApplyAll}>
              <CheckIcon data-icon="inline-start" />
              Apply All To Resume
            </Button>
          ) : null}
        </div>

        {!suggestions ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-600">
            {isGenerating
              ? "Generating AI suggestions..."
              : "Use AI to improve summary, skills, and experience bullets based on the current builder draft."}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="font-medium text-slate-900">Improved Summary</p>
                <Button type="button" variant="outline" onClick={onApplySummary}>
                  <CheckIcon data-icon="inline-start" />
                  Apply To Resume
                </Button>
              </div>
              <p className="text-sm text-slate-700">{suggestions.summary}</p>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="font-medium text-slate-900">Skill Suggestions</p>
                <Button type="button" variant="outline" onClick={onApplySkills}>
                  <CheckIcon data-icon="inline-start" />
                  Apply To Resume
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {suggestions.skills.map((skill) => (
                  <Badge key={skill} variant="secondary">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="font-medium text-slate-900">Experience Bullet Suggestions</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onApplyExperience}
                  disabled={!canApplyExperience}
                >
                  <CheckIcon data-icon="inline-start" />
                  Apply To Resume
                </Button>
              </div>
              <ul className="space-y-2 text-sm text-slate-700">
                {suggestions.experienceBullets.map((item) => (
                  <li key={item} className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                    {item}
                  </li>
                ))}
              </ul>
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
