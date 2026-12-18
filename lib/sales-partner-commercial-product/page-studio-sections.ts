/**
 * Page Studio section layout for one recruitment page.
 * Required sections cannot be hidden. Optional sections may be hidden.
 * Commission, product, and channel sections never invent facts — the renderer
 * omits them until an authorized payload exists.
 */

export const PAGE_STUDIO_SECTION_IDS = [
  "hero",
  "about",
  "benefits",
  "commissions",
  "products",
  "howItWorks",
  "channels",
  "registration",
  "faq",
  "imageText",
  "video",
  "stories",
  "cta",
  "contact",
  "footer",
] as const;

export type PageStudioSectionId = (typeof PAGE_STUDIO_SECTION_IDS)[number];

export type PageStudioSectionState = {
  id: PageStudioSectionId;
  visible: boolean;
};

/** Hero, registration, and footer (legal + attribution) stay on the page. */
export const PAGE_STUDIO_REQUIRED_SECTION_IDS = ["hero", "registration", "footer"] as const;

const REQUIRED = new Set<string>(PAGE_STUDIO_REQUIRED_SECTION_IDS);

/** Needs an authorized external payload. Hidden on the public page when absent. */
export const PAGE_STUDIO_DATA_BLOCKED_SECTION_IDS = [
  "commissions",
  "products",
  "channels",
  "stories",
  "video",
  "imageText",
  "faq",
] as const;

const DATA_BLOCKED = new Set<string>(PAGE_STUDIO_DATA_BLOCKED_SECTION_IDS);

const DEFAULT_VISIBLE = new Set<PageStudioSectionId>([
  "hero",
  "about",
  "benefits",
  "howItWorks",
  "registration",
  "footer",
]);

export function isPageStudioSectionId(value: unknown): value is PageStudioSectionId {
  return (
    typeof value === "string" &&
    (PAGE_STUDIO_SECTION_IDS as readonly string[]).includes(value)
  );
}

export function isRequiredPageStudioSection(id: PageStudioSectionId): boolean {
  return REQUIRED.has(id);
}

export function isDataBlockedPageStudioSection(id: PageStudioSectionId): boolean {
  return DATA_BLOCKED.has(id);
}

export function defaultPageStudioSections(): PageStudioSectionState[] {
  return PAGE_STUDIO_SECTION_IDS.map((id) => ({
    id,
    visible: DEFAULT_VISIBLE.has(id),
  }));
}

export function sanitizePageStudioSections(input: unknown): PageStudioSectionState[] {
  const defaults = defaultPageStudioSections();
  const seen = new Set<PageStudioSectionId>();
  const ordered: PageStudioSectionState[] = [];

  if (Array.isArray(input)) {
    for (const item of input) {
      if (!item || typeof item !== "object") continue;
      const raw = item as { id?: unknown; visible?: unknown };
      if (!isPageStudioSectionId(raw.id) || seen.has(raw.id)) continue;
      seen.add(raw.id);
      ordered.push({
        id: raw.id,
        visible: isRequiredPageStudioSection(raw.id) ? true : raw.visible !== false,
      });
    }
  }

  for (const fallback of defaults) {
    if (!seen.has(fallback.id)) ordered.push(fallback);
  }

  return ordered;
}

export function movePageStudioSection(
  layout: readonly PageStudioSectionState[],
  id: PageStudioSectionId,
  direction: -1 | 1,
): PageStudioSectionState[] {
  const next = sanitizePageStudioSections(layout);
  const index = next.findIndex((section) => section.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= next.length) return next;
  const [item] = next.splice(index, 1);
  if (!item) return next;
  next.splice(target, 0, item);
  return next;
}

export function setPageStudioSectionVisible(
  layout: readonly PageStudioSectionState[],
  id: PageStudioSectionId,
  visible: boolean,
): PageStudioSectionState[] {
  return sanitizePageStudioSections(layout).map((section) =>
    section.id === id
      ? { ...section, visible: isRequiredPageStudioSection(id) ? true : visible }
      : section,
  );
}
