import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin/auth";
import {
  clearAllCache,
  getAdminSettings,
  getCacheStats,
  updateAdminSettings,
  type AdminSettings,
} from "@/lib/admin/settings";
import { LYRICS_PROVIDERS } from "@/lib/lyrics/providers";
import type { ProviderName } from "@/lib/types";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = getAdminSettings();
  const cache = getCacheStats();

  return NextResponse.json({
    settings,
    cache,
    providers: LYRICS_PROVIDERS,
  });
}

export async function PATCH(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as Partial<AdminSettings>;
  const patch: Partial<AdminSettings> = {};

  if (body.provider_names !== undefined) {
    patch.provider_names = body.provider_names;
  }
  if (body.disabled_providers !== undefined) {
    patch.disabled_providers = body.disabled_providers.filter((id) =>
      LYRICS_PROVIDERS.some((p) => p.id === id),
    ) as ProviderName[];
  }
  if (body.blocked_ips !== undefined) {
    patch.blocked_ips = body.blocked_ips
      .map((ip) => ip.trim())
      .filter(Boolean);
  }
  if (body.maintenance_mode !== undefined) {
    patch.maintenance_mode = Boolean(body.maintenance_mode);
  }
  if (body.public_access_disabled !== undefined) {
    patch.public_access_disabled = Boolean(body.public_access_disabled);
  }
  if (body.site_password !== undefined) {
    patch.site_password = body.site_password?.trim() || null;
  }
  if (body.admin_password !== undefined) {
    const next = body.admin_password?.trim();
    if (!next) {
      return NextResponse.json(
        { error: "Admin password cannot be empty" },
        { status: 400 },
      );
    }
    patch.admin_password = next;
  }
  if (body.mismatch_threshold !== undefined) {
    const value = Number(body.mismatch_threshold);
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      return NextResponse.json(
        { error: "mismatch_threshold must be between 0 and 1" },
        { status: 400 },
      );
    }
    patch.mismatch_threshold = value;
  }
  if (body.spotify_truth_threshold !== undefined) {
    const value = Number(body.spotify_truth_threshold);
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      return NextResponse.json(
        { error: "spotify_truth_threshold must be between 0 and 1" },
        { status: 400 },
      );
    }
    patch.spotify_truth_threshold = value;
  }

  updateAdminSettings(patch);

  return NextResponse.json({ settings: getAdminSettings() });
}

export async function DELETE() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const deleted = clearAllCache();
    return NextResponse.json({ deleted });
  } catch (error) {
    console.error("clear cache error", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message
            ? error.message
            : "Could not clear cache",
      },
      { status: 500 },
    );
  }
}
