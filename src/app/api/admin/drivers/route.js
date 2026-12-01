import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { getAdminSession } from "@/lib/adminSession";
import { adminDriver, getDriversCollection } from "@/lib/driverStore";

export const runtime = "nodejs";
const allowedStatuses = new Set(["pending", "approved", "rejected"]);

export async function GET(request) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Admin sign in is required." }, { status: 401 });
  const status = new URL(request.url).searchParams.get("status");
  if (!allowedStatuses.has(status)) return NextResponse.json({ error: "Choose pending, approved, or rejected drivers." }, { status: 400 });
  try {
    const database = await getDatabase();
    const drivers = await getDriversCollection(database);
    const filter = status === "approved"
      ? { role: "driver", status: { $in: ["approved", "deactivated"] } }
      : { role: "driver", status };
    const records = await drivers.find(filter, { projection: { _id: 0, passwordHash: 0, phoneNormalized: 0, employeeIdNormalized: 0, licenseNumberNormalized: 0 } }).sort({ createdAt: -1 }).toArray();
    return NextResponse.json({ drivers: records.map(adminDriver) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin driver list failed.", error);
    return NextResponse.json({ error: "Could not load driver applications." }, { status: 503 });
  }
}
