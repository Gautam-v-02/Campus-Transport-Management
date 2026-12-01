import "server-only";
import { cookies } from "next/headers";
import { getDatabase } from "@/lib/mongodb";
import { ADMIN_SESSION_COOKIE, createSession, readSession, sessionCookieOptions } from "@/lib/authTokens";

export { ADMIN_SESSION_COOKIE };
export const adminSessionCookieOptions = sessionCookieOptions;
export const createAdminSession = createSession;

export async function getAdminSession() {
  try {
    const cookieStore = await cookies();
    const session = readSession(cookieStore.get(ADMIN_SESSION_COOKIE)?.value);
    if (!session) return null;
    const database = await getDatabase();
    const admin = await database.collection("admins").findOne({ id: session.subjectId, role: "admin", isActive: true });
    if (!admin) return null;
    return { id: admin.id, name: admin.name, email: admin.email, role: admin.role };
  } catch {
    return null;
  }
}
