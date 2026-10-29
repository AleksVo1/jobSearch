import { NextResponse } from "next/server";
import { z } from "zod";
import { getHrAgentLanguage, hrAgentTranslator } from "@/features/hr-agent/i18n";
import { importLinkedInPublicProfile } from "@/server/connectors/linkedin/public-profile";
import { normalizeLinkedInUrl } from "@/features/hr-agent/linkedin";

export const runtime = "nodejs";
const schema = z.object({ url: z.string().trim().max(500).refine(value => normalizeLinkedInUrl(value) !== null) });
export async function POST(request: Request) {
  const t = hrAgentTranslator(getHrAgentLanguage(new URL(request.url).searchParams.get("language")));
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: t("Вкажіть HTTPS-посилання linkedin.com/in/…") }, { status: 400 });
  return NextResponse.json(await importLinkedInPublicProfile(parsed.data.url));
}
