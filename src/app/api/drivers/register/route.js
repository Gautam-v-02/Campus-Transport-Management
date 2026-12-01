import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { routes } from "@/data/routes";
import { shuttles } from "@/data/shuttles";
import { getDatabase } from "@/lib/mongodb";
import { getDriversCollection } from "@/lib/driverStore";
import { hashPassword } from "@/lib/passwords";

export const runtime = "nodejs";

const MAX_LICENSE_BYTES = 5 * 1024 * 1024;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DOCUMENT_TYPES = new Set([...IMAGE_TYPES, "application/pdf"]);

function textField(form, key) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function isAllowedFile(data, contentType) {
  if (contentType === "application/pdf") return data.subarray(0, 5).toString("ascii") === "%PDF-";
  if (contentType === "image/jpeg") return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (contentType === "image/png") return data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (contentType === "image/webp") return data.subarray(0, 4).toString("ascii") === "RIFF"
    && data.subarray(8, 12).toString("ascii") === "WEBP";
  return false;
}

async function readUpload(file, { required, maxBytes, allowedTypes, label }) {
  if (!file || typeof file === "string" || file.size === 0) {
    if (required) throw new Error(`${label} is required.`);
    return null;
  }
  if (file.size > maxBytes) throw new Error(`${label} must be smaller than ${Math.floor(maxBytes / 1024 / 1024)} MB.`);
  if (!allowedTypes.has(file.type)) throw new Error(`${label} must be a PDF, JPG, PNG, or WebP file.`);
  const data = Buffer.from(await file.arrayBuffer());
  if (!isAllowedFile(data, file.type)) throw new Error(`${label} file content does not match its file type.`);
  return {
    data,
    contentType: file.type,
    filename: file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || label,
    size: data.length,
  };
}

export async function POST(request) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Submit the registration as a multipart form." }, { status: 400 });
  }

  const name = textField(form, "name");
  const email = textField(form, "email").toLowerCase();
  const phone = textField(form, "phone");
  const employeeId = textField(form, "employeeId");
  const licenseNumber = textField(form, "licenseNumber");
  const password = typeof form.get("password") === "string" ? form.get("password") : "";
  const confirmPassword = typeof form.get("confirmPassword") === "string" ? form.get("confirmPassword") : "";
  const phoneNormalized = phone.replace(/\D/g, "");
  const employeeIdNormalized = employeeId.replace(/\s/g, "").toUpperCase();
  const licenseNumberNormalized = licenseNumber.replace(/\s/g, "").toUpperCase();

  if (name.length < 2 || name.length > 100) return NextResponse.json({ error: "Enter a full name between 2 and 100 characters." }, { status: 400 });
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (phoneNormalized.length < 7 || phoneNormalized.length > 15) return NextResponse.json({ error: "Enter a valid mobile number." }, { status: 400 });
  if (employeeIdNormalized.length < 2 || employeeIdNormalized.length > 50) return NextResponse.json({ error: "Enter a valid Employee ID / Driver ID." }, { status: 400 });
  if (licenseNumberNormalized.length < 4 || licenseNumberNormalized.length > 50) return NextResponse.json({ error: "Enter a valid driving licence number." }, { status: 400 });
  if (password.length < 10 || password.length > 200) return NextResponse.json({ error: "Password must be at least 10 characters." }, { status: 400 });
  if (password !== confirmPassword) return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });

  let licenseFile;
  let photoFile;
  try {
    [licenseFile, photoFile] = await Promise.all([
      readUpload(form.get("licenseDocument"), { required: true, maxBytes: MAX_LICENSE_BYTES, allowedTypes: DOCUMENT_TYPES, label: "Driving licence" }),
      readUpload(form.get("profilePhoto"), { required: false, maxBytes: MAX_PHOTO_BYTES, allowedTypes: IMAGE_TYPES, label: "Profile photo" }),
    ]);
  } catch (error) {
    return NextResponse.json({ error: error.message || "The uploaded file is invalid." }, { status: 400 });
  }

  let savedDocumentIds = [];
  try {
    const database = await getDatabase();
    const collection = await getDriversCollection(database);
    const duplicate = await collection.findOne({ $or: [
      { email }, { phoneNormalized }, { employeeIdNormalized }, { licenseNumberNormalized },
    ] }, { projection: { _id: 0, email: 1, phoneNormalized: 1, employeeIdNormalized: 1, licenseNumberNormalized: 1 } });
    if (duplicate) {
      const field = duplicate.email === email ? "email" : duplicate.phoneNormalized === phoneNormalized
        ? "mobile number" : duplicate.employeeIdNormalized === employeeIdNormalized ? "Employee ID" : "licence number";
      return NextResponse.json({ error: `An account with this ${field} already exists.` }, { status: 409 });
    }

    const existingAssignments = await collection.find({}, { projection: { _id: 0, assignedShuttleId: 1 } }).toArray();
    const assignmentCounts = shuttles.map((shuttle) => existingAssignments.filter((driver) => driver.assignedShuttleId === shuttle.id).length);
    const assignmentIndex = assignmentCounts.indexOf(Math.min(...assignmentCounts));
    const fileCollection = database.collection("driverDocuments");
    const id = randomUUID();
    const now = new Date();
    async function saveFile(file, kind) {
      if (!file) return null;
      const documentId = randomUUID();
      const record = { id: documentId, ownerId: id, kind, filename: file.filename, contentType: file.contentType, size: file.size, data: file.data, createdAt: now };
      await fileCollection.insertOne(record);
      savedDocumentIds.push(documentId);
      return { id: documentId, filename: file.filename, contentType: file.contentType, size: file.size };
    }

    const [licenseDocument, profilePhoto] = await Promise.all([
      saveFile(licenseFile, "license"), saveFile(photoFile, "photo"),
    ]);
    const passwordHash = await hashPassword(password);
    await collection.insertOne({
      id, name, email, phone, phoneNormalized, employeeId, employeeIdNormalized,
      licenseNumber, licenseNumberNormalized, passwordHash, profilePhoto, licenseDocument,
      role: "driver", status: "pending", isActive: true,
      assignedShuttleId: shuttles[assignmentIndex].id, assignedRouteId: routes[assignmentIndex % routes.length].id,
      rejectionReason: null, verifiedBy: null, verifiedAt: null, createdAt: now,
    });
    return NextResponse.json({ ok: true, message: "Your registration has been submitted successfully. Please wait for admin verification before logging in." }, { status: 201 });
  } catch (error) {
    if (savedDocumentIds.length) {
      try {
        const database = await getDatabase();
        await database.collection("driverDocuments").deleteMany({ id: { $in: savedDocumentIds } });
      } catch { /* The registration error is the useful response if cleanup is unavailable. */ }
    }
    if (error.code === 11000) {
      const key = error.keyPattern && Object.keys(error.keyPattern)[0];
      const label = key === "email" ? "email" : key === "phoneNormalized" ? "mobile number"
        : key === "employeeIdNormalized" ? "Employee ID" : "licence number";
      return NextResponse.json({ error: `An account with this ${label} already exists.` }, { status: 409 });
    }
    console.error("Driver registration failed.", error);
    return NextResponse.json({ error: "Could not submit the registration. Check the MongoDB connection and try again." }, { status: 503 });
  }
}
