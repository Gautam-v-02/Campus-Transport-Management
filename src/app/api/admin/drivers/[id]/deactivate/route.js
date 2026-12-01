import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { getAdminSession } from "@/lib/adminSession";
import { getDriversCollection } from "@/lib/driverStore";

export const runtime = "nodejs";

export async function PATCH(_request, { params }) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Admin sign in is required." }, { status: 401 });
  const { id } = await params;
  try {
    const database = await getDatabase();
    const drivers = await getDriversCollection(database);
    const now = new Date();
    const result = await drivers.updateOne(
      { id, role: "driver", status: "approved" },
      { $set: { status: "deactivated", isActive: false, deactivatedBy: admin.id, deactivatedAt: now, updatedAt: now } },
    );
    if (!result.matchedCount) return NextResponse.json({ error: "Only approved drivers can be deactivated." }, { status: 409 });
    return NextResponse.json({ ok: true, status: "deactivated" });
  } catch (error) {
    console.error("Driver deactivation failed.", error);
    return NextResponse.json({ error: "Could not deactivate this driver." }, { status: 503 });
  }
}
