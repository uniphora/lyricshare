import { NextResponse } from "next/server";
import { isSiteAccessGranted } from "./auth";
import { getClientIp } from "./ip";
import { getAdminSettings, isIpBlocked } from "./settings";

export type GuardResult =
  | { ok: true }
  | { ok: false; response: NextResponse };

function bypassPath(pathname: string): boolean {
  return (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/api/gate") ||
    pathname === "/gate" ||
    pathname === "/maintenance"
  );
}

/** API route guard — returns a response when access should be denied. */
export async function guardApiRequest(
  request: Request,
): Promise<GuardResult> {
  const url = new URL(request.url);
  if (bypassPath(url.pathname)) return { ok: true };

  const settings = getAdminSettings();
  const ip = getClientIp(request.headers);

  if (isIpBlocked(ip)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Access denied" }, { status: 403 }),
    };
  }

  if (settings.maintenance_mode) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Site is under maintenance" },
        { status: 503 },
      ),
    };
  }

  if (settings.public_access_disabled) {
    const granted = await isSiteAccessGranted();
    if (!granted) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Password required", code: "site_gate" },
          { status: 401 },
        ),
      };
    }
  }

  return { ok: true };
}

/** Page guard pathname checks — use from SiteGuard server component. */
export function shouldBypassPageGuard(pathname: string): boolean {
  return bypassPath(pathname);
}

export async function getPageGuardRedirect(
  pathname: string,
  headersList: Headers,
): Promise<string | null> {
  if (shouldBypassPageGuard(pathname)) return null;

  const settings = getAdminSettings();
  const ip = getClientIp(headersList);

  if (isIpBlocked(ip)) return "/maintenance?reason=blocked";

  if (settings.maintenance_mode) return "/maintenance";

  if (settings.public_access_disabled) {
    const granted = await isSiteAccessGranted();
    if (!granted) return "/gate";
  }

  return null;
}
