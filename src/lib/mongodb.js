import "server-only";
import mongoose from "mongoose";
import { getLocalDatabase, shouldUseLocalDatabase } from "@/lib/localDatabase";

const globalForMongo = globalThis;

function getMongoCache() {
  if (!globalForMongo.campusMongoose) {
    globalForMongo.campusMongoose = { connection: null, promise: null };
  }
  return globalForMongo.campusMongoose;
}

async function connectMongo() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured.");

  const cache = getMongoCache();
  if (mongoose.connection.readyState === 1) return cache.connection;

  if (!cache.promise) {
    cache.promise = mongoose.connect(uri, {
      bufferCommands: false,
      dbName: process.env.MONGODB_DB || undefined,
      serverSelectionTimeoutMS: 5000,
    }).catch((error) => {
      cache.promise = null;
      throw error;
    });
  }

  cache.connection = await cache.promise;
  return cache.connection;
}

export default connectMongo;

// Driver APIs use the native MongoDB collection interface on this same connection.
export async function getDatabase() {
  if (process.env.LOCAL_DATA_MODE === "true" && process.env.NODE_ENV === "production") {
    throw new Error("LOCAL_DATA_MODE is for local development. Configure MongoDB before production deployment.");
  }
  if (shouldUseLocalDatabase()) return getLocalDatabase();
  await connectMongo();
  const database = mongoose.connection.db;
  if (!database) throw new Error("MongoDB connection is not ready.");
  return database;
}
