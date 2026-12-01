import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { getAdminSession } from "@/lib/adminSession";
import { getDriversCollection } from "@/lib/driverStore";

export const runtime = "nodejs";

export async function GET(_request, { params }) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Admin sign in is required." }, { status: 401 });
  const { id, kind } = await params;
  if (!new Set(["license", "photo"]).has(kind)) return NextResponse.json({ error: "Document not found." }, { status: 404 });
  try {
    const database = await getDatabase();
    const drivers = await getDriversCollection(database);
    const driver = await drivers.findOne({ id, role: "driver" });
    const metadata = kind === "license" ? driver?.licenseDocument : driver?.profilePhoto;
    if (!metadata?.id) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    const document = await database.collection("driverDocuments").findOne({ id: metadata.id, ownerId: id, kind });
    if (!document?.data) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    const filename = String(document.filename || "document").replace(/[\r\n"\\]/g, "_");
    const data = Buffer.isBuffer(document.data)
      ? document.data
      : Buffer.from(document.data.value?.(true) || document.data.buffer || []);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": document.contentType,
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Driver document lookup failed.", error);
    return NextResponse.json({ error: "Could not load the driver document." }, { status: 503 });
  }
}
