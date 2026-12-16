import crypto from "crypto";
import { cookies } from "next/headers";
import { getAdminSetting } from "./settings";

const ADMIN_COOKIE = "lshare_admin";
const SITE_COOKIE = "lshare_site_access";

function getAdminPassword(): string {
  const stored = getAdminSetting("admin_password");
  if (stored) return stored;
  return process.env.ADMIN_PASSWORD ?? "admin";
}

function getSecret(): string {
  return process.env.ADMIN_SECRET ?? process.env.ADMIN_PASSWORD ?? "lshare-dev-secret";
}

function sign(payload: string): string {
  const hmac = crypto.createHmac("sha256", getSecret());
  hmac.update(payload);
  return hmac.digest("hex");
}

function createToken(kind: "admin" | "site", expiresMs: number): string {
  const payload = `${kind}:${expiresMs}`;
  return `${payload}:${sign(payload)}`;
}

function verifyToken(token: string, kind: "admin" | "site"): boolean {
  const parts = token.split(":");
  if (parts.length !== 3) return false;
  const [tokenKind, expiresStr, signature] = parts;
  if (tokenKind !== kind) return false;

  const expires = Number(expiresStr);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;

  const payload = `${tokenKind}:${expiresStr}`;
  const expected = sign(payload);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature, "hex"),
      Buffer.from(expected, "hex"),
    );
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  return verifyToken(token, "admin");
}

export async function isSiteAccessGranted(): Promise<boolean> {
  if (getAdminSetting("public_access_disabled") !== "true") return true;

  const store = await cookies();
  const token = store.get(SITE_COOKIE)?.value;
  if (!token) return false;
  return verifyToken(token, "site");
}

export function verifyAdminPassword(password: string): boolean {
  return password === getAdminPassword();
}

export function verifySitePassword(password: string): boolean {
  const stored = getAdminSetting("site_password");
  if (!stored) return false;
  return password === stored;
}

export function createAdminSessionCookie(): {
  name: string;
  value: string;
  options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: "lax";
    path: string;
    maxAge: number;
  };
} {
  const expiresMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
  return {
    name: ADMIN_COOKIE,
    value: createToken("admin", expiresMs),
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    },
  };
}

export function createSiteAccessCookie(): {
  name: string;
  value: string;
  options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: "lax";
    path: string;
    maxAge: number;
  };
} {
  const expiresMs = Date.now() + 30 * 24 * 60 * 60 * 1000;
  return {
    name: SITE_COOKIE,
    value: createToken("site", expiresMs),
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    },
  };
}

export { ADMIN_COOKIE, SITE_COOKIE };
