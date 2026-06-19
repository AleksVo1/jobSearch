import {
  BriefcaseBusinessIcon,
  GraduationCapIcon,
  LanguagesIcon,
  LinkIcon,
  ListChecksIcon,
  ScrollTextIcon,
  UserRoundIcon,
} from "lucide-react";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const primarySections = [
  {
    title: "Personal Information",
    description: "Name, title, location, and direct contact details for ATS parsing.",
    icon: UserRoundIcon,
  },
  {
    title: "Professional Summary",
    description: "Short QA-focused summary with concrete experience areas.",
    icon: ScrollTextIcon,
  },
  {
    title: "Skills",
    description: "Grouped QA skills without ratings, icons, or decorative formatting.",
    icon: ListChecksIcon,
  },
  {
    title: "Work Experience",
    description: "Role history with bullets, dates, and technologies used.",
    icon: BriefcaseBusinessIcon,
  },
  {
    title: "Education",
    description: "Institution, degree, field, years, and optional location.",
    icon: GraduationCapIcon,
  },
] as const;

const optionalSections = [
  { title: "Languages", icon: LanguagesIcon },
  { title: "Certifications", icon: Badge },
  { title: "Projects", icon: LinkIcon },
] as const;

function SectionSkeleton({
  title,
  description,
  icon: Icon,
}: {
  title: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card className="border-none bg-white/80 ring-1 ring-slate-200/80">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base text-slate-900">
          <Icon className="size-4 text-amber-700" />
          <span>{title}</span>
        </CardTitle>
        {description ? (
          <CardDescription>{description}</CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="h-10 rounded-lg bg-slate-100" />
        <div className="h-10 rounded-lg bg-slate-100" />
        <div className="h-22 rounded-lg bg-slate-100" />
      </CardContent>
    </Card>
  );
}

export function ResumeBuilderEditorPanel({
  resume,
}: {
  resume: ResumeBuilderData;
}) {
  const populatedCoreSections = [
    Boolean(resume.personalInfo.firstName || resume.personalInfo.lastName),
    Boolean(resume.summary),
    Object.values(resume.skills).some((items) => items.length > 0),
    resume.workExperience.length > 0,
    resume.education.length > 0,
  ].filter(Boolean).length;

  return (
    <div className="flex flex-col gap-4">
      <Card className="border-none bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] ring-1 ring-slate-200/80">
        <CardHeader>
          <CardTitle>Editor</CardTitle>
          <CardDescription>
            Task 1 adds the builder shell. Form fields, autosave, validation, and import logic come in the next tasks.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Badge variant="secondary">{populatedCoreSections}/5 core sections started</Badge>
          <Badge variant="secondary">{optionalSections.length} optional sections planned</Badge>
          <Badge variant="secondary">Single-column ATS template only</Badge>
        </CardContent>
      </Card>

      {primarySections.map((section) => (
        <SectionSkeleton
          key={section.title}
          title={section.title}
          description={section.description}
          icon={section.icon}
        />
      ))}

      <Card className="border-none bg-white/80 ring-1 ring-slate-200/80">
        <CardHeader>
          <CardTitle>Optional Sections</CardTitle>
          <CardDescription>
            These remain part of the builder scope, but they are secondary to the ATS-required sections.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {optionalSections.map((section) => (
            <div
              key={section.title}
              className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600"
            >
              <div className="mb-2 flex items-center gap-2 font-medium text-slate-900">
                <section.icon className="size-4 text-amber-700" />
                <span>{section.title}</span>
              </div>
              <p>Placeholder block for the next iteration.</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
