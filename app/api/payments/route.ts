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
    customerId?: string;
    name?: string;
    paymentDate: string;
    amount: number;
    note?: string | null;
  };

  let customerId = body.customerId;

  if (!customerId && body.name) {
    const customer = await prisma.customer.upsert({
      where: { name: body.name },
      create: { name: body.name, rate: 100 },
      update: {}
    });
    customerId = customer.id;
  }

  if (!customerId) {
    return NextResponse.json({ message: "Choose or enter a customer name." }, { status: 400 });
  }

  await prisma.payment.create({
    data: {
      customerId,
      paymentDate: new Date(body.paymentDate),
      amount: body.amount,
      note: body.note || null
    }
  });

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
    paymentDate: string;
    amount: number;
    note?: string | null;
  };

  await prisma.payment.update({
    where: { id: body.id },
    data: {
      paymentDate: new Date(body.paymentDate),
      amount: body.amount,
      note: body.note || null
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

  await prisma.payment.delete({
    where: { id: body.id }
  });

  return NextResponse.json({ ok: true });
}
