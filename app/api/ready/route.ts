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
    customerIds?: string[];
    monthFilter?: string;
  };

  const customerIds = Array.from(new Set((body.customerIds ?? []).filter(Boolean)));
  const existing = await prisma.readyCustomer.findMany({
    where: { customerId: { in: customerIds } },
    select: { customerId: true }
  });
  const existingIds = new Set(existing.map((item) => item.customerId));
  const newCustomerIds = customerIds.filter((customerId) => !existingIds.has(customerId));

  await prisma.$transaction([
    ...newCustomerIds.map((customerId) =>
      prisma.readyCustomer.create({
        data: { customerId }
      })
    ),
    prisma.appSetting.upsert({
      where: { key: "ready_month_filter" },
      create: { key: "ready_month_filter", value: body.monthFilter || "all" },
      update: { value: body.monthFilter || "all" }
    })
  ]);

  const readyCustomers = await prisma.readyCustomer.findMany({ orderBy: { createdAt: "asc" } });

  return NextResponse.json({
    ok: true,
    added: newCustomerIds.length,
    ready_customer_ids: readyCustomers.map((readyCustomer) => readyCustomer.customerId),
    ready_month_filter: body.monthFilter || "all"
  });
}
