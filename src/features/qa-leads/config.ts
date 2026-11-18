import { z } from "zod";
import { MAX_LEAD_QUERIES } from "./search-batches";

export const defaultIcpPrompt = "Знайти компанії, які розробляють сайти, вебзастосунки, мобільні додатки, CRM або інше програмне забезпечення для клієнтів. Потрібен підтверджений зв’язок з Україною: українська команда, засновник або походження. Офіси й клієнти за кордоном прийнятні. Додавати власні сайти компаній з описом послуг і контактами. Не додавати каталоги, медіа, дошки вакансій та статті. Наявність відкритих вакансій не є вимогою.";

export const previousDefaultIcpPrompt = "Find companies with a Ukrainian team, founder, or origin that may be relevant to a job search. Include companies with offices abroad. Prefer their own websites with clear information about their work and contact details. Exclude directories, publishers, job boards, and articles. The target role and industry can be changed in this profile.";

export const defaultLeadQueries = [
  "українська компанія розробка сайтів мобільних додатків CRM послуги контакти -clutch -goodfirms",
  "Ukrainian software development company web mobile apps CRM services contact -clutch -goodfirms",
  "Ukraine founded custom software development agency web apps CRM company website -clutch -goodfirms",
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
