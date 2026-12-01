import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { verifyPassword } from "@/lib/passwords";
import { ADMIN_SESSION_COOKIE, adminSessionCookieOptions, createAdminSession, getAdminSession } from "@/lib/adminSession";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Admin sign in is required." }, { status: 401 });
  return NextResponse.json({ admin }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid login request." }, { status: 400 });
  }
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password) return NextResponse.json({ error: "Email and password are required." }, { status: 400 });

  try {
    const database = await getDatabase();
    const admins = database.collection("admins");
    await admins.createIndex({ email: 1 }, { unique: true });
    const admin = await admins.findOne({ email, role: "admin", isActive: true });
    if (!admin || !await verifyPassword(password, admin.passwordHash)) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set(ADMIN_SESSION_COOKIE, createAdminSession(admin.id), adminSessionCookieOptions);
    return response;
  } catch (error) {
    if (error.message?.includes("SESSION_SECRET")) {
      return NextResponse.json({ error: "Set SESSION_SECRET in your environment before signing in." }, { status: 503 });
    }
    console.error("Admin sign in failed.", error);
    return NextResponse.json({ error: "Could not sign in. Check the MongoDB connection and try again." }, { status: 503 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", { ...adminSessionCookieOptions, maxAge: 0 });
  return response;
}
