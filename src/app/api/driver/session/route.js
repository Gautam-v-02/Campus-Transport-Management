import { NextResponse } from "next/server";
import {
  DRIVER_SESSION_COOKIE,
  driverSessionCookieOptions,
  getDriverSession,
} from "@/lib/driverSession";
import { driverLogin } from "@/lib/driverLogin";

export async function GET() {
  const driver = await getDriverSession();
  if (!driver) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  return NextResponse.json({ driver: { id: driver.id, name: driver.name, email: driver.email } });
}

export const POST = driverLogin;

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(DRIVER_SESSION_COOKIE, "", { ...driverSessionCookieOptions, maxAge: 0 });
  return response;
}
