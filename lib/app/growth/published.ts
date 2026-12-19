import { resolveAppGrowthDestination } from "./destination";

export type PublishedAppGrowthItem = {
  id: string;
  title: string;
  body: string;
  ctaLabel: string;
  destinationKey: string;
  href: string;
  locale: string | null;
};

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function parsePublishedAppGrowthItems(payload: unknown): PublishedAppGrowthItem[] {
  const rows = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as { items?: unknown }).items)
      ? ((payload as { items: unknown[] }).items)
      : [];

  const items: PublishedAppGrowthItem[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    const record = row as Record<string, unknown>;
    const id = text(record.id);
    const title = text(record.title);
    const body = text(record.body) ?? text(record.summary);
    const ctaLabel = text(record.cta_label) ?? text(record.ctaLabel);
    const destinationKey = text(record.destination_key) ?? text(record.destinationKey);
    const href = resolveAppGrowthDestination(destinationKey);
    if (!id || !title || !body || !ctaLabel || !destinationKey || !href) continue;
    items.push({
      id,
      title,
      body,
      ctaLabel,
      destinationKey,
      href,
      locale: text(record.locale),
    });
  }
  return items;
}
