import "server-only";
import { cookies } from "next/headers";
import { getDatabase } from "@/lib/mongodb";
import { getDriversCollection, publicDriver } from "@/lib/driverStore";
import { createSession, DRIVER_SESSION_COOKIE, readSession, sessionCookieOptions } from "@/lib/authTokens";

export { DRIVER_SESSION_COOKIE };
export const driverSessionCookieOptions = sessionCookieOptions;
export const createDriverSession = createSession;

export async function getDriverSession() {
  try {
    const cookieStore = await cookies();
    const session = readSession(cookieStore.get(DRIVER_SESSION_COOKIE)?.value);
    if (!session) return null;
    const database = await getDatabase();
    const collection = await getDriversCollection(database);
    const driver = await collection.findOne({ id: session.subjectId });
    if (!driver || driver.role !== "driver" || driver.status !== "approved" || driver.isActive === false) return null;
    return publicDriver(driver);
  } catch {
    return null;
  }
}
