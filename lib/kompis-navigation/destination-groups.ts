/**
 * UI grouping for Knowledge navigation destination picker.
 * Does not create a parallel registry — groups existing Core Action Registry entries only.
 */

import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import type { KompisNavigationActionDefinition } from "./types";
import { listKompisNavigationActions } from "./registry";

export const KOMPIS_DESTINATION_GROUPS = [
  "platform",
  "app",
  "kompis_web",
  "kompis_bedrift",
  "sales_partner",
  "growth_partners",
  "public",
] as const;

export type KompisDestinationGroupId = (typeof KOMPIS_DESTINATION_GROUPS)[number];

export function resolveKompisDestinationGroup(
  entry: KompisNavigationActionDefinition,
): KompisDestinationGroupId {
  const href = entry.href.toLowerCase();
  const key = entry.actionKey.toLowerCase();

  if (
    entry.surfaces.includes("merchant_sales_partner") ||
    href.includes("sales-partner") ||
    key.includes("salespartner")
  ) {
    return "sales_partner";
  }
  if (href.includes("kompis-web") || href.includes("/web/") || key.includes("kompisweb")) {
    return "kompis_web";
  }
  if (href.includes("kompis-bedrift") || key.includes("kompisbedrift")) {
    return "kompis_bedrift";
  }
  if (entry.surfaces.includes("growth_partner") || href.startsWith("/partners")) {
    return "growth_partners";
  }
  if (entry.surfaces.includes("platform") || href.startsWith("/platform")) {
    return "platform";
  }
  if (entry.surfaces.includes("public")) {
    return "public";
  }
  return "app";
}

export function entryMatchesAudiences(
  entry: KompisNavigationActionDefinition,
  audiences: readonly PlatformKompisAudience[],
): boolean {
  if (audiences.length === 0) return false;
  return entry.audiences.some((audience) => audiences.includes(audience));
}

export function listKompisDestinationsForAudiences(
  audiences: readonly PlatformKompisAudience[],
): KompisNavigationActionDefinition[] {
  return listKompisNavigationActions().filter((entry) => entryMatchesAudiences(entry, audiences));
}

export function buildKompisActionLabelCatalog(
  t: (key: string) => string,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of listKompisNavigationActions()) {
    const resolved = t(entry.labelKey).trim();
    if (
      resolved &&
      resolved !== entry.labelKey &&
      !resolved.startsWith("platform.") &&
      !resolved.startsWith("customerApp.")
    ) {
      out[entry.actionKey] = resolved;
      continue;
    }
    const leaf = entry.actionKey.includes(".")
      ? entry.actionKey.slice(entry.actionKey.lastIndexOf(".") + 1)
      : entry.actionKey;
    out[entry.actionKey] = leaf
      .replace(/[_-]+/g, " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
      .trim();
  }
  return out;
}
