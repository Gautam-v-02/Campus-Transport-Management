import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { getAdminSession } from "@/lib/adminSession";
import { getDriversCollection } from "@/lib/driverStore";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Admin sign in is required." }, { status: 401 });
  try {
    const database = await getDatabase();
    const drivers = await getDriversCollection(database);
    const [total, pending, approved, rejected, latest] = await Promise.all([
      drivers.countDocuments({ role: "driver" }),
      drivers.countDocuments({ role: "driver", status: "pending" }),
      drivers.countDocuments({ role: "driver", status: "approved" }),
      drivers.countDocuments({ role: "driver", status: "rejected" }),
      drivers.find({ role: "driver", status: "pending" }, { projection: { _id: 0, passwordHash: 0, phoneNormalized: 0, employeeIdNormalized: 0, licenseNumberNormalized: 0 } }).sort({ createdAt: -1 }).limit(6).toArray(),
    ]);
    return NextResponse.json({ stats: { total, pending, approved, rejected }, latest }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin driver stats lookup failed.", error);
    return NextResponse.json({ error: "Could not load driver statistics." }, { status: 503 });
  }
}
