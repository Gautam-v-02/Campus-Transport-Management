import mongoose from "mongoose";
import nextEnv from "@next/env";
import { randomUUID } from "node:crypto";
import { hashPassword } from "../src/lib/passwords.js";
import { getLocalDatabase, shouldUseLocalDatabase } from "../src/lib/localDatabase.js";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const { MONGODB_URI, MONGODB_DB, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
const adminName = process.env.ADMIN_NAME?.trim() || "Campus Transport Admin";
const localMode = shouldUseLocalDatabase();
if (localMode && process.env.NODE_ENV === "production") throw new Error("Local data mode is only for development.");
if (!localMode && !MONGODB_URI) throw new Error("Set MONGODB_URI or enable LOCAL_DATA_MODE in .env.local.");
if (!ADMIN_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ADMIN_EMAIL)) throw new Error("Set a valid ADMIN_EMAIL in .env.local.");
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 14) throw new Error("Set ADMIN_PASSWORD to a unique password with at least 14 characters.");

try {
  let database;
  if (localMode) {
    database = await getLocalDatabase();
    console.log("Using local file storage; no MongoDB connection is needed.");
  } else {
    await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB || undefined, serverSelectionTimeoutMS: 5000 });
    database = mongoose.connection.db;
  }
  const admins = database.collection("admins");
  await admins.createIndex({ id: 1 }, { unique: true });
  await admins.createIndex({ email: 1 }, { unique: true });
  const email = ADMIN_EMAIL.trim().toLowerCase();
  if (await admins.findOne({ email })) throw new Error("An admin account with this email already exists. No changes were made.");
  await admins.insertOne({
    id: randomUUID(),
    name: adminName,
    email,
    passwordHash: await hashPassword(ADMIN_PASSWORD),
    role: "admin",
    isActive: true,
    createdAt: new Date(),
  });
  console.log("Created the initial admin account.");
} finally {
  if (mongoose.connection.readyState) await mongoose.disconnect();
}
