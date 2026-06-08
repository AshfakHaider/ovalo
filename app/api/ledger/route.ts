import { NextRequest, NextResponse } from "next/server";
import { dateOnly, isDatabaseConfigured, verifyDashboardPassword } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ message: "Set DATABASE_URL for your online PostgreSQL database." }, { status: 503 });
  }

  const auth = verifyDashboardPassword(request);
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status });
  }

  const [customers, records, payments, readyCustomers, readyMonthFilter] = await Promise.all([
    prisma.customer.findMany({ orderBy: { name: "asc" } }),
    prisma.monthlyRecord.findMany({ orderBy: { month: "desc" } }),
    prisma.payment.findMany({ orderBy: { paymentDate: "desc" } }),
    prisma.readyCustomer.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.appSetting.findUnique({ where: { key: "ready_month_filter" } })
  ]);

  return NextResponse.json({
    customers: customers.map((customer) => ({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
      rate: customer.rate,
      notes: customer.notes,
      created_at: customer.createdAt.toISOString(),
      updated_at: customer.updatedAt.toISOString()
    })),
    records: records.map((record) => ({
      id: record.id,
      customer_id: record.customerId,
      month: dateOnly(record.month),
      litres: record.litres,
      rate: record.rate,
      created_at: record.createdAt.toISOString(),
      updated_at: record.updatedAt.toISOString()
    })),
    payments: payments.map((payment) => ({
      id: payment.id,
      customer_id: payment.customerId,
      payment_date: dateOnly(payment.paymentDate),
      amount: payment.amount,
      note: payment.note,
      created_at: payment.createdAt.toISOString()
    })),
    ready_customer_ids: readyCustomers.map((readyCustomer) => readyCustomer.customerId),
    ready_month_filter: readyMonthFilter?.value ?? "all"
  });
}
