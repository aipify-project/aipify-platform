import {
  isGrowthPlacement,
  sanitizeGrowthDestination,
  type GrowthPlacement,
} from "./destinations";

export type PublishedGrowthCard = {
  id: string;
  title: string;
  body: string;
  ctaLabel: string;
  href: string;
  placement: GrowthPlacement;
  locale: string | null;
  country: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parsePublishedGrowthCards(
  raw: unknown,
  input: { locale: string; country: string | null },
): PublishedGrowthCard[] {
  const rows = Array.isArray(raw)
    ? raw
    : asRecord(raw)?.items && Array.isArray(asRecord(raw)?.items)
      ? (asRecord(raw)?.items as unknown[])
      : [];

  const cards: PublishedGrowthCard[] = [];
  for (const row of rows) {
    const item = asRecord(row);
    if (!item) continue;
    const filters = asRecord(item.audience_filters) ?? asRecord(item.filters) ?? {};
    const placementRaw = text(filters.placement) || text(item.placement) || "general";
    if (!isGrowthPlacement(placementRaw)) continue;
    const locale = text(filters.language) || text(item.locale) || null;
    const country = text(filters.country) || text(item.country) || null;
    if (locale && locale.toLowerCase() !== input.locale.toLowerCase()) continue;
    if (country && input.country && country.toUpperCase() !== input.country.toUpperCase()) {
      continue;
    }
    const href = sanitizeGrowthDestination(filters.cta_href ?? item.cta_href ?? item.href);
    const title = text(item.title);
    const body = text(item.summary) || text(item.body);
    const ctaLabel = text(filters.cta_label) || text(item.cta_label);
    const id = text(item.id);
    if (!id || !title || !body || !ctaLabel || !href) continue;
    cards.push({
      id,
      title,
      body,
      ctaLabel,
      href,
      placement: placementRaw,
      locale,
      country,
    });
  }
  return cards;
}

export function publishedCardsForPlacement(
  cards: PublishedGrowthCard[],
  placement: GrowthPlacement,
): PublishedGrowthCard[] {
  return cards.filter((card) => card.placement === placement);
}
