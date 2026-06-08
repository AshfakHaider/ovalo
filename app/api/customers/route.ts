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
    customers: Array<{ name: string; rate: number; phone?: string | null; address?: string | null }>;
  };

  for (const customer of body.customers ?? []) {
    await prisma.customer.upsert({
      where: { name: customer.name },
      create: {
        name: customer.name,
        rate: customer.rate,
        phone: customer.phone || null,
        address: customer.address || null
      },
      update: {
        rate: customer.rate,
        phone: customer.phone || null,
        address: customer.address || null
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
    name: string;
    phone?: string | null;
    address?: string | null;
    rate: number;
    notes?: string | null;
  };

  await prisma.customer.update({
    where: { id: body.id },
    data: {
      name: body.name,
      phone: body.phone || null,
      address: body.address || null,
      rate: body.rate,
      notes: body.notes || null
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

  if (!body.id) {
    return NextResponse.json({ message: "Choose a customer to delete." }, { status: 400 });
  }

  await prisma.customer.delete({
    where: { id: body.id }
  });

  return NextResponse.json({ ok: true });
}
