import { NextResponse } from "next/server";
import { getDriverSession } from "@/lib/driverSession";

export async function GET() {
  const driver = await getDriverSession();
  if (!driver) return NextResponse.json({ error: "An approved driver session is required." }, { status: 401 });
  return NextResponse.json({ driver }, { headers: { "Cache-Control": "no-store" } });
}
