import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { CORE_LOCALES } from "@/lib/i18n/config";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";

/**
 * Dynamic targeting choices for Knowledge Video / FAQ — never a hardcoded day’s language list.
 * New products/panels appear when the central register updates.
 */
export function listKompisKnowledgeVideoProductRefs(): string[] {
  return CANONICAL_PRODUCT_REGISTRY.map((product) => product.productKey);
}

export function listKompisKnowledgeVideoPanelRefs(): string[] {
  const fromBindings = Object.values(FOUNDATION_NAV_BINDINGS).map(String).filter(Boolean);
  const panels = new Set<string>([
    "install",
    "academy",
    "command-center",
    "approvals",
    "knowledge-evolution",
    ...fromBindings.map((href) => href.replace(/^\/+/, "").split("/")[0] ?? href),
  ]);
  return [...panels].sort();
}

export function listKompisKnowledgeVideoCaptionLocales(): readonly string[] {
  return CORE_LOCALES;
}

export function isKnownKompisKnowledgeVideoProductRef(value: string): boolean {
  return listKompisKnowledgeVideoProductRefs().includes(value);
}

export function isKnownKompisKnowledgeVideoPanelRef(value: string): boolean {
  return listKompisKnowledgeVideoPanelRefs().includes(value);
}
