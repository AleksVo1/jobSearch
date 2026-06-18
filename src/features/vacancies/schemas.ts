import { z } from "zod";

import {
  experienceLevels,
  qaTypes,
  vacancySources,
  workFormats,
} from "@/features/vacancies/types";

export const vacancySourceSchema = z.enum(vacancySources);
export const qaTypeSchema = z.enum(qaTypes);
export const experienceLevelSchema = z.enum(experienceLevels);
export const workFormatSchema = z.enum(workFormats);

export const rawVacancySchema = z.object({
  source: vacancySourceSchema,
  externalId: z.string().trim().min(1).nullable().optional(),
  title: z.string().trim().min(1).nullable().optional(),
  companyName: z.string().trim().min(1).nullable().optional(),
  description: z.string().trim().min(1).nullable().optional(),
  vacancyUrl: z.string().trim().min(1).nullable().optional(),
  originalSourceUrl: z.string().trim().min(1).nullable().optional(),
  location: z.string().trim().min(1).nullable().optional(),
  salaryText: z.string().trim().min(1).nullable().optional(),
  salaryMin: z.number().nonnegative().nullable().optional(),
  salaryMax: z.number().nonnegative().nullable().optional(),
  salaryCurrency: z.string().trim().min(1).nullable().optional(),
  employmentType: z.string().trim().min(1).nullable().optional(),
  publishedAt: z.union([z.string(), z.number(), z.date()]).nullable().optional(),
  technologies: z.array(z.string().trim().min(1)).nullable().optional(),
  payload: z.unknown().optional(),
});
