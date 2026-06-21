import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  CircleXIcon,
} from "lucide-react";

import type {
  AtsAnalysis,
  AtsCategoryId,
  AtsCheckStatus,
} from "@/features/ats/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const CATEGORY_DESCRIPTIONS: Record<AtsCategoryId, string> = {
  parseability: "File readability, extraction quality, and reading order.",
  contact: "Candidate identity and recruiter contact details.",
  structure: "Standard sections, headings, dates, and chronology.",
  content: "Length, clarity, writing style, and experience detail.",
  impact: "Action verbs, evidence, and measurable achievements.",
  optimization: "Role focus and relevant keywords used in context.",
};

function statusLabel(status: AtsCheckStatus) {
  if (status === "pass") {
    return "Passed";
  }

  return status === "warning" ? "Review" : "Fix";
}

function statusTone(status: AtsCheckStatus) {
  if (status === "pass") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }

  if (status === "warning") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }

  return "border-rose-200 bg-rose-50 text-rose-800";
}

function StatusIcon({ status }: { status: AtsCheckStatus }) {
  if (status === "pass") {
    return <CheckCircle2Icon className="size-4 shrink-0 text-emerald-600" />;
  }

  if (status === "warning") {
    return <AlertTriangleIcon className="size-4 shrink-0 text-amber-600" />;
  }

  return <CircleXIcon className="size-4 shrink-0 text-rose-600" />;
}

export function AtsAnalysisReport({ analysis }: { analysis: AtsAnalysis }) {
  const passedChecks = analysis.checks.filter(
    (check) => check.status === "pass"
  ).length;
  const needsAttention = analysis.checks.length - passedChecks;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Checks passed", `${passedChecks}/${analysis.checks.length}`],
          ["Needs attention", needsAttention],
          ["Words", analysis.metrics.wordCount],
          ["Estimated pages", analysis.metrics.estimatedPages],
          [
            "Measured bullets",
            `${analysis.metrics.quantifiedBulletCount}/${analysis.metrics.bulletCount}`,
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 bg-white/85 px-4 py-3"
          >
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
              {label}
            </p>
            <p className="mt-1 text-xl font-semibold text-slate-950">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {analysis.categories.map((category) => (
          <Card key={category.id} size="sm" className="bg-white/85 ring-slate-200">
            <CardHeader className="gap-2">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="text-base">{category.label}</CardTitle>
                <span className="text-xl font-semibold text-slate-950">
                  {category.score}
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label={`${category.label} score`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={category.score}
              >
                <div
                  className="h-full rounded-full bg-sky-600"
                  style={{ width: `${category.score}%` }}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-600">
              <p>{CATEGORY_DESCRIPTIONS[category.id]}</p>
              <p>
                {category.passedChecks} of {category.totalChecks} checks passed
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card size="sm" className="bg-white/90 ring-slate-200">
        <CardHeader>
          <CardTitle>Detailed ATS checks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {analysis.categories.map((category) => {
            const checks = analysis.checks.filter(
              (check) => check.category === category.id
            );

            return (
              <details
                key={category.id}
                className="group rounded-xl border border-slate-200 bg-slate-50/70"
                open={checks.some((check) => check.status === "fail")}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="block font-medium text-slate-950">
                      {category.label}
                    </span>
                    <span className="text-xs text-slate-500">
                      {category.passedChecks}/{category.totalChecks} passed
                    </span>
                  </span>
                  <ChevronDownIcon className="size-4 text-slate-500 transition-transform group-open:rotate-180" />
                </summary>

                <div className="space-y-2 border-t border-slate-200 p-3">
                  {checks.map((check) => (
                    <div
                      key={check.id}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusIcon status={check.status} />
                        <p className="font-medium text-slate-950">{check.label}</p>
                        <Badge
                          variant="outline"
                          className={statusTone(check.status)}
                        >
                          {statusLabel(check.status)}
                        </Badge>
                      </div>
                      <p className="mt-2 text-slate-600">{check.message}</p>
                      {check.recommendation ? (
                        <p className="mt-2 text-slate-800">
                          <span className="font-medium">How to improve:</span>{" "}
                          {check.recommendation}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
