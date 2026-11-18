import { z } from "zod";
import { MAX_LEAD_QUERIES } from "./search-batches";

export const defaultIcpPrompt = "Find companies with a Ukrainian team, founder, or origin that may be relevant to a job search. Include companies with offices abroad. Prefer their own websites with clear information about their work and contact details. Exclude directories, publishers, job boards, and articles. The target role and industry can be changed in this profile.";

export const defaultLeadQueries = [
  "українська компанія команда кар'єра контакти офіційний сайт -clutch -goodfirms",
  "Ukrainian company careers team contact official website -clutch -goodfirms",
  "Ukraine founded company international office careers contact -clutch -goodfirms",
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
