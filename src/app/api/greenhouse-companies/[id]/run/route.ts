import { NextRequest, NextResponse } from "next/server";

import { runGreenhouseSync } from "@/server/cron/run-greenhouse-sync";
import { getGreenhouseCompanyById } from "@/server/services/greenhouse-company-service";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const company = await getGreenhouseCompanyById(id);

    if (!company) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const result = await runGreenhouseSync({
      triggerType: "manual-single",
      boards: [
        {
          token: company.token,
          companyName: company.companyName,
        },
      ],
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not run Greenhouse sync.",
      },
      { status: 500 }
    );
  }
}
