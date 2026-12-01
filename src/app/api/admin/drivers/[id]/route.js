import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { getAdminSession } from "@/lib/adminSession";
import { adminDriver, getDriversCollection } from "@/lib/driverStore";

export const runtime = "nodejs";

export async function GET(_request, { params }) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Admin sign in is required." }, { status: 401 });
  const { id } = await params;
  try {
    const database = await getDatabase();
    const drivers = await getDriversCollection(database);
    const driver = await drivers.findOne({ id, role: "driver" });
    if (!driver) return NextResponse.json({ error: "Driver application not found." }, { status: 404 });
    return NextResponse.json({ driver: adminDriver(driver) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin driver detail lookup failed.", error);
    return NextResponse.json({ error: "Could not load driver details." }, { status: 503 });
  }
}

export async function DELETE(_request, { params }) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Admin sign in is required." }, { status: 401 });
  const { id } = await params;

  try {
    const database = await getDatabase();
    const drivers = await getDriversCollection(database);
    const driver = await drivers.findOne({ id, role: "driver" }, { projection: { _id: 0, id: 1 } });
    if (!driver) return NextResponse.json({ error: "Driver account not found." }, { status: 404 });

    const activeTrip = await database.collection("trips").findOne({
      driverId: id,
      status: { $in: ["IN_PROGRESS", "DELAYED"] },
    }, { projection: { _id: 0, id: 1 } });
    if (activeTrip) {
      return NextResponse.json({ error: "End this driver's active trip before deleting the account." }, { status: 409 });
    }

    const result = await drivers.deleteOne({ id, role: "driver" });
    if (!result.deletedCount) return NextResponse.json({ error: "Driver account was already deleted." }, { status: 409 });

    let cleanupWarning = false;
    try {
      const shuttles = database.collection("shuttles");
      const assignedShuttles = await shuttles.find({ driverId: id }, { projection: { _id: 0, id: 1 } }).toArray();
      await Promise.all([
        database.collection("driverDocuments").deleteMany({ ownerId: id }),
        database.collection("activeDriverTrips").deleteMany({ driverId: id }),
        ...assignedShuttles.map((shuttle) => shuttles.updateOne(
          { id: shuttle.id, driverId: id },
          { $set: { status: "AVAILABLE", updatedAt: new Date() }, $unset: { driverId: "" } },
        )),
      ]);
    } catch (error) {
      cleanupWarning = true;
      console.error("Deleted driver cleanup failed.", error);
    }

    return NextResponse.json({ ok: true, cleanupWarning });
  } catch (error) {
    console.error("Admin driver deletion failed.", error);
    return NextResponse.json({ error: "Could not delete this driver." }, { status: 503 });
  }
}
