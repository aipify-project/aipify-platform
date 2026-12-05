/**
 * Version comparison for Email Studio history — structured field diffs only.
 */

import type { EmailStudioDraft } from "./types";

export type EmailStudioFieldDiff = {
  field:
    | "subject"
    | "preheader"
    | "heading"
    | "body"
    | "ctaLabel"
    | "signature"
    | "senderDisplayName"
    | "design"
    | "sections";
  changed: boolean;
  before: string;
  after: string;
};

export type EmailStudioVersionCompare = {
  changedCount: number;
  fields: EmailStudioFieldDiff[];
};

function designDigest(draft: EmailStudioDraft): string {
  const d = draft.design;
  return [
    d.headerBackground,
    d.canvasBackground,
    d.bodyBackground,
    d.headingColor,
    d.bodyColor,
    d.buttonBackground,
    d.buttonTextColor,
    d.fontFamily,
    d.logoPlacement,
    d.logoMaxWidthPx,
  ].join("|");
}

function sectionsDigest(draft: EmailStudioDraft): string {
  return draft.sections
    .map((s) => `${s.type}:${s.visible ? 1 : 0}:${JSON.stringify(s.content)}`)
    .join(";");
}

export function compareEmailStudioDrafts(
  before: EmailStudioDraft,
  after: EmailStudioDraft,
): EmailStudioVersionCompare {
  const rows: Array<[EmailStudioFieldDiff["field"], string, string]> = [
    ["subject", before.subject, after.subject],
    ["preheader", before.preheader, after.preheader],
    ["heading", before.heading, after.heading],
    ["body", before.body, after.body],
    ["ctaLabel", before.ctaLabel, after.ctaLabel],
    ["signature", before.signature, after.signature],
    ["senderDisplayName", before.senderDisplayName, after.senderDisplayName],
    ["design", designDigest(before), designDigest(after)],
    ["sections", sectionsDigest(before), sectionsDigest(after)],
  ];
  const fields: EmailStudioFieldDiff[] = rows.map(([field, a, b]) => ({
    field,
    changed: a !== b,
    before: a,
    after: b,
  }));
  return {
    changedCount: fields.filter((f) => f.changed).length,
    fields,
  };
}
