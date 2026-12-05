import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import type { ProductCatalogLocaleCode } from "@/lib/product-catalog/types";
import { CORE_LOCALE_LABELS, isCoreLocale } from "@/lib/i18n/config";

function titleCaseWords(value: string): string {
  return value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => {
      const upper = part.toUpperCase();
      if (upper === "APP" || upper === "API" || upper === "KPI" || upper === "FAQ") return upper;
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join(" ");
}

export function labelKompisKnowledgeVideoProductRef(ref: string, locale: string): string {
  const product = CANONICAL_PRODUCT_REGISTRY.find((entry) => entry.productKey === ref);
  if (!product) return titleCaseWords(ref.replaceAll("_", " "));
  const code = (isCoreLocale(locale) ? locale : "en") as ProductCatalogLocaleCode;
  const copy = product.copy[code] ?? product.copy.en;
  return copy?.title?.trim() || titleCaseWords(ref.replaceAll("_", " "));
}

export function labelKompisKnowledgeVideoPanelRef(ref: string): string {
  return titleCaseWords(ref.replaceAll("-", " ").replaceAll("_", " "));
}

export function labelKompisKnowledgeVideoLocale(code: string, uiLocale: string): string {
  if (isCoreLocale(code)) {
    const labels = CORE_LOCALE_LABELS[code];
    if (typeof labels === "string") return labels;
  }
  try {
    const display = new Intl.DisplayNames([uiLocale || "en"], { type: "language" });
    const name = display.of(code);
    if (name) return name.charAt(0).toUpperCase() + name.slice(1);
  } catch {
    // fall through
  }
  return code.toUpperCase();
}

/** Synthetic Production test fixtures — keep in audit/history, hide from ordinary library KPI. */
export function isKompisKnowledgeVideoSyntheticFixture(video: {
  title?: string | null;
  youtubeVideoId?: string | null;
  storagePath?: string | null;
}): boolean {
  const hay = `${video.title ?? ""} ${video.youtubeVideoId ?? ""} ${video.storagePath ?? ""}`.toUpperCase();
  return hay.includes("SYNTH_KV") || hay.includes("SYNTH_KV_PROD");
}
