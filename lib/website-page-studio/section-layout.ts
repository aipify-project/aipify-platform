/**
 * Section visibility / reorder helpers for Intelligent Page Studio.
 * Footer stays required and last. No invented section kinds.
 */

import type { WebsitePageDocument, WebsitePageSectionState } from "./types";
import { sanitizeSectionsForKind } from "./schema";

export function moveWebsitePageSection(
  sections: readonly WebsitePageSectionState[],
  sectionId: string,
  delta: -1 | 1,
): WebsitePageSectionState[] {
  const list = sections.map((s) => ({ ...s }));
  const index = list.findIndex((s) => s.id === sectionId);
  if (index < 0) return list;
  if (list[index]?.id === "footer") return list;
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  if (list[target]?.id === "footer" && delta === 1) return list;
  const [item] = list.splice(index, 1);
  if (!item) return list;
  list.splice(target, 0, item);
  // Keep footer last when present.
  const footerIndex = list.findIndex((s) => s.id === "footer");
  if (footerIndex >= 0 && footerIndex !== list.length - 1) {
    const [footer] = list.splice(footerIndex, 1);
    if (footer) list.push(footer);
  }
  return list;
}

export function setWebsitePageSectionVisible(
  document: WebsitePageDocument,
  sectionId: string,
  visible: boolean,
): WebsitePageDocument {
  const nextSections = document.sections.map((s) =>
    s.id === sectionId && s.id !== "footer" ? { ...s, visible } : s,
  );
  return {
    ...document,
    sections: sanitizeSectionsForKind(document.kind, nextSections),
    revision: document.revision + 1,
    updatedAtIso: new Date().toISOString(),
  };
}

export function applyWebsitePageDesignPatch(
  document: WebsitePageDocument,
  patch: Partial<{
    heroBackground: string;
    heroText: string;
    accentColor: string;
    ctaBackground: string;
    ctaText: string;
  }>,
): WebsitePageDocument {
  const hex = /^#[0-9A-Fa-f]{6}$/;
  const design = { ...document.design };
  for (const key of [
    "heroBackground",
    "heroText",
    "accentColor",
    "ctaBackground",
    "ctaText",
  ] as const) {
    const value = patch[key];
    if (typeof value === "string" && hex.test(value.trim())) {
      design[key] = value.trim();
    }
  }
  return {
    ...document,
    design,
    aipifyFooterRequired: true,
    revision: document.revision + 1,
    updatedAtIso: new Date().toISOString(),
  };
}
