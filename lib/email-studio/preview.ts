import {
  renderSalesPartnerSystemEmail,
  type RenderSalesPartnerEmailResult,
} from "@/lib/sales-partner-commercial-product/email-templates";
import {
  defaultSalesPartnerWhiteLabel,
  type SalesPartnerWhiteLabelBranding,
} from "@/lib/sales-partner-commercial-product/white-label";
import { resolveSellerInviteGreeting } from "@/lib/sales-partner-commercial-product/email-i18n";
import { EMAIL_STUDIO_VARIABLES, type EmailStudioDraft } from "./types";
import { assertAipifyFooterLocked, ensureDraftDesign } from "./sections";
import {
  resolveStudioCompanyDisplayName,
  sanitizeEmailStudioDesign,
  sanitizeEmailStudioDraftIdentity,
  scrubStudioIdentityPlaceholders,
} from "./design";

export type EmailStudioPreviewInput = {
  draft: EmailStudioDraft;
  branding?: SalesPartnerWhiteLabelBranding | null;
  companyName?: string;
  programName?: string;
  /** Localized fallback when branding company identity is missing or a Core placeholder. */
  companyFallback?: string;
  programFallback?: string;
  ctaHref?: string | null;
};

/** Synthetic preview variables — clearly labelled sample data only. */
export function buildEmailStudioPreviewVariables(
  companyName: string,
): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const row of EMAIL_STUDIO_VARIABLES) {
    vars[row.templatePlaceholder] =
      row.key === "company_name" ? companyName : row.previewSample;
  }
  return vars;
}

export function previewEmailStudioDraft(
  input: EmailStudioPreviewInput,
): RenderSalesPartnerEmailResult & { footerLocked: boolean } {
  const companyFallback = input.companyFallback?.trim() || "Your company";
  const programFallback = input.programFallback?.trim() || "Seller Program";
  const draft = sanitizeEmailStudioDraftIdentity(
    ensureDraftDesign(input.draft, input.branding?.primaryColor),
    companyFallback,
  );
  const footerLocked = assertAipifyFooterLocked(draft.sections);
  const company = resolveStudioCompanyDisplayName(
    input.branding?.companyName ?? input.companyName,
    companyFallback,
  );
  const program = resolveStudioCompanyDisplayName(
    input.branding?.programName ?? input.programName,
    programFallback,
  );
  const sender = resolveStudioCompanyDisplayName(
    draft.senderDisplayName || input.branding?.senderDisplayName || company,
    company,
  );
  const signature = scrubStudioIdentityPlaceholders(
    draft.signature || sender,
    company,
  );
  const design = sanitizeEmailStudioDesign(draft.design, input.branding?.primaryColor);
  const logoSection = draft.sections.find((s) => s.type === "logo" && s.visible);
  const logoPath =
    logoSection?.content.logoPath?.trim() ||
    (logoSection?.content.useBrandingLogo !== "0"
      ? input.branding?.logoPath ?? null
      : null);

  const branding: SalesPartnerWhiteLabelBranding = {
    ...(input.branding ?? defaultSalesPartnerWhiteLabel(company, program)),
    companyName: company,
    programName: program,
    senderDisplayName: sender,
    logoPath: logoPath || input.branding?.logoPath || null,
    primaryColor: design.buttonBackground,
    secondaryColor: input.branding?.secondaryColor ?? design.headerBackground,
  };

  const previewVariables = buildEmailStudioPreviewVariables(company);
  const greeting = resolveSellerInviteGreeting(
    draft.locale,
    previewVariables.seller_name ?? "",
  );
  if (greeting) previewVariables.greeting = greeting;
  const rendered = renderSalesPartnerSystemEmail({
    templateKey: draft.templateKey,
    locale: draft.locale,
    branding,
    variables: previewVariables,
    ctaHref: input.ctaHref ?? "/app/sales-partner",
    contentOverrides: {
      subject: draft.subject,
      intro: draft.body,
      ctaLabel: draft.ctaLabel,
      signature,
      preheader: draft.preheader,
      heading: draft.heading,
      design,
      sections: draft.sections,
      logoPath: logoPath || null,
      logoAlt: logoSection?.content.logoAlt || company,
    },
  });

  if (!rendered.ok) {
    return { ...rendered, footerLocked };
  }
  return { ...rendered, footerLocked };
}
