import { z } from "zod";

export const outreachSettingsSchema = z.object({
  subject: z.string().max(160),
  message: z.string().max(4_000),
  resumeText: z.string().max(12_000),
  gmailAccount: z.union([z.email(), z.literal("")]),
}).strict();

export type OutreachSettings = z.infer<typeof outreachSettingsSchema>;
export const emptyOutreachSettings: OutreachSettings = { subject: "", message: "", resumeText: "", gmailAccount: "" };

export function gmailComposeUrl(account: string, recipient: string, subject: string, body: string) {
  const url = new URL(`https://mail.google.com/mail/u/${encodeURIComponent(account)}/`);
  url.searchParams.set("view", "cm");
  url.searchParams.set("fs", "1");
  url.searchParams.set("to", recipient);
  url.searchParams.set("su", subject);
  url.searchParams.set("body", body);
  return url.toString();
}
