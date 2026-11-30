export type HubWorkspaceContext = {
  organizationName: string | null;
  planLabel: string | null;
  licenseStatusLabel: string | null;
  userRole: string | null;
};

export type HubContextLineLabels = {
  orgFallback: string;
  licenseStatus?: {
    active: string;
    lifetime: string;
    paused: string;
    suspended: string;
    cancelled: string;
    expired: string;
    unknown: string;
  };
};

/** Map raw Core license_status codes to localized hub labels — never show raw `active`. */
export function localizeHubLicenseStatus(
  raw: string | null | undefined,
  labels: HubContextLineLabels["licenseStatus"],
): string | null {
  if (!raw?.trim()) return null;
  if (!labels) return raw.trim();
  const key = raw.trim().toLowerCase();
  if (key === "active") return labels.active;
  if (key === "lifetime") return labels.lifetime;
  if (key === "paused") return labels.paused;
  if (key === "suspended") return labels.suspended;
  if (key === "cancelled" || key === "canceled") return labels.cancelled;
  if (key === "expired") return labels.expired;
  if (key === "unknown") return labels.unknown;
  // Unknown codes stay fail-closed as localized unknown — never raw snake_case.
  if (/^[a-z][a-z0-9_]*$/.test(key)) return labels.unknown;
  return raw.trim();
}

export function formatHubContextLine(
  labels: HubContextLineLabels,
  ctx: HubWorkspaceContext,
): string {
  const name = ctx.organizationName?.trim() || labels.orgFallback;
  const license = localizeHubLicenseStatus(ctx.licenseStatusLabel, labels.licenseStatus);
  const parts = [name, ctx.planLabel, license].filter(Boolean);
  return parts.join(" · ");
}
