import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const DRIVER_SESSION_COOKIE = "campus-driver-session";
export const ADMIN_SESSION_COOKIE = "campus-admin-session";
const SESSION_DURATION_SECONDS = 8 * 60 * 60;

function getSessionSecret() {
  const configuredSecret = process.env.SESSION_SECRET;
  const secret = configuredSecret?.length >= 32
    ? configuredSecret
    : process.env.NODE_ENV !== "production"
      ? "campus-transport-local-demo-session-secret"
      : configuredSecret;
  if (!secret || secret.length < 32) {
    throw new Error("Set SESSION_SECRET to at least 32 characters before using sessions.");
  }
  return secret;
}

function sign(payload) {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

export function createSession(subjectId) {
  const payload = Buffer.from(JSON.stringify({
    subjectId,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS,
  })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readSession(token) {
  try {
    if (typeof token !== "string") return null;
    const [payload, suppliedSignature] = token.split(".");
    if (!payload || !suppliedSignature) return null;
    const expectedBuffer = Buffer.from(sign(payload));
    const suppliedBuffer = Buffer.from(suppliedSignature);
    if (expectedBuffer.length !== suppliedBuffer.length || !timingSafeEqual(expectedBuffer, suppliedBuffer)) return null;
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof session.subjectId !== "string" || session.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    return session;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/",
  maxAge: SESSION_DURATION_SECONDS,
};
