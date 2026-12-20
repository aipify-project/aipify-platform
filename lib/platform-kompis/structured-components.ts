/**
 * Typed Kompis response components. Text remains the fallback.
 * Booking is a presentation contract only — this module never creates bookings.
 */

export type KompisStructuredComponentState =
  | "ready"
  | "empty"
  | "unavailable"
  | "forbidden";

export type KompisCalendarEvent = {
  id: string;
  title: string;
  startsAt: string;
  durationMinutes: number;
  status: string;
  href: string | null;
};

export type KompisCalendarComponent = {
  type: "calendar";
  title: string;
  state: KompisStructuredComponentState;
  timezone: string;
  events: KompisCalendarEvent[];
  href: string | null;
};

export type KompisGalleryItem = {
  id: string;
  alt: string;
  thumbnailUrl: string;
  href: string | null;
};

export type KompisGalleryComponent = {
  type: "image_gallery";
  title: string;
  state: KompisStructuredComponentState;
  items: KompisGalleryItem[];
};

export type KompisTableComponent = {
  type: "data_table";
  title: string;
  state: KompisStructuredComponentState;
  columns: string[];
  rows: string[][];
};

export type KompisStatusComponent = {
  type: "status_cards";
  title: string;
  state: KompisStructuredComponentState;
  items: Array<{ id: string; label: string; value: string; status: string }>;
};

export type KompisStructuredComponent =
  | KompisCalendarComponent
  | KompisGalleryComponent
  | KompisTableComponent
  | KompisStatusComponent;

const SAFE_INTERNAL = /^\/(app|platform|partners)(\/|$|\?)/;

export function sanitizeKompisComponentHref(href: string | null | undefined): string | null {
  if (!href || typeof href !== "string") return null;
  if (href.includes("://") || href.includes("\\") || href.startsWith("//")) return null;
  return SAFE_INTERNAL.test(href) ? href : null;
}

export function sanitizeKompisThumbnailUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "i.ytimg.com" ||
      host === "img.youtube.com" ||
      host === "i.vimeocdn.com" ||
      host.endsWith(".supabase.co")
    ) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function parseKompisStructuredComponents(raw: unknown): KompisStructuredComponent[] {
  if (!Array.isArray(raw)) return [];
  const out: KompisStructuredComponent[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (row.type === "calendar") {
      const events: KompisCalendarEvent[] = [];
      if (Array.isArray(row.events)) {
        for (const event of row.events) {
          if (!event || typeof event !== "object") continue;
          const e = event as Record<string, unknown>;
          if (typeof e.id !== "string" || typeof e.title !== "string") continue;
          if (typeof e.startsAt !== "string") continue;
          events.push({
            id: e.id,
            title: e.title,
            startsAt: e.startsAt,
            durationMinutes:
              typeof e.durationMinutes === "number" && Number.isFinite(e.durationMinutes)
                ? e.durationMinutes
                : 0,
            status: typeof e.status === "string" ? e.status : "scheduled",
            href: sanitizeKompisComponentHref(typeof e.href === "string" ? e.href : null),
          });
        }
      }
      out.push({
        type: "calendar",
        title: typeof row.title === "string" ? row.title : "",
        state: asState(row.state),
        timezone: typeof row.timezone === "string" ? row.timezone : "UTC",
        events,
        href: sanitizeKompisComponentHref(typeof row.href === "string" ? row.href : null),
      });
      continue;
    }
    if (row.type === "image_gallery") {
      const items: KompisGalleryItem[] = [];
      if (Array.isArray(row.items)) {
        for (const image of row.items) {
          if (!image || typeof image !== "object") continue;
          const g = image as Record<string, unknown>;
          if (typeof g.id !== "string" || typeof g.alt !== "string") continue;
          const thumbnailUrl = sanitizeKompisThumbnailUrl(
            typeof g.thumbnailUrl === "string" ? g.thumbnailUrl : null,
          );
          if (!thumbnailUrl) continue;
          items.push({
            id: g.id,
            alt: g.alt,
            thumbnailUrl,
            href: sanitizeKompisComponentHref(typeof g.href === "string" ? g.href : null),
          });
        }
      }
      out.push({
        type: "image_gallery",
        title: typeof row.title === "string" ? row.title : "",
        state: asState(row.state),
        items,
      });
      continue;
    }
    if (row.type === "data_table") {
      const columns = Array.isArray(row.columns)
        ? row.columns.filter((col): col is string => typeof col === "string")
        : [];
      const rows: string[][] = [];
      if (Array.isArray(row.rows)) {
        for (const tableRow of row.rows) {
          if (!Array.isArray(tableRow)) continue;
          rows.push(tableRow.map((cell) => (typeof cell === "string" ? cell : "")));
        }
      }
      out.push({
        type: "data_table",
        title: typeof row.title === "string" ? row.title : "",
        state: asState(row.state),
        columns,
        rows,
      });
      continue;
    }
    if (row.type === "status_cards") {
      const items: KompisStatusComponent["items"] = [];
      if (Array.isArray(row.items)) {
        for (const card of row.items) {
          if (!card || typeof card !== "object") continue;
          const c = card as Record<string, unknown>;
          if (typeof c.id !== "string" || typeof c.label !== "string") continue;
          items.push({
            id: c.id,
            label: c.label,
            value: typeof c.value === "string" ? c.value : "",
            status: typeof c.status === "string" ? c.status : "unknown",
          });
        }
      }
      out.push({
        type: "status_cards",
        title: typeof row.title === "string" ? row.title : "",
        state: asState(row.state),
        items,
      });
    }
  }
  return out;
}

function asState(value: unknown): KompisStructuredComponentState {
  if (value === "ready" || value === "empty" || value === "unavailable" || value === "forbidden") {
    return value;
  }
  return "unavailable";
}
