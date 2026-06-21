import { z } from "zod";

import {
  resumeBuilderDensities,
  resumeBuilderDocumentStatuses,
  resumeBuilderExportFormats,
  resumeBuilderImportStatuses,
  resumeBuilderTemplateIds,
  resumeBuilderVersionSources,
} from "@/features/resume-builder/types";

const nonEmptyString = z.string().trim().max(200).default("");

export const resumeBuilderPersonalInfoSchema = z.object({
  firstName: nonEmptyString,
  lastName: nonEmptyString,
  jobTitle: nonEmptyString,
  email: z.string().trim().max(200).default(""),
  phone: z.string().trim().max(100).default(""),
  location: z.string().trim().max(200).default(""),
  linkedin: z.string().trim().max(300).default(""),
  github: z.string().trim().max(300).default(""),
  portfolio: z.string().trim().max(300).default(""),
  photoUrl: z
    .string()
    .trim()
    .max(1_500_000)
    .refine(
      (value) =>
        !value ||
        value.startsWith("https://") ||
        value.startsWith("http://") ||
        value.startsWith("data:image/"),
      "Photo URL must start with http://, https://, or data:image/"
    )
    .default(""),
});

export const resumeBuilderLayoutSettingsSchema = z.object({
  density: z.enum(resumeBuilderDensities).default("comfortable"),
  showPhotoInPdf: z.boolean().default(false),
});

export const resumeBuilderSkillsSchema = z.object({
  testing: z.array(z.string().trim().min(1).max(120)).default([]),
  tools: z.array(z.string().trim().min(1).max(120)).default([]),
  web: z.array(z.string().trim().min(1).max(120)).default([]),
  databases: z.array(z.string().trim().min(1).max(120)).default([]),
  automation: z.array(z.string().trim().min(1).max(120)).default([]),
  mobile: z.array(z.string().trim().min(1).max(120)).default([]),
  processes: z.array(z.string().trim().min(1).max(120)).default([]),
  other: z.array(z.string().trim().min(1).max(120)).default([]),
});

export const resumeBuilderExperienceItemSchema = z.object({
  id: z.string().trim().min(1).max(100),
  company: z.string().trim().max(200).default(""),
  position: z.string().trim().max(200).default(""),
  location: z.string().trim().max(200).default(""),
  startDate: z.string().trim().max(50).default(""),
  endDate: z.string().trim().max(50).default(""),
  isCurrent: z.boolean().default(false),
  bullets: z.array(z.string().trim().min(1).max(500)).default([]),
  technologies: z.array(z.string().trim().min(1).max(120)).default([]),
});

export const resumeBuilderEducationItemSchema = z.object({
  id: z.string().trim().min(1).max(100),
  institution: z.string().trim().max(200).default(""),
  degree: z.string().trim().max(200).default(""),
  fieldOfStudy: z.string().trim().max(200).default(""),
  startYear: z.string().trim().max(20).default(""),
  endYear: z.string().trim().max(20).default(""),
  location: z.string().trim().max(200).default(""),
});

export const resumeBuilderLanguageItemSchema = z.object({
  id: z.string().trim().min(1).max(100),
  language: z.string().trim().max(100).default(""),
  level: z.string().trim().max(100).default(""),
});

const resumeBuilderCredentialUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) =>
      !value ||
      value.startsWith("https://") ||
      value.startsWith("http://"),
    "Certificate URL must start with http:// or https://"
  )
  .default("");

export const resumeBuilderCertificationItemSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().max(200).default(""),
  issuer: z.string().trim().max(200).default(""),
  date: z.string().trim().max(50).default(""),
  credentialUrl: resumeBuilderCredentialUrlSchema,
});

export const resumeBuilderCertificationItemImportSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().max(200).default(""),
  issuer: z.string().trim().max(200).default(""),
  date: z.string().trim().max(50).default(""),
  credentialUrl: resumeBuilderCredentialUrlSchema,
  url: z.string().trim().max(500).default(""),
});

export const resumeBuilderProjectItemSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().max(200).default(""),
  role: z.string().trim().max(200).default(""),
  description: z.string().trim().max(2000).default(""),
  technologies: z.array(z.string().trim().min(1).max(120)).default([]),
  url: z.string().trim().max(300).default(""),
});

