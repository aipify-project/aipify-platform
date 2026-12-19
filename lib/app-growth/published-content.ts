import {
  isGrowthPlacement,
  sanitizeGrowthDestination,
  type GrowthPlacement,
} from "./destinations";

export type PublishedGrowthAudience =
  | "all_customers"
  | "trial_customers"
  | "sellers_and_app_customers"
  | "growth_partners";

export type PublishedGrowthCard = {
  id: string;
  title: string;
  body: string;
  ctaLabel: string;
  href: string;
  placement: GrowthPlacement;
  locale: string | null;
  country: string | null;
  audience: PublishedGrowthAudience;
};

const GROWTH_AUDIENCES = new Set<PublishedGrowthAudience>([
  "all_customers",
  "trial_customers",
  "sellers_and_app_customers",
  "growth_partners",
]);

export function resolvePublishedGrowthAudiences(input: {
  isCustomer: boolean;
  isTrial: boolean;
  isSeller: boolean;
}): PublishedGrowthAudience[] {
  const audiences: PublishedGrowthAudience[] = [];
  if (input.isCustomer) audiences.push("all_customers");
  if (input.isTrial) audiences.push("trial_customers");
  if (input.isCustomer || input.isSeller) audiences.push("sellers_and_app_customers");
  if (input.isSeller) audiences.push("growth_partners");
  return audiences;
}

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
  input: { locale: string; country: string | null; audiences?: readonly PublishedGrowthAudience[] },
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
    const audienceRaw = text(item.audience) || "all_customers";
    if (!GROWTH_AUDIENCES.has(audienceRaw as PublishedGrowthAudience)) continue;
    const audience = audienceRaw as PublishedGrowthAudience;
    if (input.audiences && !input.audiences.includes(audience)) continue;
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
      audience,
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
