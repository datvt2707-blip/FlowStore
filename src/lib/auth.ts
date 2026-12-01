import { SignJWT, jwtVerify } from "jose";
import * as crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { isStaffRole, type RoleName } from "@/lib/rbac";

export const SESSION_COOKIE_NAME = "hl_session";
export const ADMIN_PENDING_COOKIE_NAME = "hl_admin_pending";

export type SessionPayload = {
  userId: string;
  username: string;
  email: string;
  fullName: string;
  role: RoleName;
  avatarUrl?: string | null;
};

function getJwtSecret(): Uint8Array {
  const secret =
    process.env["JWT_SECRET"]?.trim() || "huong-ly-pho-co-dev-secret-2026-change-in-production";
  return new TextEncoder().encode(secret);
}

export async function signAdminPendingToken(payload: {
  userId: string;
  email: string;
  fingerprint: string;
}): Promise<string> {
  return new SignJWT({ ...payload, purpose: "admin-otp" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getJwtSecret());
}

export async function verifyAdminPendingToken(token: string): Promise<{
  userId: string;
  email: string;
  fingerprint: string;
} | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      payload["purpose"] !== "admin-otp" ||
      typeof payload["userId"] !== "string" ||
      typeof payload["email"] !== "string" ||
      typeof payload["fingerprint"] !== "string"
    )
      return null;
    return {
      userId: payload["userId"],
      email: payload["email"],
      fingerprint: payload["fingerprint"],
    };
  } catch {
    return null;
  }
}

export function getAdminDeviceFingerprint(req: Request, suppliedDeviceId?: string): string {
  const deviceId = suppliedDeviceId?.trim();
  if (deviceId) return crypto.createHash("sha256").update(deviceId).digest("hex");
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1";
  const ua = req.headers.get("user-agent")?.trim() || "unknown";
  return crypto.createHash("sha256").update(`${ip}|${ua}`).digest("hex");
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

const VALID_ROLES: RoleName[] = [
  "super_admin",
  "admin",
  "manager",
  "sales",
  "warehouse",
  "shipper",
  "customer",
];

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (typeof payload["userId"] !== "string" || typeof payload["role"] !== "string") return null;
    const rawRole = payload["role"] as RoleName;
    const role: RoleName = VALID_ROLES.includes(rawRole) ? rawRole : "customer";
    return {
      userId: payload["userId"],
      username: String(payload["username"] ?? ""),
      email: String(payload["email"] ?? ""),
      fullName: String(payload["fullName"] ?? ""),
      role,
      avatarUrl: typeof payload["avatarUrl"] === "string" ? payload["avatarUrl"] : null,
    };
  } catch {
    return null;
  }
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireStaffSession(): Promise<SessionPayload | null> {
  const session = await getSessionFromCookies();
  if (!session || !isStaffRole(session.role)) return null;
  return session;
}

export async function getRequestIp(): Promise<string> {
  try {
    const h = await headers();
    return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "127.0.0.1";
  } catch {
    return "127.0.0.1";
  }
}

export function isHttpsRequest(req?: Request): boolean {
  if (!req) return process.env.NODE_ENV === "production";
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (proto === "https") return true;
  if (req.url.startsWith("https://")) return true;
  return false;
}

export function sessionCookieOptions(req?: Request) {
  const https = isHttpsRequest(req);
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: https ? ("none" as const) : ("lax" as const),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: https,
  };
}
