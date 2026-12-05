/**
 * Read-only installation classification for Operations Installations table.
 * Uses site URL / customer signals — never fabricates sync activity.
 */

export type InstallationClassification =
  | "internal"
  | "staging"
  | "pilot"
  | "commercial"
  | "unknown";

export function classifyInstallation(input: {
  siteUrl?: string | null;
  customerName?: string | null;
  customerNumber?: string | null;
  status?: string | null;
}): InstallationClassification {
  const url = `${input.siteUrl ?? ""}`.toLowerCase();
  const name = `${input.customerName ?? ""}`.toLowerCase();
  const number = `${input.customerNumber ?? ""}`.toLowerCase();

  if (
    url.includes("aipify.ai") ||
    url.includes("localhost") ||
    name.includes("aipify group") ||
    number.startsWith("aipify")
  ) {
    return "internal";
  }

  if (
    url.includes("staging") ||
    url.includes("stg.") ||
    url.includes(".vercel.app") ||
    name.includes("staging")
  ) {
    return "staging";
  }

  if (name.includes("pilot") || url.includes("pilot") || number.includes("pilot")) {
    return "pilot";
  }

  if (url.trim() || name.trim()) {
    return "commercial";
  }

  return "unknown";
}
