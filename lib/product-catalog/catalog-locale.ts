import type { ProductCatalogLocaleCode } from "./types";

const CATALOG_LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

export function resolveProductCatalogLocale(
  value: string | null | undefined,
): ProductCatalogLocaleCode | null {
  const primary = String(value ?? "")
    .trim()
    .toLowerCase()
    .split("-")[0] ?? "";
  const mapped = primary === "nb" || primary === "nn" ? "no" : primary;
  return (CATALOG_LOCALES as readonly string[]).includes(mapped)
    ? (mapped as ProductCatalogLocaleCode)
    : null;
}
