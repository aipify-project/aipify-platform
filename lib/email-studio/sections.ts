import type { EmailStudioDraft, EmailStudioSection, EmailStudioSectionType } from "./types";
import { defaultEmailStudioDesign, resolveStudioCompanyDisplayName } from "./design";
import {
  getSalesPartnerEmailTemplate,
  listMerchantProgramEmailTemplates,
} from "@/lib/sales-partner-commercial-product/email-templates";

function section(
  type: EmailStudioSection["type"],
  locked: boolean,
  content: Record<string, string> = {},
  ordinal = 0,
  visible = true,
): EmailStudioSection {
  return {
    id: `${type}_${ordinal}_${Math.random().toString(36).slice(2, 8)}`,
    type,
    locked,
    visible,
    content,
  };
}

/** Addable merchant blocks (footer excluded). */
export const EMAIL_STUDIO_ADDABLE_SECTION_TYPES: readonly EmailStudioSectionType[] = [
  "logo",
  "heading",
  "text",
  "image",
  "button",
  "product_card",
  "commission",
  "stats",
  "social",
  "divider",
  "contact",
  "signature",
] as const;

export function defaultContentForSectionType(
  type: EmailStudioSectionType,
): Record<string, string> {
  switch (type) {
    case "logo":
      return { logoPath: "", logoAlt: "", useBrandingLogo: "1" };
    case "heading":
      return { text: "" };
    case "text":
      return { text: "" };
    case "image":
      return { imageUrl: "", alt: "" };
    case "button":
      return { label: "", href: "" };
    case "product_card":
      return { productName: "", productNote: "" };
    case "commission":
      return { label: "", amountHint: "" };
    case "stats":
      return { label: "", valueHint: "" };
    case "social":
      return { networks: "" };
    case "divider":
      return {};
    case "contact":
      return { contactLine: "" };
    case "signature":
      return { text: "" };
    case "aipify_footer":
      return { note: "locked_system_footer" };
    default:
      return {};
  }
}

export function buildDefaultEmailStudioSections(input: {
  heading: string;
  body: string;
  ctaLabel: string;
  signature: string;
}): EmailStudioSection[] {
  return [
    section("logo", false, { useBrandingLogo: "1", logoAlt: "Company logo" }, 0),
    section("heading", false, { text: input.heading }, 1),
    section("text", false, { text: input.body }, 2),
    section("button", false, { label: input.ctaLabel }, 3),
    section("signature", false, { text: input.signature }, 4),
    section("aipify_footer", true, { note: "locked_system_footer" }, 5),
  ];
}

export function assertAipifyFooterLocked(sections: EmailStudioSection[]): boolean {
  const footers = sections.filter((s) => s.type === "aipify_footer");
  if (footers.length !== 1) return false;
  const footer = footers[0]!;
  if (!footer.locked || !footer.visible) return false;
  return sections[sections.length - 1]?.type === "aipify_footer";
}

export function removeOptionalSection(
  sections: EmailStudioSection[],
  sectionId: string,
): EmailStudioSection[] {
  const target = sections.find((s) => s.id === sectionId);
  if (!target || target.locked || target.type === "aipify_footer") return sections;
  const next = sections.filter((s) => s.id !== sectionId);
  return assertAipifyFooterLocked(next) ? next : sections;
}

export function moveSection(
  sections: EmailStudioSection[],
  sectionId: string,
  direction: "up" | "down",
): EmailStudioSection[] {
  const index = sections.findIndex((s) => s.id === sectionId);
  if (index < 0) return sections;
  const row = sections[index]!;
  if (row.locked || row.type === "aipify_footer") return sections;
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= sections.length) return sections;
  if (sections[swapWith]?.type === "aipify_footer") return sections;
  const next = [...sections];
  const tmp = next[swapWith]!;
  next[swapWith] = row;
  next[index] = tmp;
  return assertAipifyFooterLocked(next) ? next : sections;
}

