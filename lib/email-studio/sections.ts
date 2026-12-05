import type { EmailStudioDraft, EmailStudioSection } from "./types";
import {
  getSalesPartnerEmailTemplate,
  listMerchantProgramEmailTemplates,
} from "@/lib/sales-partner-commercial-product/email-templates";

function section(
  type: EmailStudioSection["type"],
  locked: boolean,
  content: Record<string, string> = {},
  ordinal = 0,
): EmailStudioSection {
  return {
    id: `${type}_${ordinal}`,
    type,
    locked,
    visible: true,
    content,
  };
}

export function buildDefaultEmailStudioSections(input: {
  heading: string;
  body: string;
  ctaLabel: string;
  signature: string;
}): EmailStudioSection[] {
  return [
    section("logo", false, {}, 0),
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
  // Footer must be last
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

function pickLocale(map: Record<string, string>, locale: string): string {
  return map[locale] || map.en || Object.values(map)[0] || "";
}

export function createEmailStudioDraftFromTemplate(
  templateKey: string,
  locale: string,
  senderDisplayName: string,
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
  const signature = senderDisplayName;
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
    senderDisplayName,
    sections: buildDefaultEmailStudioSections({
      heading,
      body,
      ctaLabel,
      signature,
    }),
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
