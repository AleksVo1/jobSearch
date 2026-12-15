import { z } from "zod";

export const universalCaseCategories = [
  "delivery_architecture",
  "problem_solving_quality",
  "performance_optimization",
  "product_data_ux",
  "leadership_process",
  "stakeholder_crisis",
] as const;

export const legacyCaseCategories = [
  "bug_prevention",
  "api_backend",
  "mobile",
  "process_leadership",
  "test_automation",
] as const;

export const caseCategories = [
  ...universalCaseCategories,
  ...legacyCaseCategories,
] as const;

export type HrCaseCategory = typeof caseCategories[number];

export const caseCategoryLabels: Record<HrCaseCategory, [string, string]> = {
  delivery_architecture: ["Архітектура та запуск фіч", "Delivery & Architecture"],
  problem_solving_quality: ["Вирішення проблем і якість", "Problem Solving & Quality"],
  performance_optimization: ["Оптимізація та автоматизація", "Optimization & Automation"],
  product_data_ux: ["Продукт, дані та UX", "Product, Data & UX"],
  leadership_process: ["Лідерство, процеси і менторство", "Leadership & Processes"],
  stakeholder_crisis: ["Стейкхолдери, дедлайни і кризи", "Stakeholders & Crisis"],
  bug_prevention: ["Запобігання помилкам (QA)", "Bug prevention (QA)"],
  api_backend: ["API та бекенд", "API & Backend"],
  mobile: ["Мобільні застосунки", "Mobile applications"],
  process_leadership: ["Процеси та лідерство", "Process & leadership"],
  test_automation: ["Автоматизація та інструменти", "Automation & tools"],
};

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
