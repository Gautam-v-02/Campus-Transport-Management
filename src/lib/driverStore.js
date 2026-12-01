import "server-only";
import { hashPassword } from "@/lib/passwords";
import { drivers as demoDrivers } from "@/data/drivers";

const initialized = new WeakMap();

export async function getDriversCollection(database) {
  if (!initialized.has(database)) {
    initialized.set(database, initializeDrivers(database).catch((error) => {
      initialized.delete(database);
      throw error;
    }));
  }
  await initialized.get(database);
  return database.collection("drivers");
}

async function initializeDrivers(database) {
  const collection = database.collection("drivers");
  await Promise.all([
    collection.createIndex({ id: 1 }, { unique: true }),
    collection.createIndex({ email: 1 }, { unique: true }),
    collection.createIndex({ phoneNormalized: 1 }, { unique: true, partialFilterExpression: { phoneNormalized: { $type: "string" } } }),
    collection.createIndex({ employeeIdNormalized: 1 }, { unique: true, partialFilterExpression: { employeeIdNormalized: { $type: "string" } } }),
    collection.createIndex({ licenseNumberNormalized: 1 }, { unique: true, partialFilterExpression: { licenseNumberNormalized: { $type: "string" } } }),
    collection.createIndex({ status: 1, createdAt: -1 }),
    database.collection("driverDocuments").createIndex({ id: 1 }, { unique: true }),
    database.collection("driverDocuments").createIndex({ ownerId: 1, kind: 1 }),
  ]);

  if (process.env.NODE_ENV === "production" || process.env.ENABLE_DEMO_DRIVERS === "false") return;
  const demoPassword = process.env.DEMO_DRIVER_PASSWORD || "123456";
  const passwordHash = await hashPassword(demoPassword);
  await collection.bulkWrite(demoDrivers.map((driver) => ({
    updateOne: {
      filter: { id: driver.id },
      update: { $setOnInsert: {
        ...driver,
        role: "driver",
        status: "approved",
        isActive: true,
        passwordHash,
        createdAt: new Date("2025-01-01T00:00:00.000Z"),
        verifiedAt: new Date("2025-01-01T00:00:00.000Z"),
        demoAccount: true,
      } },
      upsert: true,
    },
  })), { ordered: false });
}

export function publicDriver(driver) {
  if (!driver) return null;
  const safeDriver = { ...driver };
  for (const key of ["_id", "passwordHash", "phoneNormalized", "employeeIdNormalized", "licenseNumberNormalized", "demoAccount"]) delete safeDriver[key];
  return safeDriver;
}

export function adminDriver(driver) {
  if (!driver) return null;
  const safeDriver = { ...driver };
  for (const key of ["_id", "passwordHash", "phoneNormalized", "employeeIdNormalized", "licenseNumberNormalized"]) delete safeDriver[key];
  return safeDriver;
}
