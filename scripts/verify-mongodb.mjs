import mongoose from "mongoose";
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const { MONGODB_URI, MONGODB_DB, LOCAL_DATA_MODE, SESSION_SECRET } = process.env;
const looksLikePlaceholder = typeof MONGODB_URI !== "string"
  || !MONGODB_URI
  || /<[^>]+>|cluster\.mongodb\.net/i.test(MONGODB_URI);

try {
  if (LOCAL_DATA_MODE === "true") {
    throw new Error("Set LOCAL_DATA_MODE=false to verify the MongoDB deployment connection.");
  }
  if (looksLikePlaceholder) {
    throw new Error("Set MONGODB_URI to a real MongoDB connection string before verification.");
  }
  if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
    throw new Error("Set SESSION_SECRET to a random value with at least 32 characters.");
  }

  await mongoose.connect(MONGODB_URI, {
    dbName: MONGODB_DB || undefined,
    bufferCommands: false,
    serverSelectionTimeoutMS: 10000,
  });

  const database = mongoose.connection.db;
  await database.command({ ping: 1 });

  const admins = database.collection("admins");
  const activeAdmin = await admins.findOne({ role: "admin", isActive: true }, { projection: { _id: 1 } });
  if (!activeAdmin) {
    throw new Error("No active admin account exists in this MongoDB database. Run npm run seed:admin once.");
  }

  const indexes = await admins.indexes();
  const hasUniqueEmailIndex = indexes.some((index) => index.unique && index.key?.email === 1);
  const hasUniqueIdIndex = indexes.some((index) => index.unique && index.key?.id === 1);
  if (!hasUniqueEmailIndex || !hasUniqueIdIndex) {
    throw new Error("Admin indexes are missing. Run npm run seed:admin to initialize the admin collection.");
  }

  console.log("MongoDB connection: OK");
  console.log("Active admin account: OK");
  console.log("Unique admin indexes: OK");
} catch (error) {
  console.error(error.message || "MongoDB verification failed.");
  const configurationIssue = error.message?.startsWith("Set ");
  const accountIssue = error.message?.startsWith("No active admin") || error.message?.startsWith("Admin indexes");
  if (!configurationIssue && !accountIssue) {
    console.error("Check the MongoDB URI, database name, Atlas network access, and database user permissions.");
  }
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState) await mongoose.disconnect();
}