export const resumeBuilderDataSchema = z.object({
  personalInfo: resumeBuilderPersonalInfoSchema,
  layout: resumeBuilderLayoutSettingsSchema.default({
    density: "comfortable",
    showPhotoInPdf: false,
  }),
  summary: z.string().trim().max(3000).default(""),
  skills: resumeBuilderSkillsSchema,
  workExperience: z.array(resumeBuilderExperienceItemSchema).default([]),
  education: z.array(resumeBuilderEducationItemSchema).default([]),
  languages: z.array(resumeBuilderLanguageItemSchema).default([]),
  certifications: z.array(resumeBuilderCertificationItemSchema).default([]),
  projects: z.array(resumeBuilderProjectItemSchema).default([]),
});

export const resumeBuilderImportParseDataSchema = z.object({
  personalInfo: resumeBuilderPersonalInfoSchema,
  layout: resumeBuilderLayoutSettingsSchema.default({
    density: "comfortable",
    showPhotoInPdf: false,
  }),
  summary: z.string().trim().max(3000).default(""),
  skills: resumeBuilderSkillsSchema,
  workExperience: z.array(resumeBuilderExperienceItemSchema).default([]),
  education: z.array(resumeBuilderEducationItemSchema).default([]),
  languages: z.array(resumeBuilderLanguageItemSchema).default([]),
  certifications: z.array(resumeBuilderCertificationItemImportSchema).default([]),
  projects: z.array(resumeBuilderProjectItemSchema).default([]),
});

export function normalizeResumeBuilderData(
  data: z.infer<typeof resumeBuilderImportParseDataSchema>
) {
  return resumeBuilderDataSchema.parse({
    ...data,
    certifications: data.certifications.map(({ url, credentialUrl, ...rest }) => ({
      ...rest,
      credentialUrl: credentialUrl || url || "",
    })),
  });
}

export const resumeBuilderDocumentSummarySchema = z.object({
  id: z.string().uuid(),
  ownerKey: z.string().trim().min(1),
  title: z.string().trim().min(1).max(200),
  targetRole: z.string().trim().max(200).nullable(),
  status: z.enum(resumeBuilderDocumentStatuses),
  templateId: z.string().trim().min(1).max(100),
  atsScore: z.number().int().min(0).max(100).nullable(),
  activeVersionId: z.string().uuid().nullable(),
  lastAtsCheckId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const resumeBuilderVersionRecordSchema = z.object({
  id: z.string().uuid(),
  documentId: z.string().uuid(),
  ownerKey: z.string().trim().min(1),
  versionName: z.string().trim().min(1).max(200),
  data: resumeBuilderDataSchema,
  source: z.enum(resumeBuilderVersionSources),
  vacancyId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const resumeBuilderDocumentRecordSchema = z.object({
  document: resumeBuilderDocumentSummarySchema,
  activeVersion: resumeBuilderVersionRecordSchema.nullable(),
});

export const resumeBuilderImportRecordSchema = z.object({
  id: z.string().uuid(),
  ownerKey: z.string().trim().min(1),
  documentId: z.string().uuid().nullable(),
  fileName: z.string().trim().min(1).max(200),
  fileUrl: z.string().url(),
  fileSizeBytes: z.number().int().nonnegative(),
  extractedText: z.string(),
  parsedJson: resumeBuilderDataSchema.nullable(),
  status: z.enum(resumeBuilderImportStatuses),
  errorMessage: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const resumeBuilderExportRecordSchema = z.object({
  id: z.string().uuid(),
  ownerKey: z.string().trim().min(1),
  documentId: z.string().uuid(),
  versionId: z.string().uuid(),
  fileUrl: z.string().url(),
  fileName: z.string().trim().min(1).max(200),
  fileSizeBytes: z.number().int().nonnegative(),
  format: z.enum(resumeBuilderExportFormats),
  atsScore: z.number().int().min(0).max(100).nullable(),
  inputHash: z.string().trim().min(1).max(128),
  createdAt: z.string().datetime(),
});

export const resumeBuilderTemplateIdSchema = z.enum(resumeBuilderTemplateIds);
