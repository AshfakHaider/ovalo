import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured, verifyDashboardPassword } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ message: "Set DATABASE_URL for your online PostgreSQL database." }, { status: 503 });
  }

  const auth = verifyDashboardPassword(request);
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status });
  }

  const body = (await request.json()) as {
    records: Array<{ customerId?: string; name?: string; month: string; litres: number; rate: number }>;
  };

  for (const record of body.records ?? []) {
    let customerId = record.customerId;

    if (!customerId && record.name) {
      const customer = await prisma.customer.upsert({
        where: { name: record.name },
        create: { name: record.name, rate: record.rate },
        update: { rate: record.rate }
      });
      customerId = customer.id;
    }

    if (!customerId) {
      continue;
    }

    await prisma.monthlyRecord.upsert({
      where: {
        customerId_month: {
          customerId,
          month: new Date(record.month)
        }
      },
      create: {
        customerId,
        month: new Date(record.month),
        litres: record.litres,
        rate: record.rate
      },
      update: {
        litres: record.litres,
        rate: record.rate
      }
    });
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ message: "Set DATABASE_URL for your online PostgreSQL database." }, { status: 503 });
  }

  const auth = verifyDashboardPassword(request);
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status });
  }

  const body = (await request.json()) as {
    id: string;
    month: string;
    litres: number;
    rate: number;
  };

  await prisma.monthlyRecord.update({
    where: { id: body.id },
    data: {
      month: new Date(body.month),
      litres: body.litres,
      rate: body.rate
    }
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ message: "Set DATABASE_URL for your online PostgreSQL database." }, { status: 503 });
  }

  const auth = verifyDashboardPassword(request);
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status });
  }

  const body = (await request.json()) as { id: string };

  await prisma.monthlyRecord.delete({
    where: { id: body.id }
  });

  return NextResponse.json({ ok: true });
}
