import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { companyLeadStatuses, listCompanyLeads, updateCompanyLeadStatus } from "@/server/services/company-lead-service";

const updateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(companyLeadStatuses),
});

export async function GET() {
  try {
    return NextResponse.json({ companies: await listCompanyLeads() });
  } catch {
    return NextResponse.json({ error: "Не вдалося завантажити ліди." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Некоректні дані." }, { status: 400 });
  try {
    const company = await updateCompanyLeadStatus(parsed.data.id, parsed.data.status);
    if (!company) return NextResponse.json({ error: "Лід не знайдено." }, { status: 404 });
    return NextResponse.json({ company });
  } catch {
    return NextResponse.json({ error: "Не вдалося оновити статус." }, { status: 500 });
  }
}
