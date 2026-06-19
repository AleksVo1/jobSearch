import type { ComponentType, ReactNode } from "react";

import {
  BriefcaseBusinessIcon,
  GraduationCapIcon,
  ListChecksIcon,
  ScrollTextIcon,
  UserRoundIcon,
} from "lucide-react";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const textareaClassName =
  "flex min-h-28 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function CardSection({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <Card className="border-none bg-white/80 ring-1 ring-slate-200/80">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base text-slate-900">
          <Icon className="size-4 text-amber-700" />
          <span>{title}</span>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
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

export function ResumeBuilderEditorPanel({
  resume,
  validationMessages,
  onChange,
}: {
  resume: ResumeBuilderData;
  validationMessages: string[];
  onChange: (next: ResumeBuilderData) => void;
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
            Core ATS sections are editable now. Import, AI actions, preview rendering, and export will reuse the same structured data.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{populatedCoreSections}/5 core sections started</Badge>
            <Badge variant="secondary">Autosave enabled</Badge>
            <Badge variant="secondary">Single-column ATS template only</Badge>
          </div>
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
        </CardContent>
      </Card>

      <CardSection
        title="Personal Information"
        description="Keep direct contact fields plain and machine-readable."
        icon={UserRoundIcon}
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
      </CardSection>

      <CardSection
        title="Professional Summary"
        description="Keep it focused on actual QA responsibilities, domains, and tools."
        icon={ScrollTextIcon}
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
        description="Use grouped skills as plain text lists without ratings or graphics."
        icon={ListChecksIcon}
      >
        <div className="grid gap-3 md:grid-cols-2">
          {(
            [
              ["testing", "Testing"],
              ["tools", "Tools"],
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
                value={joinCommaSeparated(resume.skills[key])}
                placeholder="Comma-separated values"
                onChange={(event) =>
                  onChange({
                    ...resume,
                    skills: {
                      ...resume.skills,
                      [key]: splitCommaSeparated(event.target.value),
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
        description="Describe roles with dates, responsibilities, and tools actually used."
        icon={BriefcaseBusinessIcon}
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

        {resume.workExperience.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-600">
            Add at least one experience block for ATS-required structure.
          </div>
        ) : null}

        {resume.workExperience.map((item) => (
          <div key={item.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium text-slate-900">
                {item.position || "New experience"}
              </div>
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
              value={item.bullets.join("\n")}
              placeholder={"One bullet per line\nValidated API responses and status codes with Postman\nCreated test cases and bug reports"}
              onChange={(event) =>
                onChange({
                  ...resume,
                  workExperience: resume.workExperience.map((experience) =>
                    experience.id === item.id
                      ? {
                          ...experience,
                          bullets: event.target.value
                            .split("\n")
                            .map((line) => line.trim())
                            .filter(Boolean),
                        }
                      : experience
                  ),
                })
              }
            />
            <textarea
              className={textareaClassName}
              value={joinCommaSeparated(item.technologies)}
              placeholder="Technologies used, comma-separated"
              onChange={(event) =>
                onChange({
                  ...resume,
                  workExperience: resume.workExperience.map((experience) =>
                    experience.id === item.id
                      ? {
                          ...experience,
                          technologies: splitCommaSeparated(event.target.value),
                        }
                      : experience
                  ),
                })
              }
            />
          </div>
        ))}
      </CardSection>

      <CardSection
        title="Education"
        description="Use clean institution and year fields for ATS readability."
        icon={GraduationCapIcon}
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

        {resume.education.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-600">
            Add education for the minimum ATS section set.
          </div>
        ) : null}

        {resume.education.map((item) => (
          <div key={item.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium text-slate-900">
                {item.institution || "New education"}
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
    </div>
  );
}
