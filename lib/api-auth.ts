import type { NextRequest } from "next/server";

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export function isPasswordConfigured() {
  return Boolean(process.env.MILK_APP_PASSWORD);
}

export function verifyDashboardPassword(request: NextRequest) {
  const expected = process.env.MILK_APP_PASSWORD;
  const provided = request.headers.get("x-milk-password");

  if (!expected) {
    return { ok: false, status: 503, message: "Set MILK_APP_PASSWORD before using the dashboard online." };
  }

  if (provided !== expected) {
    return { ok: false, status: 401, message: "Wrong dashboard password." };
  }

  return { ok: true, status: 200, message: "OK" };
}

export function dateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}
