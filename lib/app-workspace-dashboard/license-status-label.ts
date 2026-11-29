import { presentLicenseStatusLabelKey } from "@/lib/license/license-center-presentation";
import type { Translator } from "@/lib/i18n/translate";

export type WorkspaceLicenseStatusTone = "emerald" | "amber" | "slate";

/**
 * Map Core license_status enums to existing Trust & License Center labels.
 * Never return the raw enum for customer-facing dashboard display.
 */
export function presentWorkspaceLicenseStatusLabel(
  licenseStatus: string | null | undefined,
  t: Translator
): string | null {
  const raw = licenseStatus?.trim() ?? "";
  if (!raw) return null;
  const key = presentLicenseStatusLabelKey(raw);
  return t(`license.center.subscription.${key}`);
}

/** Active/lifetime use green icon+text. Never a color-only dot. */
export function workspaceLicenseStatusTone(
  licenseStatus: string | null | undefined
): WorkspaceLicenseStatusTone {
  const raw = licenseStatus?.trim().toLowerCase() ?? "";
  if (raw === "active" || raw === "lifetime") return "emerald";
  if (raw === "paused" || raw === "grace_period" || raw === "past_due") return "amber";
  return "slate";
}
