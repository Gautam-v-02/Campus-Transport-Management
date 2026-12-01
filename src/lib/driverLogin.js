import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { getDriversCollection } from "@/lib/driverStore";
import { verifyPassword } from "@/lib/passwords";
import { createDriverSession, DRIVER_SESSION_COOKIE, driverSessionCookieOptions } from "@/lib/driverSession";

export async function driverLogin(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid login request." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) return NextResponse.json({ error: "Email and password are required." }, { status: 400 });

  try {
    const database = await getDatabase();
    const collection = await getDriversCollection(database);
    const driver = await collection.findOne({ email });
    if (!driver || !await verifyPassword(password, driver.passwordHash)) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    if (driver.status === "pending") {
      return NextResponse.json({ error: "Your account is waiting for admin verification." }, { status: 403 });
    }
    if (driver.status === "rejected") {
      const reason = driver.rejectionReason || "No reason was provided.";
      return NextResponse.json({ error: `Your registration was rejected. Reason: ${reason}. Please contact the administrator.` }, { status: 403 });
    }
    if (driver.status === "deactivated" || driver.isActive === false) {
      return NextResponse.json({ error: "Your driver account has been deactivated. Please contact the administrator." }, { status: 403 });
    }
    if (driver.status !== "approved" || driver.role !== "driver") {
      return NextResponse.json({ error: "This driver account is not available for sign in." }, { status: 403 });
    }

    const token = createDriverSession(driver.id);
    const response = NextResponse.json({ driverId: driver.id });
    response.cookies.set(DRIVER_SESSION_COOKIE, token, driverSessionCookieOptions);
    return response;
  } catch (error) {
    if (error.message?.includes("SESSION_SECRET")) {
      return NextResponse.json({ error: "Set SESSION_SECRET in your environment before signing in." }, { status: 503 });
    }
    console.error("Driver sign in failed.", error);
    return NextResponse.json({ error: "Could not sign in. Check the MongoDB connection and try again." }, { status: 503 });
  }
}
