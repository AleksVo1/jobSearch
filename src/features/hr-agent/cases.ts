import { z } from "zod";

export const caseCategories = ["bug_prevention", "api_backend", "mobile", "process_leadership", "test_automation"] as const;
export type HrCaseCategory = typeof caseCategories[number];

export const caseInputSchema = z.object({
  title: z.string().trim().min(3).max(160),
  category: z.enum(caseCategories),
  situation: z.string().trim().min(10).max(5000),
  action: z.string().trim().min(10).max(5000),
  result: z.string().trim().min(3).max(3000),
  keywords: z.array(z.string().trim().min(1).max(60)).max(20).transform(values => values.filter((value, index) => values.findIndex(item => item.toLocaleLowerCase() === value.toLocaleLowerCase()) === index)),
}).strict();

export const caseUpdateInputSchema = caseInputSchema.partial().refine(input => Object.keys(input).length > 0, "At least one case field is required.");
export type HrCaseInput = z.infer<typeof caseInputSchema>;
export type HrCaseUpdateInput = z.infer<typeof caseUpdateInputSchema>;
export interface HrUserCase extends HrCaseInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export const CASE_REQUEST_MAX_BYTES = 65_536;
