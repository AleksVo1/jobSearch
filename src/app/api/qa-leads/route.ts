import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { companyLeadStatuses, deleteCompanyLead, listCompanyLeads, updateCompanyLeadStatus } from "@/server/services/company-lead-service";
import { COMPANY_LEAD_PAGE_SIZE } from "@/features/qa-leads/lead-pagination";
import { hasQaLeadsAccess, QA_LEADS_ACCESS_COOKIE } from "@/lib/auth/qa-leads-access";
import { getCurrentIdentity } from "@/lib/auth/identity";

const updateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(companyLeadStatuses),
});

async function ownerKey(request: NextRequest) {
  if (!hasQaLeadsAccess(request.cookies.get(QA_LEADS_ACCESS_COOKIE)?.value)) return null;
  const identity = await getCurrentIdentity();
  return identity.authenticated ? identity.ownerKey : null;
}

export async function GET(request: NextRequest) {
  const owner = await ownerKey(request);
  if (!owner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const page = z.coerce.number().int().min(1).max(10_000).safeParse(request.nextUrl.searchParams.get("page") ?? "1");
  if (!page.success) return NextResponse.json({ error: "Invalid page." }, { status: 400 });
  try {
    return NextResponse.json({ ...await listCompanyLeads(owner, page.data), page: page.data, pageSize: COMPANY_LEAD_PAGE_SIZE });
  } catch {
    return NextResponse.json({ error: "Не вдалося завантажити ліди." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const owner = await ownerKey(request);
  if (!owner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Некоректні дані." }, { status: 400 });
  try {
    const company = await updateCompanyLeadStatus(parsed.data.id, parsed.data.status, owner);
    if (!company) return NextResponse.json({ error: "Лід не знайдено." }, { status: 404 });
    return NextResponse.json({ company });
  } catch {
    return NextResponse.json({ error: "Не вдалося оновити статус." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const owner = await ownerKey(request);
  if (!owner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = z.string().uuid().safeParse(request.nextUrl.searchParams.get("id"));
  if (!parsed.success) return NextResponse.json({ error: "Некоректний ID." }, { status: 400 });
  try {
    if (!await deleteCompanyLead(parsed.data, owner)) return NextResponse.json({ error: "Лід не знайдено." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Не вдалося видалити компанію." }, { status: 500 });
  }
}
