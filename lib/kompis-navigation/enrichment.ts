import { getKompisNavigationAction, listKompisNavigationActions } from "./registry";
import { isSafeKompisInternalHref } from "./unsafe";

export type KompisActionEnrichmentCandidate = {
  externalIdHint?: string;
  canonicalUrl: string;
  suggestedActionKeys: string[];
  confidence: "high" | "moderate" | "low";
  reason: string;
};

/**
 * Read-only mapping of verified internal canonical_url values → action keys.
 * Never writes. Used for owner enrichment reports only.
 */
export function suggestActionKeysFromCanonicalUrl(
  canonicalUrl: string,
): KompisActionEnrichmentCandidate {
  const href = canonicalUrl.trim();
  if (!href) {
    return {
      canonicalUrl: href,
      suggestedActionKeys: [],
      confidence: "low",
      reason: "empty_canonical_url",
    };
  }
  if (!isSafeKompisInternalHref(href)) {
    return {
      canonicalUrl: href,
      suggestedActionKeys: [],
      confidence: "low",
      reason: "external_or_unsafe_canonical_url_is_source_not_action",
    };
  }

  const exact = listKompisNavigationActions().filter((entry) => entry.href === href);
  if (exact.length > 0) {
    return {
      canonicalUrl: href,
      suggestedActionKeys: exact.map((entry) => entry.actionKey),
      confidence: "high",
      reason: "exact_registry_href",
    };
  }

  const prefix = listKompisNavigationActions().filter(
    (entry) => href.startsWith(entry.href) || entry.href.startsWith(href),
  );
  if (prefix.length > 0) {
    return {
      canonicalUrl: href,
      suggestedActionKeys: prefix.slice(0, 3).map((entry) => entry.actionKey),
      confidence: "moderate",
      reason: "prefix_registry_href",
    };
  }

  return {
    canonicalUrl: href,
    suggestedActionKeys: [],
    confidence: "low",
    reason: "unresolved_registry_href",
  };
}

export function isKnownKompisActionKey(actionKey: string): boolean {
  return Boolean(getKompisNavigationAction(actionKey.trim()));
}
