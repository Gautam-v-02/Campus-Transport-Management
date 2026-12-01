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
      { id, role: "driver", status: { $in: ["pending", "rejected"] } },
      { $set: { status: "approved", isActive: true, verifiedBy: admin.id, verifiedAt: now, updatedAt: now }, $unset: { rejectionReason: "", rejectedBy: "", rejectedAt: "" } },
    );
    if (!result.matchedCount) return NextResponse.json({ error: "Only pending or rejected applications can be approved." }, { status: 409 });
    return NextResponse.json({ ok: true, status: "approved", verifiedAt: now });
  } catch (error) {
    console.error("Driver approval failed.", error);
    return NextResponse.json({ error: "Could not approve this driver." }, { status: 503 });
  }
}
