import { NextResponse } from "next/server";
import { isDatabaseConfigured, isPasswordConfigured } from "@/lib/api-auth";

export async function GET() {
  return NextResponse.json({
    databaseConfigured: isDatabaseConfigured(),
    passwordConfigured: isPasswordConfigured()
  });
}
