"use client";

import * as React from "react";
import type { ComponentType, ReactNode } from "react";

import {
  BriefcaseBusinessIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  FolderKanbanIcon,
  GripVerticalIcon,
  GraduationCapIcon,
  ImageUpIcon,
  LanguagesIcon,
  ListChecksIcon,
  ScrollTextIcon,
  ShieldCheckIcon,
  UserRoundIcon,
} from "lucide-react";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { startsWithActionVerb } from "@/features/ats/qa-keywords";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const textareaClassName =
  "flex min-h-28 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function bulletHints(bullet: string) {
  const words = bullet.match(/[\p{L}\p{N}][\p{L}\p{N}+.#/-]*/gu)?.length ?? 0;
  const actionVerb = startsWithActionVerb(bullet);
  const metric = /\b\d+(?:[.,]\d+)?\s*%?\b/.test(bullet);
  const weakPhrase = /was responsible for|helped to|assisted with|worked on|participated in|відповідав за|брав участь у|займався тестуванням|допомагав у/i.test(bullet);
  return { words, actionVerb, metric, weakPhrase };
}

function CardSection({
  title,
  description,
  icon: Icon,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  isOpen?: boolean;
  onToggle?: () => void;
  children: ReactNode;
}) {
  return (
    <Card className="border-none bg-white/80 ring-1 ring-slate-200/80">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base text-slate-900">
              <Icon className="size-4 text-amber-700" />
              <span>{title}</span>
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          {onToggle ? (
            <Button type="button" variant="ghost" size="sm" onClick={onToggle}>
              {isOpen ? (
                <ChevronDownIcon className="size-4" />
              ) : (
                <ChevronRightIcon className="size-4" />
              )}
            </Button>
          ) : null}
        </div>
      </CardHeader>
      {isOpen !== false ? <CardContent className="space-y-4">{children}</CardContent> : null}
    </Card>
  );
}

function splitCommaSeparated(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinCommaSeparated(values: string[]) {
  return values.join(", ");
}

function buildSkillDrafts(skills: ResumeBuilderData["skills"]) {
  return {
    testing: joinCommaSeparated(skills.testing),
    tools: joinCommaSeparated(skills.tools),
    web: joinCommaSeparated(skills.web),
    databases: joinCommaSeparated(skills.databases),
    automation: joinCommaSeparated(skills.automation),
    mobile: joinCommaSeparated(skills.mobile),
    processes: joinCommaSeparated(skills.processes),
    other: joinCommaSeparated(skills.other),
  };
}

function buildExperienceBulletDrafts(workExperience: ResumeBuilderData["workExperience"]) {
  return Object.fromEntries(
    workExperience.map((item) => [item.id, item.bullets.join("\n")])
  ) as Record<string, string>;
}

function buildExperienceTechnologyDrafts(workExperience: ResumeBuilderData["workExperience"]) {
  return Object.fromEntries(
    workExperience.map((item) => [item.id, joinCommaSeparated(item.technologies)])
  ) as Record<string, string>;
}

function buildProjectTechnologyDrafts(projects: ResumeBuilderData["projects"]) {
  return Object.fromEntries(
    projects.map((item) => [item.id, joinCommaSeparated(item.technologies)])
  ) as Record<string, string>;
}

export function ResumeBuilderEditorPanel({
  resume,
  validationMessages,
  onChange,
}: {
  resume: ResumeBuilderData;
  validationMessages: string[];
  onChange: (next: ResumeBuilderData) => void;
}) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [photoMessage, setPhotoMessage] = React.useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = React.useState(false);
  const [sectionOpen, setSectionOpen] = React.useState({
    personal: true,
    summary: true,
    skills: true,
    experience: true,
    education: true,
    languages: true,
    certifications: true,
    projects: true,
  });
  const [experienceOpen, setExperienceOpen] = React.useState<Record<string, boolean>>({});
  const [draggedExperienceId, setDraggedExperienceId] = React.useState<string | null>(null);
  const [bulletAi, setBulletAi] = React.useState<Record<string, string[]>>({});
  const [bulletEvidence, setBulletEvidence] = React.useState<Record<string, string>>({});
  const [bulletPending, setBulletPending] = React.useState<string | null>(null);
  const [bulletErrors, setBulletErrors] = React.useState<Record<string, string>>({});

  const improveBullet = async (experienceId: string, bulletIndex: number) => {
    const key = `${experienceId}:${bulletIndex}`;
    setBulletPending(key);
    setBulletErrors((current) => ({ ...current, [key]: "" }));
    setBulletAi((current) => ({ ...current, [key]: [] }));
    try {
      const response = await fetch("/api/resume-builder/inline/ai/bullet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ data: resume, experienceId, bulletIndex, evidence: bulletEvidence[key] ?? "" }) });
      const payload = (await response.json()) as { variants?: Array<{ text: string }>; error?: string };
      if (!response.ok || !payload.variants) throw new Error(payload.error ?? "AI rewrite failed.");
      setBulletAi((current) => ({ ...current, [key]: payload.variants!.map((item) => item.text) }));
    } catch (error) {
      setBulletErrors((current) => ({ ...current, [key]: error instanceof Error ? error.message : "Не вдалося згенерувати варіанти." }));
    } finally { setBulletPending(null); }
  };
  const [dragOverExperienceId, setDragOverExperienceId] = React.useState<string | null>(null);
  const [skillDrafts, setSkillDrafts] = React.useState(() => buildSkillDrafts(resume.skills));
  const [experienceBulletDrafts, setExperienceBulletDrafts] = React.useState(() =>
    buildExperienceBulletDrafts(resume.workExperience)
  );
  const [experienceTechnologyDrafts, setExperienceTechnologyDrafts] = React.useState(() =>
    buildExperienceTechnologyDrafts(resume.workExperience)
  );
  const [projectTechnologyDrafts, setProjectTechnologyDrafts] = React.useState(() =>
    buildProjectTechnologyDrafts(resume.projects)
  );

  React.useEffect(() => {
    setSkillDrafts(buildSkillDrafts(resume.skills));
  }, [resume.skills]);

  React.useEffect(() => {
    setExperienceBulletDrafts(buildExperienceBulletDrafts(resume.workExperience));
    setExperienceTechnologyDrafts(buildExperienceTechnologyDrafts(resume.workExperience));
  }, [resume.workExperience]);

  React.useEffect(() => {
    setProjectTechnologyDrafts(buildProjectTechnologyDrafts(resume.projects));
  }, [resume.projects]);

  const handlePhotoUpload = async () => {
    const file = fileInputRef.current?.files?.[0];

    if (!file) {
      setPhotoMessage("Select a JPG, PNG, or WebP photo.");
      return;
    }

    setIsUploadingPhoto(true);
    setPhotoMessage(null);

    try {
      const formData = new FormData();
      formData.set("photo", file);

      const response = await fetch("/api/resume-builder/photo-upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; photoUrl?: string }
        | null;

      if (!response.ok || !payload?.photoUrl) {
        throw new Error(payload?.error ?? "Photo upload failed.");
      }

      onChange({
        ...resume,
        personalInfo: {
          ...resume.personalInfo,
          photoUrl: payload.photoUrl,
        },
        layout: {
          ...resume.layout,
          showPhotoInPdf: true,
        },
      });
      setPhotoMessage("Photo uploaded and enabled for PDF.");
    } catch (error) {
      setPhotoMessage(
        error instanceof Error ? error.message : "Photo upload failed."
      );
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const reorderExperience = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;

    const nextWorkExperience = [...resume.workExperience];
    const sourceIndex = nextWorkExperience.findIndex((item) => item.id === sourceId);
    const targetIndex = nextWorkExperience.findIndex((item) => item.id === targetId);

    if (sourceIndex === -1 || targetIndex === -1) return;

    const [movedExperience] = nextWorkExperience.splice(sourceIndex, 1);
    nextWorkExperience.splice(targetIndex, 0, movedExperience);
    onChange({ ...resume, workExperience: nextWorkExperience });
  };

  return (
    <div className="flex flex-col gap-4">
      {validationMessages.length > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-medium">Builder checks</p>
          <ul className="mt-2 list-disc pl-5">
            {validationMessages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <CardSection
        title="Personal Information"
        description="Keep contact fields readable. Links appear only in the PDF header."
        icon={UserRoundIcon}
        isOpen={sectionOpen.personal}
        onToggle={() =>
          setSectionOpen((current) => ({ ...current, personal: !current.personal }))
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          <Input
            value={resume.personalInfo.firstName}
            placeholder="First name"
            onChange={(event) =>
              onChange({
                ...resume,
                personalInfo: {
                  ...resume.personalInfo,
                  firstName: event.target.value,
                },
              })
            }
          />
          <Input
            value={resume.personalInfo.lastName}
            placeholder="Last name"
            onChange={(event) =>
              onChange({
                ...resume,
                personalInfo: {
                  ...resume.personalInfo,
                  lastName: event.target.value,
                },
              })
            }
          />
          <Input
            value={resume.personalInfo.jobTitle}
            placeholder="Job title"
            onChange={(event) =>
              onChange({
                ...resume,
                personalInfo: {
                  ...resume.personalInfo,
                  jobTitle: event.target.value,
                },
              })
            }
          />
          <Input
            value={resume.personalInfo.location}
            placeholder="Location"
            onChange={(event) =>
              onChange({
                ...resume,
                personalInfo: {
                  ...resume.personalInfo,
                  location: event.target.value,
                },
              })
            }
          />
          <Input
            value={resume.personalInfo.email}
            placeholder="Email"
            onChange={(event) =>
              onChange({
                ...resume,
                personalInfo: {
                  ...resume.personalInfo,
                  email: event.target.value,
                },
              })
            }
          />
          <Input
            value={resume.personalInfo.phone}
            placeholder="Phone"
            onChange={(event) =>
              onChange({
                ...resume,
                personalInfo: {
                  ...resume.personalInfo,
                  phone: event.target.value,
                },
              })
            }
          />
          <Input
            value={resume.personalInfo.linkedin}
            placeholder="LinkedIn URL"
            onChange={(event) =>
              onChange({
                ...resume,
                personalInfo: {
                  ...resume.personalInfo,
                  linkedin: event.target.value,
                },
              })
            }
          />
          <Input
            value={resume.personalInfo.github}
            placeholder="GitHub URL"
            onChange={(event) =>
              onChange({
                ...resume,
                personalInfo: {
                  ...resume.personalInfo,
                  github: event.target.value,
                },
              })
            }
          />
        </div>
        <Input
          value={resume.personalInfo.portfolio}
          placeholder="Portfolio URL"
          onChange={(event) =>
            onChange({
              ...resume,
              personalInfo: {
                ...resume.personalInfo,
                portfolio: event.target.value,
              },
            })
          }
        />

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900">Photo in PDF</p>
              <p className="text-sm text-slate-600">
                JPG, PNG, or WebP. Max 1 MB. Recommended 1:1 ratio, 400x400 px.
              </p>
            </div>
            <label className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={resume.layout.showPhotoInPdf}
                onChange={(event) =>
                  onChange({
                    ...resume,
                    layout: {
                      ...resume.layout,
                      showPhotoInPdf: event.target.checked,
                    },
                  })
                }
              />
              <span>Show photo in PDF</span>
            </label>
          </div>

          <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-end">
            <label className="flex-1">
              <span className="mb-2 block text-xs font-medium uppercase tracking-[0.18em] text-slate-600">
                Upload photo
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
              />
            </label>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handlePhotoUpload()}
              disabled={isUploadingPhoto}
            >
              <ImageUpIcon data-icon="inline-start" />
              {isUploadingPhoto ? "Uploading..." : "Upload photo"}
            </Button>
          </div>

          {resume.personalInfo.photoUrl ? (
            <div className="mt-4 flex items-center gap-4">
              {/* Blob URLs are already public and small here; avoid Next image host allowlists. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resume.personalInfo.photoUrl}
                alt="Resume portrait preview"
                className="size-20 rounded-full border border-slate-200 object-cover"
                width={80}
                height={80}
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">Current photo</p>
                <p className="truncate text-sm text-slate-600">
                  {resume.personalInfo.photoUrl}
                </p>
              </div>
            </div>
          ) : null}

          {photoMessage ? (
            <div className="mt-3 rounded-lg bg-white px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200">
              {photoMessage}
            </div>
          ) : null}
        </div>
      </CardSection>

      <CardSection
        title="Professional Summary"
        description="Write a short overview of your QA experience, tools, domains, and strongest achievements."
        icon={ScrollTextIcon}
        isOpen={sectionOpen.summary}
        onToggle={() =>
          setSectionOpen((current) => ({ ...current, summary: !current.summary }))
        }
      >
        <textarea
          className={textareaClassName}
          value={resume.summary}
          placeholder="Manual QA Engineer with experience in web testing, API testing, bug reporting, regression testing, and collaboration with development teams."
          onChange={(event) =>
            onChange({
              ...resume,
              summary: event.target.value,
            })
          }
        />
      </CardSection>

      <CardSection
        title="Skills"
        description="Group your skills by category, such as testing types, tools, programming languages, and methodologies."
        icon={ListChecksIcon}
        isOpen={sectionOpen.skills}
        onToggle={() =>
          setSectionOpen((current) => ({ ...current, skills: !current.skills }))
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          {(
            [
              ["testing", "Testing"],
              ["tools", "Tools"],
              ["web", "Web"],
              ["databases", "Databases"],
              ["automation", "Automation"],
              ["mobile", "Mobile"],
              ["processes", "Processes"],
              ["other", "Other"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="space-y-2">
              <span className="text-sm font-medium text-slate-900">{label}</span>
              <textarea
                className={textareaClassName}
                value={skillDrafts[key]}
                placeholder="Comma-separated values"
                onChange={(event) => {
                  const value = event.target.value;

                  setSkillDrafts((current) => ({
                    ...current,
                    [key]: value,
                  }));
                }}
                onBlur={() =>
                  onChange({
                    ...resume,
                    skills: {
                      ...resume.skills,
                      [key]: splitCommaSeparated(skillDrafts[key]),
                    },
                  })
                }
              />
            </label>
          ))}
        </div>
      </CardSection>

      <CardSection
        title="Work Experience"
        description="Describe your role, responsibilities, tools used, and measurable results."
        icon={BriefcaseBusinessIcon}
        isOpen={sectionOpen.experience}
        onToggle={() =>
          setSectionOpen((current) => ({ ...current, experience: !current.experience }))
        }
      >
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onChange({
                ...resume,
                workExperience: [
                  ...resume.workExperience,
                  {
                    id: crypto.randomUUID(),
                    company: "",
                    position: "",
                    location: "",
                    startDate: "",
                    endDate: "",
                    isCurrent: false,
                    bullets: [],
                    technologies: [],
                  },
                ],
              })
            }
          >
            Add experience
          </Button>
        </div>

        {resume.workExperience.map((item) => (
          <div
            key={item.id}
            className={`space-y-3 rounded-xl border bg-slate-50 p-4 transition ${
              dragOverExperienceId === item.id
                ? "border-amber-400 ring-2 ring-amber-200"
                : "border-slate-200"
            } ${draggedExperienceId === item.id ? "opacity-60" : ""}`}
            onDragOver={(event) => {
              if (!draggedExperienceId) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setDragOverExperienceId(item.id);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setDragOverExperienceId((current) => (current === item.id ? null : current));
              }
            }}
            onDrop={(event) => {
              event.preventDefault();
              const sourceId = draggedExperienceId || event.dataTransfer.getData("text/plain");
              if (sourceId) reorderExperience(sourceId, item.id);
              setDraggedExperienceId(null);
              setDragOverExperienceId(null);
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-1">
                <button
                  type="button"
                  draggable
                  className="cursor-grab rounded-md p-1.5 text-slate-400 transition hover:bg-white hover:text-slate-700 active:cursor-grabbing"
                  aria-label={`Drag ${item.position || "experience"} to reorder`}
                  title="Drag to reorder"
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", item.id);
                    setDraggedExperienceId(item.id);
                  }}
                  onDragEnd={() => {
                    setDraggedExperienceId(null);
                    setDragOverExperienceId(null);
                  }}
                >
                  <GripVerticalIcon className="size-4" />
                </button>
                <button
                  type="button"
                  className="flex min-w-0 items-center gap-2 text-left text-sm font-medium text-slate-900"
                  onClick={() =>
                    setExperienceOpen((current) => ({
                      ...current,
                      [item.id]: current[item.id] === false,
                    }))
                  }
                >
                  {experienceOpen[item.id] === false ? (
                    <ChevronRightIcon className="size-4 shrink-0" />
                  ) : (
                    <ChevronDownIcon className="size-4 shrink-0" />
                  )}
                  <span className="truncate">{item.position || "Experience"}</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  {item.company || "Company"}
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    onChange({
                      ...resume,
                      workExperience: resume.workExperience.filter(
                        (experience) => experience.id !== item.id
                      ),
                    })
                  }
                >
                  Remove
                </Button>
              </div>
            </div>
            {experienceOpen[item.id] === false ? null : (
              <>
                <div className="grid gap-3 md:grid-cols-2">
              <Input
                value={item.company}
                placeholder="Company"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    workExperience: resume.workExperience.map((experience) =>
                      experience.id === item.id
                        ? { ...experience, company: event.target.value }
                        : experience
                    ),
                  })
                }
              />
              <Input
                value={item.position}
                placeholder="Position"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    workExperience: resume.workExperience.map((experience) =>
                      experience.id === item.id
                        ? { ...experience, position: event.target.value }
                        : experience
                    ),
                  })
                }
              />
              <Input
                value={item.location}
                placeholder="Location"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    workExperience: resume.workExperience.map((experience) =>
                      experience.id === item.id
                        ? { ...experience, location: event.target.value }
                        : experience
                    ),
                  })
                }
              />
              <label className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={item.isCurrent}
                  onChange={(event) =>
                    onChange({
                      ...resume,
                      workExperience: resume.workExperience.map((experience) =>
                        experience.id === item.id
                          ? { ...experience, isCurrent: event.target.checked }
                          : experience
                      ),
                    })
                  }
                />
                <span>Current role</span>
              </label>
              <Input
                value={item.startDate}
                placeholder="Start date"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    workExperience: resume.workExperience.map((experience) =>
                      experience.id === item.id
                        ? { ...experience, startDate: event.target.value }
                        : experience
                    ),
                  })
                }
              />
              <Input
                value={item.endDate}
                placeholder="End date"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    workExperience: resume.workExperience.map((experience) =>
                      experience.id === item.id
                        ? { ...experience, endDate: event.target.value }
                        : experience
                    ),
                  })
                }
              />
                </div>
                <textarea
                  className={textareaClassName}
                  value={experienceBulletDrafts[item.id] ?? item.bullets.join("\n")}
                  placeholder={"One bullet per line\nValidated API responses and status codes with Postman\nCreated test cases and bug reports"}
                  onChange={(event) => {
                    const value = event.target.value;

                    setExperienceBulletDrafts((current) => ({
                      ...current,
                      [item.id]: value,
                    }));
                  }}
                  onBlur={() =>
                    onChange({
                      ...resume,
                      workExperience: resume.workExperience.map((experience) =>
                        experience.id === item.id
                          ? {
                              ...experience,
                              bullets: (experienceBulletDrafts[item.id] ?? "")
                                .split("\n")
                                .map((line) => line.trim())
                                .filter(Boolean),
                            }
                          : experience
                      ),
                    })
                  }
                />
                {item.bullets.length > 0 ? (
                  <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">ATS-підказки для пунктів</p>
                    {item.bullets.map((bullet, index) => {
                      const hints = bulletHints(bullet);
                      const key = `${item.id}:${index}`;
                      return <details key={`${item.id}-${index}`} className="rounded-md bg-white px-3 py-2 text-sm"><summary className="cursor-pointer font-medium text-slate-800">Пункт {index + 1}: {hints.actionVerb && !hints.weakPhrase ? "дієслово знайдено" : "перевірте формулювання"}</summary><div className="mt-2 flex flex-wrap gap-2 text-xs"><Badge variant="outline" className={hints.actionVerb ? "border-emerald-200 text-emerald-800" : "border-amber-200 text-amber-800"}>{hints.actionVerb ? "Є дієслово дії" : "Почніть з дієслова дії"}</Badge><Badge variant="outline" className={hints.metric ? "border-emerald-200 text-emerald-800" : "border-amber-200 text-amber-800"}>{hints.metric ? "Є метрика" : "Метрику не знайдено (додайте лише якщо відома)"}</Badge></div><label className="mt-3 block text-xs text-slate-700">Підтверджені деталі для цього пункту (необов’язково): кількість тестів, дефектів, пристроїв або фактичний результат. Після введення натисніть «Покращити через AI».<textarea className="mt-1 block w-full rounded border border-slate-200 p-2" maxLength={1000} value={bulletEvidence[key] ?? ""} onChange={(event) => { const value = event.target.value; setBulletEvidence((current) => ({ ...current, [key]: value })); setBulletAi((current) => ({ ...current, [key]: [] })); }} /></label><Button type="button" size="sm" variant="outline" className="mt-3" disabled={bulletPending === key} onClick={() => void improveBullet(item.id, index)}>✨ {bulletPending === key ? "Генеруємо..." : "Покращити через AI"}</Button>{bulletErrors[key] ? <p role="alert" className="mt-2 text-xs text-rose-700">{bulletErrors[key]}</p> : null}{bulletAi[key]?.map((text, variantIndex) => <button key={text} type="button" className="mt-2 block w-full rounded border border-sky-200 bg-sky-50 p-2 text-left text-xs text-slate-800" onClick={() => onChange({ ...resume, workExperience: resume.workExperience.map((experience) => experience.id === item.id ? { ...experience, bullets: experience.bullets.map((current, currentIndex) => currentIndex === index ? text : current) } : experience) })}>Варіант {variantIndex + 1}: {text}</button>)}</details>;
                    })}
                  </div>
                ) : null}
                <textarea
                  className={textareaClassName}
                  value={
                    experienceTechnologyDrafts[item.id] ?? joinCommaSeparated(item.technologies)
                  }
                  placeholder="Technologies used, comma-separated"
                  onChange={(event) => {
                    const value = event.target.value;

                    setExperienceTechnologyDrafts((current) => ({
                      ...current,
                      [item.id]: value,
                    }));
                  }}
                  onBlur={() =>
                    onChange({
                      ...resume,
                      workExperience: resume.workExperience.map((experience) =>
                        experience.id === item.id
                          ? {
                              ...experience,
                              technologies: splitCommaSeparated(
                                experienceTechnologyDrafts[item.id] ?? ""
                              ),
                            }
                          : experience
                      ),
                    })
                  }
                />
              </>
            )}
          </div>
        ))}
      </CardSection>

      <CardSection
        title="Education"
        description="Use clean institution and year fields for ATS readability."
        icon={GraduationCapIcon}
        isOpen={sectionOpen.education}
        onToggle={() =>
          setSectionOpen((current) => ({ ...current, education: !current.education }))
        }
      >
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onChange({
                ...resume,
                education: [
                  ...resume.education,
                  {
                    id: crypto.randomUUID(),
                    institution: "",
                    degree: "",
                    fieldOfStudy: "",
                    startYear: "",
                    endYear: "",
                    location: "",
                  },
                ],
              })
            }
          >
            Add education
          </Button>
        </div>

        {resume.education.map((item) => (
          <div key={item.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium text-slate-900">
                {item.institution || "Education"}
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  onChange({
                    ...resume,
                    education: resume.education.filter(
                      (education) => education.id !== item.id
                    ),
                  })
                }
              >
                Remove
              </Button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                value={item.institution}
                placeholder="Institution"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    education: resume.education.map((education) =>
                      education.id === item.id
                        ? { ...education, institution: event.target.value }
                        : education
                    ),
                  })
                }
              />
              <Input
                value={item.degree}
                placeholder="Degree"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    education: resume.education.map((education) =>
                      education.id === item.id
                        ? { ...education, degree: event.target.value }
                        : education
                    ),
                  })
                }
              />
              <Input
                value={item.fieldOfStudy}
                placeholder="Field of study"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    education: resume.education.map((education) =>
                      education.id === item.id
                        ? { ...education, fieldOfStudy: event.target.value }
                        : education
                    ),
                  })
                }
              />
              <Input
                value={item.location}
                placeholder="Location"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    education: resume.education.map((education) =>
                      education.id === item.id
                        ? { ...education, location: event.target.value }
                        : education
                    ),
                  })
                }
              />
              <Input
                value={item.startYear}
                placeholder="Start year"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    education: resume.education.map((education) =>
                      education.id === item.id
                        ? { ...education, startYear: event.target.value }
                        : education
                    ),
                  })
                }
              />
              <Input
                value={item.endYear}
                placeholder="End year"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    education: resume.education.map((education) =>
                      education.id === item.id
                        ? { ...education, endYear: event.target.value }
                        : education
                    ),
                  })
                }
              />
            </div>
          </div>
        ))}
      </CardSection>

      <CardSection
        title="Languages"
        description="Add plain language + level pairs."
        icon={LanguagesIcon}
        isOpen={sectionOpen.languages}
        onToggle={() =>
          setSectionOpen((current) => ({ ...current, languages: !current.languages }))
        }
      >
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onChange({
                ...resume,
                languages: [
                  ...resume.languages,
                  {
                    id: crypto.randomUUID(),
                    language: "",
                    level: "",
                  },
                ],
              })
            }
          >
            Add language
          </Button>
        </div>

        {resume.languages.map((item) => (
          <div key={item.id} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-[1fr_1fr_auto]">
            <Input
              value={item.language}
              placeholder="Language"
              onChange={(event) =>
                onChange({
                  ...resume,
                  languages: resume.languages.map((language) =>
                    language.id === item.id
                      ? { ...language, language: event.target.value }
                      : language
                  ),
                })
              }
            />
            <Input
              value={item.level}
              placeholder="Level"
              onChange={(event) =>
                onChange({
                  ...resume,
                  languages: resume.languages.map((language) =>
                    language.id === item.id
                      ? { ...language, level: event.target.value }
                      : language
                  ),
                })
              }
            />
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                onChange({
                  ...resume,
                  languages: resume.languages.filter(
                    (language) => language.id !== item.id
                  ),
                })
              }
            >
              Remove
            </Button>
          </div>
        ))}
      </CardSection>

      <CardSection
        title="Certifications"
        description="Certificate URL is optional, but valid links are shown in Modern Two Column PDF."
        icon={ShieldCheckIcon}
        isOpen={sectionOpen.certifications}
        onToggle={() =>
          setSectionOpen((current) => ({
            ...current,
            certifications: !current.certifications,
          }))
        }
      >
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onChange({
                ...resume,
                certifications: [
                  ...resume.certifications,
                  {
                    id: crypto.randomUUID(),
                    name: "",
                    issuer: "",
                    date: "",
                    credentialUrl: "",
                  },
                ],
              })
            }
          >
            Add certification
          </Button>
        </div>

        {resume.certifications.map((item) => (
          <div key={item.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium text-slate-900">
                {item.name || "Certification"}
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  onChange({
                    ...resume,
                    certifications: resume.certifications.filter(
                      (certification) => certification.id !== item.id
                    ),
                  })
                }
              >
                Remove
              </Button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                value={item.name}
                placeholder="Certification name"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    certifications: resume.certifications.map((certification) =>
                      certification.id === item.id
                        ? { ...certification, name: event.target.value }
                        : certification
                    ),
                  })
                }
              />
              <Input
                value={item.issuer}
                placeholder="Issuer"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    certifications: resume.certifications.map((certification) =>
                      certification.id === item.id
                        ? { ...certification, issuer: event.target.value }
                        : certification
                    ),
                  })
                }
              />
              <Input
                value={item.date}
                placeholder="Date"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    certifications: resume.certifications.map((certification) =>
                      certification.id === item.id
                        ? { ...certification, date: event.target.value }
                        : certification
                    ),
                  })
                }
              />
              <Input
                value={item.credentialUrl}
                placeholder="Certificate URL"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    certifications: resume.certifications.map((certification) =>
                      certification.id === item.id
                        ? {
                            ...certification,
                            credentialUrl: event.target.value,
                          }
                        : certification
                    ),
                  })
                }
              />
            </div>
          </div>
        ))}
      </CardSection>

      <CardSection
        title="Projects"
        description="Projects are optional and shown mainly in Modern Two Column."
        icon={FolderKanbanIcon}
        isOpen={sectionOpen.projects}
        onToggle={() =>
          setSectionOpen((current) => ({ ...current, projects: !current.projects }))
        }
      >
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onChange({
                ...resume,
                projects: [
                  ...resume.projects,
                  {
                    id: crypto.randomUUID(),
                    name: "",
                    role: "",
                    description: "",
                    technologies: [],
                    url: "",
                  },
                ],
              })
            }
          >
            Add project
          </Button>
        </div>

        {resume.projects.map((item) => (
          <div key={item.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium text-slate-900">
                {item.name || "Project"}
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  onChange({
                    ...resume,
                    projects: resume.projects.filter(
                      (project) => project.id !== item.id
                    ),
                  })
                }
              >
                Remove
              </Button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                value={item.name}
                placeholder="Project name"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    projects: resume.projects.map((project) =>
                      project.id === item.id
                        ? { ...project, name: event.target.value }
                        : project
                    ),
                  })
                }
              />
              <Input
                value={item.role}
                placeholder="Role"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    projects: resume.projects.map((project) =>
                      project.id === item.id
                        ? { ...project, role: event.target.value }
                        : project
                    ),
                  })
                }
              />
            </div>
            <textarea
              className={textareaClassName}
              value={item.description}
              placeholder="Project description"
              onChange={(event) =>
                onChange({
                  ...resume,
                  projects: resume.projects.map((project) =>
                    project.id === item.id
                      ? { ...project, description: event.target.value }
                      : project
                  ),
                })
              }
            />
            <Input
              value={projectTechnologyDrafts[item.id] ?? joinCommaSeparated(item.technologies)}
              placeholder="Technologies, comma-separated"
              onChange={(event) => {
                const value = event.target.value;

                setProjectTechnologyDrafts((current) => ({
                  ...current,
                  [item.id]: value,
                }));
              }}
              onBlur={() =>
                onChange({
                  ...resume,
                  projects: resume.projects.map((project) =>
                    project.id === item.id
                      ? {
                          ...project,
                          technologies: splitCommaSeparated(
                            projectTechnologyDrafts[item.id] ?? ""
                          ),
                        }
                      : project
                  ),
                })
              }
            />
            <Input
              value={item.url}
              placeholder="Project URL"
              onChange={(event) =>
                onChange({
                  ...resume,
                  projects: resume.projects.map((project) =>
                    project.id === item.id
                      ? { ...project, url: event.target.value }
                      : project
                  ),
                })
              }
            />
          </div>
        ))}
      </CardSection>
    </div>
  );
}
