import {
  renderSalesPartnerSystemEmail,
  type RenderSalesPartnerEmailResult,
} from "@/lib/sales-partner-commercial-product/email-templates";
import { defaultSalesPartnerWhiteLabel } from "@/lib/sales-partner-commercial-product/white-label";
import { EMAIL_STUDIO_VARIABLES, type EmailStudioDraft } from "./types";
import { assertAipifyFooterLocked } from "./sections";

export type EmailStudioPreviewInput = {
  draft: EmailStudioDraft;
  companyName?: string;
  programName?: string;
  ctaHref?: string | null;
};

/** Synthetic preview variables — clearly labelled sample data only. */
export function buildEmailStudioPreviewVariables(): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const row of EMAIL_STUDIO_VARIABLES) {
    vars[row.templatePlaceholder] = row.previewSample;
  }
  return vars;
}

export function previewEmailStudioDraft(
  input: EmailStudioPreviewInput,
): RenderSalesPartnerEmailResult & { footerLocked: boolean } {
  const footerLocked = assertAipifyFooterLocked(input.draft.sections);
  const company = input.companyName?.trim() || "NETTSTED_NAVN (preview)";
  const program = input.programName?.trim() || "Seller Program (preview)";
  const sender = input.draft.senderDisplayName.trim();
  const branding = {
    ...defaultSalesPartnerWhiteLabel(company, program),
    companyName: sender || company,
    senderDisplayName: sender || null,
  };

  const rendered = renderSalesPartnerSystemEmail({
    templateKey: input.draft.templateKey,
    locale: input.draft.locale,
    branding,
    variables: buildEmailStudioPreviewVariables(),
    ctaHref: input.ctaHref ?? "/app/sales-partner",
    contentOverrides: {
      subject: input.draft.subject,
      intro: input.draft.body,
      ctaLabel: input.draft.ctaLabel,
      signature: input.draft.signature,
      preheader: input.draft.preheader,
    },
  });

  if (!rendered.ok) {
    return { ...rendered, footerLocked };
  }
  return { ...rendered, footerLocked };
}
