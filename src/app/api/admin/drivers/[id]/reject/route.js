import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { getAdminSession } from "@/lib/adminSession";
import { getDriversCollection } from "@/lib/driverStore";

export const runtime = "nodejs";

export async function PATCH(request, { params }) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Admin sign in is required." }, { status: 401 });
  let body;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "A rejection reason is required." }, { status: 400 });
  }
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (reason.length < 3 || reason.length > 1000) return NextResponse.json({ error: "Enter a rejection reason between 3 and 1,000 characters." }, { status: 400 });
  const { id } = await params;
  try {
    const database = await getDatabase();
    const drivers = await getDriversCollection(database);
    const now = new Date();
    const result = await drivers.updateOne(
      { id, role: "driver", status: "pending" },
      { $set: { status: "rejected", isActive: false, rejectionReason: reason, rejectedBy: admin.id, rejectedAt: now, updatedAt: now } },
    );
    if (!result.matchedCount) return NextResponse.json({ error: "Only pending applications can be rejected." }, { status: 409 });
    return NextResponse.json({ ok: true, status: "rejected", rejectedAt: now });
  } catch (error) {
    console.error("Driver rejection failed.", error);
    return NextResponse.json({ error: "Could not reject this driver." }, { status: 503 });
  }
}
