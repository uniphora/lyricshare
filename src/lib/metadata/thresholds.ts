import { getAdminSettings } from "../admin/settings";

export const DEFAULT_MISMATCH_THRESHOLD = 0.35;
export const DEFAULT_SPOTIFY_TRUTH_THRESHOLD = 0.7;

function clampThreshold(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value) || value < 0 || value > 1) {
    return fallback;
  }
  return value;
}

export function getMismatchThreshold(): number {
  return clampThreshold(
    getAdminSettings().mismatch_threshold,
    DEFAULT_MISMATCH_THRESHOLD,
  );
}

export function getSpotifyTruthThreshold(): number {
  return clampThreshold(
    getAdminSettings().spotify_truth_threshold,
    DEFAULT_SPOTIFY_TRUTH_THRESHOLD,
  );
}
