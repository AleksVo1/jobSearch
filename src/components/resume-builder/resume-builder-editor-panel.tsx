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
  Trash2Icon,
  UserRoundIcon,
} from "lucide-react";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { getVacancyKeywordSkillGroup, hasResumeSkill } from "@/features/resume-builder/vacancy-keywords";
import { ListEditor } from "./list-editor";
import { BulletAiEditor } from "./bullet-ai-editor";
import { hasQuantifiedEvidence, startsWithActionVerb } from "@/features/ats/qa-keywords";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/components/providers/language-provider";

const textareaClassName =
  "flex min-h-14 w-full min-w-0 max-w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function bulletHints(bullet: string) {
  const words = bullet.match(/[\p{L}\p{N}][\p{L}\p{N}+.#/-]*/gu)?.length ?? 0;
  const actionVerb = startsWithActionVerb(bullet);
  const metric = hasQuantifiedEvidence(bullet);
  const weakPhrase = /was responsible for|helped to|assisted with|worked on|participated in|відповідав за|брав участь у|займався тестуванням|допомагав у/i.test(bullet);
  return { words, actionVerb, metric, weakPhrase };
}

function CardSection({
  id,
  title,
  description,
  icon: Icon,
  isOpen,
  onToggle,
  children,
}: {
  id?: string;
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  isOpen?: boolean;
  onToggle?: () => void;
  children: ReactNode;
}) {
  return (
    <Card id={id} role="region" aria-label={title} tabIndex={-1}
      className="scroll-mt-16 bg-card wrap-anywhere max-sm:rounded-[18px] max-sm:[--card-spacing:--spacing(3)] sm:scroll-mt-64">
      <CardHeader>
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Icon className="size-4 shrink-0 text-primary" />
              <span>{title}</span>
            </CardTitle>
            <CardDescription className="max-sm:mt-1 max-sm:text-xs max-sm:leading-snug">{description}</CardDescription>
          </div>
          {onToggle ? (
            <Button type="button" variant="ghost" size="icon-sm" className="max-sm:size-11" aria-label={title} aria-expanded={isOpen} onClick={onToggle}>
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

export function ResumeBuilderEditorPanel({
  resume,
  documentId,
  validationMessages,
  vacancyKeywords,
  onAddVacancyKeyword,
  onChange,
}: {
  documentId: string;
  resume: ResumeBuilderData;
  validationMessages: string[];
  vacancyKeywords: string[];
  onAddVacancyKeyword: (keyword: string) => void;
  onChange: (next: ResumeBuilderData) => void;
}) {
  const { language, t } = useLanguage();
  const label = (en: string, uk: string) => language === "uk" ? uk : en;
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [photoMessage, setPhotoMessage] = React.useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = React.useState(false);
  const [checksOpen, setChecksOpen] = React.useState(false);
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
  const [dragOverExperienceId, setDragOverExperienceId] = React.useState<string | null>(null);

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
    <div className="flex min-w-0 flex-col gap-2.5 wrap-anywhere sm:gap-4">
      {validationMessages.length > 0 ? (
        <div data-native-i18n className="rounded-xl border border-warning-foreground/25 bg-warning px-3 text-sm text-warning-foreground sm:px-4 sm:py-3">
          <p className="hidden font-medium sm:block">{label("Builder checks", "Перевірка резюме")}</p>
          <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-medium sm:hidden"
            aria-expanded={checksOpen} aria-controls="resume-checks" onClick={() => setChecksOpen(open => !open)}>
            {label("Items to check", "Що варто перевірити")} ({validationMessages.length})
            <ChevronDownIcon className={checksOpen ? "size-4 rotate-180" : "size-4"} />
          </button>
          <ul id="resume-checks" className={`mt-2 list-disc pl-5 max-sm:pb-3 ${checksOpen ? "" : "max-sm:hidden"}`}>
            {validationMessages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {vacancyKeywords.length > 0 ? (
        <Card className="border-info-foreground/25 bg-info">
          <CardHeader>
            <CardTitle className="text-base text-foreground">{t("Vacancy keywords to verify")}</CardTitle>
            <CardDescription>
              {t("Add a keyword only when it reflects your real experience. The suggested Skills group is selected automatically.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {vacancyKeywords.map((keyword) => {
              const group = getVacancyKeywordSkillGroup(keyword);
              const alreadyAdded = hasResumeSkill(resume.skills, keyword);

              return (
                <Button
                  key={keyword}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-auto min-h-9 max-w-full whitespace-normal [overflow-wrap:anywhere]"
                  disabled={alreadyAdded}
                  onClick={() => onAddVacancyKeyword(keyword)}
                >
                  {alreadyAdded
                    ? `${keyword} ${t("already added")}`
                    : `${t("Add")} ${keyword} ${t("to")} ${t(group)}`}
                </Button>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      <CardSection
        id="resume-section-personal-info"
        title={label("Personal Information", "Особиста інформація")}
        description={label("Contact details and the role shown on your resume.", "Контактні дані й бажана роль у вашому резюме.")}
        icon={UserRoundIcon}
        isOpen={sectionOpen.personal}
        onToggle={() =>
          setSectionOpen((current) => ({ ...current, personal: !current.personal }))
        }
      >
        <div data-native-i18n className="grid min-w-0 grid-cols-1 gap-3 max-sm:grid-cols-2 max-sm:gap-2 max-sm:[&>input]:col-span-2 md:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-xs font-semibold sm:contents">
            <span className="sm:hidden">{label("First name", "Ім’я")}</span>
            <Input className="font-normal max-sm:bg-muted max-sm:px-2"
              value={resume.personalInfo.firstName}
              placeholder={label("First name", "Ім’я")}
              aria-label={label("First name", "Ім’я")}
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
          </label>
          <label className="grid min-w-0 gap-1 text-xs font-semibold sm:contents">
            <span className="sm:hidden">{label("Last name", "Прізвище")}</span>
            <Input className="font-normal max-sm:bg-muted max-sm:px-2"
              value={resume.personalInfo.lastName}
              placeholder={label("Last name", "Прізвище")}
              aria-label={label("Last name", "Прізвище")}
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
          </label>
          <label className="max-sm:col-span-2 grid min-w-0 gap-1 text-xs font-semibold sm:contents">
            <span className="sm:hidden">{label("Target role", "Бажана посада")}</span>
            <Input className="font-normal max-sm:bg-muted max-sm:px-2"
              value={resume.personalInfo.jobTitle}
              placeholder={label("Job title", "Посада")}
              aria-label={label("Target role", "Бажана посада")}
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
          </label>
          <Input
            value={resume.personalInfo.location}
            placeholder={label("Location", "Місце перебування")}
            aria-label={label("Location", "Місце перебування")}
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
            placeholder={label("Email", "Електронна пошта")}
            aria-label={label("Email", "Електронна пошта")}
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
            placeholder={label("Phone", "Телефон")}
            aria-label={label("Phone", "Телефон")}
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
            placeholder={label("LinkedIn URL", "Посилання на LinkedIn")}
            aria-label={label("LinkedIn URL", "Посилання на LinkedIn")}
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
            placeholder={label("GitHub URL", "Посилання на GitHub")}
            aria-label={label("GitHub URL", "Посилання на GitHub")}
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
          data-native-i18n
          value={resume.personalInfo.portfolio}
          placeholder={label("Portfolio URL", "Посилання на портфоліо")}
          aria-label={label("Portfolio URL", "Посилання на портфоліо")}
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

        <div data-native-i18n className="min-w-0 rounded-xl border border-border bg-muted p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">{label("Photo in PDF", "Фото в PDF")}</p>
              <p className="text-sm text-muted-foreground">
                {label("JPG, PNG, or WebP. Max 1 MB. Recommended 1:1 ratio, 400x400 px.", "JPG, PNG або WebP. До 1 МБ. Рекомендований розмір: 400 × 400 пікселів.")}
              </p>
            </div>
            <label className="flex min-w-0 max-w-full items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm">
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
              <span>{label("Show photo in PDF", "Показувати фото в PDF")}</span>
            </label>
          </div>

          <div className="mt-4 flex min-w-0 flex-col gap-3 md:flex-row md:items-end">
            <label className="min-w-0 max-w-full flex-1">
              <span className="mb-2 block text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                {label("Upload photo", "Завантажити фото")}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="block w-full min-w-0 max-w-full overflow-hidden rounded-lg border border-input bg-background px-2.5 py-2 text-sm text-foreground file:mr-2 file:max-w-full file:rounded-md file:border-0 file:bg-secondary file:px-2 file:py-1.5 file:text-sm file:font-medium file:text-secondary-foreground"
              />
            </label>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handlePhotoUpload()}
              disabled={isUploadingPhoto}
            >
              <ImageUpIcon data-icon="inline-start" />
              {isUploadingPhoto ? label("Uploading...", "Завантажуємо…") : label("Upload photo", "Завантажити фото")}
            </Button>
          </div>

          {resume.personalInfo.photoUrl ? (
            <div className="mt-4 flex items-center gap-4">
              {/* Blob URLs are already public and small here; avoid Next image host allowlists. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resume.personalInfo.photoUrl}
                alt={label("Resume photo preview", "Попередній перегляд фото для резюме")}
                className="size-20 shrink-0 rounded-full border border-border object-cover"
                width={80}
                height={80}
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{label("Current photo", "Поточне фото")}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {resume.personalInfo.photoUrl}
                </p>
              </div>
            </div>
          ) : null}

          {photoMessage ? (
            <div className="mt-3 rounded-lg bg-card px-3 py-2 text-sm text-foreground ring-1 ring-border">
              {photoMessage}
            </div>
          ) : null}
        </div>
      </CardSection>

      <CardSection
        id="resume-section-summary"
        title="Professional Summary"
        description="Write a short overview of your QA experience, tools, domains, and strongest achievements."
        icon={ScrollTextIcon}
        isOpen={sectionOpen.summary}
        onToggle={() =>
          setSectionOpen((current) => ({ ...current, summary: !current.summary }))
        }
      >
        <textarea
          className={`${textareaClassName} min-h-24`}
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
        id="resume-section-skills"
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
              <span className="text-sm font-medium text-foreground">{label}</span>
              <ListEditor className={textareaClassName} value={resume.skills[key]} placeholder="Comma-separated values"
                onChange={(values) => onChange({ ...resume, skills: { ...resume.skills, [key]: values } })} />
            </label>
          ))}
        </div>
      </CardSection>

      <CardSection
        id="resume-section-work-experience"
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
          className={`space-y-3 rounded-xl border bg-muted p-3 transition ${
              dragOverExperienceId === item.id
                ? "border-ring ring-2 ring-border"
                : "border-border"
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
                  className="shrink-0 cursor-grab rounded-md p-1.5 text-muted-foreground transition hover:bg-card hover:text-foreground active:cursor-grabbing"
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
                  className="flex min-w-0 items-center gap-2 text-left text-sm font-medium text-foreground"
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
                  size="icon-sm"
                  aria-label="Remove experience"
                  title="Remove experience"
                  onClick={() =>
                    onChange({
                      ...resume,
                      workExperience: resume.workExperience.filter(
                        (experience) => experience.id !== item.id
                      ),
                    })
                  }
                ><Trash2Icon className="size-4 text-destructive" /></Button>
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
                <ListEditor className={`${textareaClassName} min-h-36`} value={item.bullets} separator={"\n"} placeholder="One bullet per line"
                  onChange={(bullets) => onChange({ ...resume, workExperience: resume.workExperience.map((experience) => experience.id === item.id ? { ...experience, bullets } : experience) })} />
                {item.bullets.length > 0 ? (
                  <details className="rounded-lg border border-border bg-muted p-2">
                    <summary className="cursor-pointer text-xs font-medium text-muted-foreground">ATS-підказки для пунктів · {item.bullets.length}</summary>
                    {item.bullets.map((bullet, index) => {
                      const hints = bulletHints(bullet);
                      return <details key={`${item.id}-${index}`} className="rounded-md bg-card px-3 py-2 text-sm"><summary className="cursor-pointer font-medium text-foreground">Пункт {index + 1}: {hints.actionVerb && !hints.weakPhrase ? "дієслово знайдено" : "перевірте формулювання"}</summary><div className="mt-2 flex flex-wrap gap-2 text-xs"><Badge variant="outline" className={hints.actionVerb ? "border-border text-success-foreground" : "border-border text-warning-foreground"}>{hints.actionVerb ? "Є дієслово дії" : "Дієслово не розпізнано — перевірте вручну"}</Badge><Badge variant="outline" className={hints.metric ? "border-border text-success-foreground" : "border-border text-warning-foreground"}>{hints.metric ? "Є метрика" : "Метрику не знайдено (додайте лише якщо відома)"}</Badge></div><BulletAiEditor key={JSON.stringify([item.id, index, bullet, item.position, item.company, item.technologies])} documentId={documentId} resume={resume} experienceId={item.id} bulletIndex={index} onApply={(text) => onChange({ ...resume, workExperience: resume.workExperience.map((experience) => experience.id === item.id ? { ...experience, bullets: experience.bullets.map((current, currentIndex) => currentIndex === index ? text : current) } : experience) })} /></details>;
                    })}
                  </details>
                ) : null}
                <ListEditor className={textareaClassName} value={item.technologies} placeholder="Technologies used, comma-separated"
                  onChange={(technologies) => onChange({ ...resume, workExperience: resume.workExperience.map((experience) => experience.id === item.id ? { ...experience, technologies } : experience) })} />
              </>
            )}
          </div>
        ))}
      </CardSection>

      <CardSection
        id="resume-section-education"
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
          <div key={item.id} className="space-y-3 rounded-xl border border-border bg-muted p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium text-foreground">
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
        id="resume-section-languages"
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
          <div key={item.id} className="grid gap-3 rounded-xl border border-border bg-muted p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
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
        id="resume-section-certifications"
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
          <div key={item.id} className="space-y-3 rounded-xl border border-border bg-muted p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium text-foreground">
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
        id="resume-section-projects"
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
          <div key={item.id} className="space-y-3 rounded-xl border border-border bg-muted p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium text-foreground">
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
            <ListEditor className={textareaClassName} value={item.technologies} placeholder="Technologies, comma-separated"
              onChange={(technologies) => onChange({ ...resume, projects: resume.projects.map((project) => project.id === item.id ? { ...project, technologies } : project) })} />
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
