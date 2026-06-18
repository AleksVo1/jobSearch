import { NextRequest, NextResponse } from "next/server";

import {
  createGreenhouseCompany,
  listGreenhouseCompanies,
} from "@/server/services/greenhouse-company-service";

export async function GET() {
  try {
    const companies = await listGreenhouseCompanies();
    return NextResponse.json({ items: companies });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not load Greenhouse companies.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const company = await createGreenhouseCompany(body);
    return NextResponse.json(company, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not create Greenhouse company.",
      },
      { status: 400 }
    );
  }
}