/** Drag/drop reorder — footer always stays last; locked rows cannot move. */
export function reorderSection(
  sections: EmailStudioSection[],
  fromId: string,
  toId: string,
): EmailStudioSection[] {
  if (fromId === toId) return sections;
  const fromIndex = sections.findIndex((s) => s.id === fromId);
  const toIndex = sections.findIndex((s) => s.id === toId);
  if (fromIndex < 0 || toIndex < 0) return sections;
  const moving = sections[fromIndex]!;
  const target = sections[toIndex]!;
  if (moving.locked || moving.type === "aipify_footer") return sections;
  if (target.type === "aipify_footer") return sections;
  const next = [...sections];
  next.splice(fromIndex, 1);
  const insertAt = next.findIndex((s) => s.id === toId);
  if (insertAt < 0) return sections;
  next.splice(insertAt, 0, moving);
  return assertAipifyFooterLocked(next) ? next : sections;
}

export function toggleSectionVisibility(
  sections: EmailStudioSection[],
  sectionId: string,
): EmailStudioSection[] {
  const target = sections.find((s) => s.id === sectionId);
  if (!target || target.locked || target.type === "aipify_footer") return sections;
  return sections.map((s) =>
    s.id === sectionId ? { ...s, visible: !s.visible } : s,
  );
}

export function duplicateSection(
  sections: EmailStudioSection[],
  sectionId: string,
): EmailStudioSection[] {
  const index = sections.findIndex((s) => s.id === sectionId);
  if (index < 0) return sections;
  const source = sections[index]!;
  if (source.locked || source.type === "aipify_footer") return sections;
  const copy: EmailStudioSection = {
    ...source,
    id: `${source.type}_dup_${Math.random().toString(36).slice(2, 8)}`,
    locked: false,
    content: { ...source.content },
  };
  const next = [...sections];
  next.splice(index + 1, 0, copy);
  return assertAipifyFooterLocked(next) ? next : sections;
}

export function addSection(
  sections: EmailStudioSection[],
  type: EmailStudioSectionType,
): EmailStudioSection[] {
  if (type === "aipify_footer") return sections;
  if (!EMAIL_STUDIO_ADDABLE_SECTION_TYPES.includes(type)) return sections;
  const footerIndex = sections.findIndex((s) => s.type === "aipify_footer");
  const insertAt = footerIndex >= 0 ? footerIndex : sections.length;
  const next = [...sections];
  next.splice(
    insertAt,
    0,
    section(type, false, defaultContentForSectionType(type), insertAt),
  );
  return assertAipifyFooterLocked(next) ? next : sections;
}

function pickLocale(map: Record<string, string>, locale: string): string {
  return map[locale] || map.en || Object.values(map)[0] || "";
}

export function createEmailStudioDraftFromTemplate(
  templateKey: string,
  locale: string,
  senderDisplayName: string,
  primaryColor?: string,
): EmailStudioDraft | null {
  const template = getSalesPartnerEmailTemplate(templateKey);
  if (!template) return null;
  if (!listMerchantProgramEmailTemplates().some((t) => t.key === templateKey)) {
    return null;
  }
  const subject = pickLocale(template.defaultSubject, locale);
  const body = pickLocale(template.defaultIntro, locale);
  const ctaLabel = pickLocale(template.defaultCtaLabel, locale);
  const heading = subject;
  const safeSender = resolveStudioCompanyDisplayName(senderDisplayName, "Your company");
  const signature = safeSender;
  return {
    templateKey,
    locale,
    versionStatus: "original",
    subject,
    preheader: "",
    heading,
    body,
    ctaLabel,
    signature,
    senderDisplayName: safeSender,
    sections: buildDefaultEmailStudioSections({
      heading,
      body,
      ctaLabel,
      signature,
    }),
    design: defaultEmailStudioDesign(primaryColor),
    revision: null,
  };
}

export function markDraftDirty(draft: EmailStudioDraft): EmailStudioDraft {
  if (draft.versionStatus === "active") {
    return { ...draft, versionStatus: "draft" };
  }
  if (draft.versionStatus === "original") {
    return { ...draft, versionStatus: "draft" };
  }
  return draft;
}

/** Ensure older persisted drafts without design still load. */
export function ensureDraftDesign(draft: EmailStudioDraft, primaryColor?: string): EmailStudioDraft {
  if (draft.design) return draft;
  return { ...draft, design: defaultEmailStudioDesign(primaryColor) };
}
