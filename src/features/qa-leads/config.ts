import { z } from "zod";
import { MAX_LEAD_QUERIES } from "./search-batches";

export const defaultIcpPrompt = "Find Ukrainian or Ukrainian-led web, mobile, CRM and SaaS development studios and digital product agencies, including teams with offices in the EU or US. Prefer small and medium studios building client products. Exclude directories, publishers, marketplaces and businesses primarily selling QA outsourcing. Do not infer whether a studio has an internal QA team.";

export const defaultLeadQueries = [
  "українська веб студія розробка сайтів портфоліо контакти -clutch -goodfirms",
  "Ukraine mobile app development studio portfolio contact -clutch -goodfirms",
  "Ukrainian founded software agency EU CRM SaaS development -clutch -goodfirms",
];

export const leadConfigSchema = z.object({
  icpPrompt: z.string().trim().min(20).max(1800),
  queries: z.array(z.string().trim().min(8).max(180)).min(1).max(MAX_LEAD_QUERIES),
}).strict();

export const leadDraftSchema = z.object({
  icpPrompt: z.string().max(1800),
  queries: z.array(z.string().max(180)).max(MAX_LEAD_QUERIES),
}).strict();

export type LeadConfig = z.infer<typeof leadConfigSchema>;
