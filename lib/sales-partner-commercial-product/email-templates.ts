/**
 * Standard Sales Partner commercial email library — reusable across tenants.
 * Transport/outbox owned by existing Core; send stays fail-closed here.
 * Event names are semantic; Core mapping documented per template.
 */

import {
  marketingEmailFooterEligibility,
  renderAipifySystemEmailFooter,
  transactionalEmailFooterEligibility,
} from "@/lib/aipify-product-attribution/email-system-footer";
import type { SalesPartnerWhiteLabelBranding } from "./white-label";
import { resolveSellerInviteGreeting, SALES_PARTNER_EMAIL_COPY } from "./email-i18n";

export type SalesPartnerEmailAudience = "seller" | "tenant_admin" | "buyer" | "employee";

export type SalesPartnerEmailCategory =
  | "lifecycle"
  | "academy"
  | "commission"
  | "payment"
  | "capacity"
  | "communication"
  | "subscription"
  | "optional";

/** Contract readiness — never claim LIVE send without transport YES. */
export type SalesPartnerEmailTemplateStatus =
  | "render_ready"
  | "optional_when_flow_exists"
  | "depends_agent1_billing"
  | "depends_agent3_messaging"
  | "capacity_contract_only"
  /** Academy/exam events — not part of merchant Sales Partner program unless Academy contract exists. */
  | "unsupported_without_academy_contract";

export type SalesPartnerEmailTemplateDefinition = {
  key: string;
  audience: SalesPartnerEmailAudience;
  category: SalesPartnerEmailCategory;
  status: SalesPartnerEmailTemplateStatus;
  /** Suggested Core event name — map when Core ships. */
  coreEventHint: string;
  required: boolean;
  /** Editable by tenant admin when Core supports draft/publish. */
  editableFields: readonly ("subject" | "intro" | "signature" | "cta_label")[];
  defaultSubject: Record<string, string>;
  defaultIntro: Record<string, string>;
  defaultCtaLabel: Record<string, string>;
};

function emailFields(key: string): Pick<
  SalesPartnerEmailTemplateDefinition,
  "defaultSubject" | "defaultIntro" | "defaultCtaLabel"
> {
  const copy = SALES_PARTNER_EMAIL_COPY[key];
  if (!copy) {
    throw new Error(`missing_email_copy:${key}`);
  }
  return {
    defaultSubject: copy.subject,
    defaultIntro: copy.intro,
    defaultCtaLabel: copy.cta,
  };
}

export const SALES_PARTNER_EMAIL_TEMPLATES: SalesPartnerEmailTemplateDefinition[] = [
  {
    key: "partner_application_received",
    audience: "seller",
    category: "lifecycle",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.partner_application_received",
    required: false,
    editableFields: ["subject", "intro", "signature", "cta_label"],
    ...emailFields("partner_application_received"),
  },
  {
    key: "partner_application_approved",
    audience: "seller",
    category: "lifecycle",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.partner_application_approved",
    required: false,
    editableFields: ["subject", "intro", "signature", "cta_label"],
    ...emailFields("partner_application_approved"),
  },
  {
    key: "partner_application_rejected",
    audience: "seller",
    category: "lifecycle",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.partner_application_rejected",
    required: false,
    editableFields: ["subject", "intro", "signature"],
    ...emailFields("partner_application_rejected"),
  },
  {
    key: "partner_invited",
    audience: "seller",
    category: "lifecycle",
    status: "render_ready",
    coreEventHint: "sales_partner.partner_invited",
    required: true,
    editableFields: ["subject", "intro", "signature", "cta_label"],
    ...emailFields("partner_invited"),
  },
  {
    key: "partner_welcome",
    audience: "seller",
    category: "lifecycle",
    status: "render_ready",
    coreEventHint: "sales_partner.partner_welcome",
    required: true,
    editableFields: ["subject", "intro", "signature", "cta_label"],
    ...emailFields("partner_welcome"),
  },
  {
    key: "academy_completed",
    audience: "seller",
    category: "academy",
    status: "unsupported_without_academy_contract",
    coreEventHint: "sales_partner.academy_completed",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("academy_completed"),
  },
  {
    key: "sale_registered",
    audience: "seller",
    category: "commission",
    status: "render_ready",
    coreEventHint: "sales_partner.sale_registered",
    required: false,
    editableFields: ["subject", "intro"],
    ...emailFields("sale_registered"),
  },
  {
    key: "first_qualifying_sale",
    audience: "seller",
    category: "commission",
    status: "render_ready",
    coreEventHint: "sales_partner.first_qualifying_sale",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("first_qualifying_sale"),
  },
  {
    key: "commission_earned",
    audience: "seller",
    category: "commission",
    status: "render_ready",
    coreEventHint: "sales_partner.commission_earned",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("commission_earned"),
  },
  {
    key: "commission_adjusted",
    audience: "seller",
    category: "commission",
    status: "render_ready",
    coreEventHint: "sales_partner.commission_adjusted",
    required: true,
    editableFields: ["subject", "intro"],
    ...emailFields("commission_adjusted"),
  },
  {
    key: "commission_paid",
    audience: "seller",
    category: "commission",
    status: "render_ready",
    coreEventHint: "sales_partner.commission_paid",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("commission_paid"),
  },
  {
    key: "payment_details_required",
    audience: "seller",
    category: "payment",
    status: "render_ready",
    coreEventHint: "sales_partner.payment_details_required",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("payment_details_required"),
  },
  {
    key: "marketing_material_published",
    audience: "seller",
    category: "optional",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.marketing_material_published",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("marketing_material_published"),
  },
  {
    key: "announcement_published",
    audience: "seller",
    category: "communication",
    status: "depends_agent3_messaging",
    coreEventHint: "sales_partner.announcement_published",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("announcement_published"),
  },
  {
    key: "message_received",
    audience: "seller",
    category: "communication",
    status: "depends_agent3_messaging",
    coreEventHint: "sales_partner.message_received",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("message_received"),
  },
  {
    key: "partner_suspended",
    audience: "seller",
    category: "lifecycle",
    status: "render_ready",
    coreEventHint: "sales_partner.partner_suspended",
    required: true,
    editableFields: ["subject", "intro"],
    ...emailFields("partner_suspended"),
  },
  {
    key: "partner_reactivated",
    audience: "seller",
    category: "lifecycle",
    status: "render_ready",
    coreEventHint: "sales_partner.partner_reactivated",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("partner_reactivated"),
  },
  {
    key: "sales_partner_subscription_welcome",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.subscription_welcome",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("sales_partner_subscription_welcome"),
  },
  {
    key: "subscription_payment_failed",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.subscription_payment_failed",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("subscription_payment_failed"),
  },
  {
    key: "subscription_renewed",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.subscription_renewed",
    required: false,
    editableFields: ["subject", "intro"],
    ...emailFields("subscription_renewed"),
  },
  {
    key: "subscription_upgraded",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.subscription_upgraded",
    required: false,
    editableFields: ["subject", "intro"],
    ...emailFields("subscription_upgraded"),
  },
  {
    key: "subscription_downgraded",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.subscription_downgraded",
    required: false,
    editableFields: ["subject", "intro"],
    ...emailFields("subscription_downgraded"),
  },
  {
    key: "cancellation_confirmed",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.cancellation_confirmed",
    required: true,
    editableFields: ["subject", "intro"],
    ...emailFields("cancellation_confirmed"),
  },
  {
    key: "access_ended",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.access_ended",
    required: true,
    editableFields: ["subject", "intro"],
    ...emailFields("access_ended"),
  },
  {
    key: "seller_capacity_warning",
    audience: "tenant_admin",
    category: "capacity",
    status: "capacity_contract_only",
    coreEventHint: "sales_partner.seller_capacity_warning",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("seller_capacity_warning"),
  },
  {
    key: "seller_capacity_limit_reached",
    audience: "tenant_admin",
    category: "capacity",
    status: "capacity_contract_only",
    coreEventHint: "sales_partner.seller_capacity_limit_reached",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("seller_capacity_limit_reached"),
  },
  {
    key: "new_partner_application",
    audience: "tenant_admin",
    category: "lifecycle",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.new_partner_application",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("new_partner_application"),
  },
  {
    key: "payout_action_required",
    audience: "tenant_admin",
    category: "payment",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.payout_action_required",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("payout_action_required"),
  },
  {
    key: "invoice_receipt",
    audience: "buyer",
    category: "payment",
    /** Stripe owns payment receipts / refunds — Core must not duplicate. */
    status: "depends_agent1_billing",
    coreEventHint: "stripe.payment_receipt_owned_externally",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("invoice_receipt"),
  },
  {
    key: "payment_recovery",
    audience: "buyer",
    category: "payment",
    status: "depends_agent1_billing",
    coreEventHint: "agent1.billing.payment_recovery",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("payment_recovery"),
  },
  {
    key: "employee_invitation",
    audience: "employee",
    category: "lifecycle",
    status: "render_ready",
    coreEventHint: "sales_partner.employee_invitation",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("employee_invitation"),
  },
  {
    key: "employee_invitation_accepted",
    audience: "tenant_admin",
    category: "lifecycle",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.employee_invitation_accepted",
    required: false,
    editableFields: ["subject", "intro"],
    ...emailFields("employee_invitation_accepted"),
  },
  {
    key: "seller_capacity_reminder",
    audience: "tenant_admin",
    category: "capacity",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.seller_capacity_approaching",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    ...emailFields("seller_capacity_reminder"),
  },
];

export function getSalesPartnerEmailTemplate(
  key: string,
): SalesPartnerEmailTemplateDefinition | null {
  return SALES_PARTNER_EMAIL_TEMPLATES.find((t) => t.key === key) ?? null;
}

/** Merchant Sales Partner programs: exclude Academy/exam events without Academy contract. */
export function isMerchantProgramEmailTemplate(
  template: SalesPartnerEmailTemplateDefinition,
): boolean {
  return template.status !== "unsupported_without_academy_contract";
}

export function listMerchantProgramEmailTemplates(): SalesPartnerEmailTemplateDefinition[] {
  return SALES_PARTNER_EMAIL_TEMPLATES.filter(isMerchantProgramEmailTemplate);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export type RenderSalesPartnerEmailContentOverrides = {
  subject?: string;
  intro?: string;
  ctaLabel?: string;
  signature?: string;
  preheader?: string;
  heading?: string;
  logoPath?: string | null;
  logoAlt?: string;
  design?: {
    headerBackground: string;
    canvasBackground: string;
    bodyBackground: string;
    headingColor: string;
    bodyColor: string;
    buttonBackground: string;
    buttonTextColor: string;
    fontFamily: "system" | "serif" | "rounded";
    logoPlacement: "left" | "center";
    logoMaxWidthPx: number;
  };
  sections?: Array<{
    type: string;
    locked: boolean;
    visible: boolean;
    content: Record<string, string>;
  }>;
};

export type RenderSalesPartnerEmailInput = {
  templateKey: string;
  locale: string;
  branding: SalesPartnerWhiteLabelBranding;
  variables?: Record<string, string>;
  ctaHref?: string | null;
  /**
   * Tenant Email Studio draft overrides — never mutate Aipify Original templates.
   * Server renderer still appends the locked Aipify system footer.
   */
  contentOverrides?: RenderSalesPartnerEmailContentOverrides;
  /**
   * Promotional Growth Partner recruitment CTA in shared footer.
   * Default false — contractual/lifecycle notices stay neutral until
   * caller confirms marketing eligibility for the recipient.
   */
  marketingEligible?: boolean;
};

export type RenderSalesPartnerEmailResult =
  | {
      ok: true;
      subject: string;
      html: string;
      plainText: string;
      templateKey: string;
      sendActivated: false;
    }
  | { ok: false; reason: "unknown_template" | "unsafe_cta" | "missing_locale_copy" };

function pickLocale(map: Record<string, string>, locale: string): string {
  return (map[locale] ?? "").trim();
}

function applyVars(text: string, vars: Record<string, string>, escape = true): string {
  const resolved: Record<string, string> = { ...vars };
  if (vars.company_name && !vars.company) resolved.company = vars.company_name;
  if (vars.company && !vars.company_name) resolved.company_name = vars.company;
  const renderValue = (value: string) => (escape ? escapeHtml(value) : value);
  // {{key}} first (engine), then {key} (i18n subjects like partner_invited).
  return text
    .replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
      const value = resolved[key];
      return value == null ? "" : renderValue(String(value));
    })
    .replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
      const value = resolved[key];
      return value == null ? "" : renderValue(String(value));
    });
}

export function renderSalesPartnerSystemEmail(
  input: RenderSalesPartnerEmailInput,
): RenderSalesPartnerEmailResult {
  const template = getSalesPartnerEmailTemplate(input.templateKey);
  if (!template) return { ok: false, reason: "unknown_template" };

  let vars: Record<string, string> = { ...(input.variables ?? {}) };
  const overrides = input.contentOverrides;
  const subjectSource =
    overrides?.subject?.trim() || pickLocale(template.defaultSubject, input.locale);
  const introSource =
    overrides?.intro?.trim() || pickLocale(template.defaultIntro, input.locale);
  const ctaLabelSource =
    overrides?.ctaLabel?.trim() || pickLocale(template.defaultCtaLabel, input.locale);
  if (!subjectSource || !introSource || !ctaLabelSource) {
    return { ok: false, reason: "missing_locale_copy" };
  }
  const greetingRequired = [subjectSource, introSource, ctaLabelSource].some((source) =>
    /\{greeting\}|\{\{\s*greeting\s*\}\}/.test(source),
  );
  if (greetingRequired && !(vars.greeting ?? "").trim()) {
    const resolvedGreeting = resolveSellerInviteGreeting(
      input.locale,
      (vars.first_name || vars.seller_name || "").trim(),
    );
    if (!resolvedGreeting) {
      return { ok: false, reason: "missing_locale_copy" };
    }
    vars = { ...vars, greeting: resolvedGreeting };
  }
  const subject = applyVars(subjectSource, vars).replace(
    /&lt;|&gt;|&amp;|&quot;|&#39;/g,
    (m) =>
      ({ "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#39;": "'" } as Record<string, string>)[
        m
      ] ?? m,
  );
  const intro = applyVars(introSource, vars);
  const introPlain = applyVars(introSource, vars, false);
  const ctaLabel = applyVars(ctaLabelSource, vars);
  const signatureOverride = overrides?.signature?.trim()
    ? applyVars(overrides.signature.trim(), vars)
    : "";
  const preheader = overrides?.preheader?.trim()
    ? applyVars(overrides.preheader.trim(), vars)
    : "";
  const ctaHref = input.ctaHref?.trim() || null;
  if (ctaHref) {
    try {
      const u = new URL(ctaHref, "https://app.aipify.ai");
      if (u.protocol !== "https:" && !ctaHref.startsWith("/")) {
        return { ok: false, reason: "unsafe_cta" };
      }
    } catch {
      return { ok: false, reason: "unsafe_cta" };
    }
  }

  const systemFooter = renderAipifySystemEmailFooter({
    locale: input.locale,
    eligibility: input.marketingEligible
      ? marketingEmailFooterEligibility(true)
      : transactionalEmailFooterEligibility(),
    module: "sales_partner",
    contentKey: template.key,
  });

  const design = overrides?.design;
  const canvas = escapeHtml(design?.canvasBackground ?? "#F7F6F3");
  const bodyBg = escapeHtml(design?.bodyBackground ?? "#ffffff");
  const headerBg = escapeHtml(design?.headerBackground ?? input.branding.primaryColor);
  const headingColor = escapeHtml(design?.headingColor ?? "#172033");
  const bodyColor = escapeHtml(design?.bodyColor ?? "#344054");
  const buttonBg = escapeHtml(design?.buttonBackground ?? input.branding.primaryColor);
  const buttonFg = escapeHtml(design?.buttonTextColor ?? "#ffffff");
  const fontStack =
    design?.fontFamily === "serif"
      ? "Georgia,'Times New Roman',serif"
      : design?.fontFamily === "rounded"
        ? "ui-rounded,system-ui,-apple-system,sans-serif"
        : "system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
  const logoAlign = design?.logoPlacement === "center" ? "center" : "left";
  const logoMax = Math.min(320, Math.max(64, design?.logoMaxWidthPx ?? 160));

  const company = escapeHtml(input.branding.companyName);
  const program = escapeHtml(input.branding.programName);
  const support = input.branding.supportContact
    ? escapeHtml(input.branding.supportContact)
    : "";
  const terms = input.branding.termsUrl ? escapeHtml(input.branding.termsUrl) : "";
  const privacy = input.branding.privacyUrl ? escapeHtml(input.branding.privacyUrl) : "";

  const headingSource =
    overrides?.heading?.trim() || subjectSource;
  const heading = applyVars(headingSource, vars);

  const rawLogo = (overrides?.logoPath ?? input.branding.logoPath ?? "").trim();
  let logoHtml = "";
  if (rawLogo) {
    try {
      const u = new URL(rawLogo, "https://app.aipify.ai");
      const safe =
        u.protocol === "https:" ||
        (rawLogo.startsWith("/") && !rawLogo.startsWith("//"));
      if (safe) {
        const src = escapeHtml(rawLogo.startsWith("/") ? rawLogo : u.toString());
        const alt = escapeHtml(overrides?.logoAlt || input.branding.companyName);
        logoHtml = `<div style="text-align:${logoAlign};margin:0 0 16px;"><img src="${src}" alt="${alt}" width="${logoMax}" style="max-width:${logoMax}px;height:auto;display:inline-block;border:0;" /></div>`;
      }
    } catch {
      logoHtml = "";
    }
  }
  if (!logoHtml) {
    const initials = escapeHtml(
      input.branding.companyName
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]!.toUpperCase())
        .join("") || "A",
    );
    logoHtml = `<div style="text-align:${logoAlign};margin:0 0 16px;"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:48px;height:48px;padding:0 12px;border-radius:12px;background:#ffffff;color:${headerBg};font-weight:700;font-size:16px;">${initials}</span></div>`;
  }

  const ctaBlock =
    ctaHref && ctaLabel
      ? `<p style="margin:24px 0;"><a href="${escapeHtml(ctaHref)}" style="display:inline-block;background:${buttonBg};color:${buttonFg};padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;">${ctaLabel}</a></p>`
      : "";

  const signatureBlock = signatureOverride
    ? `<p style="margin:28px 0 0;font-size:13px;color:${bodyColor};white-space:pre-line;">${signatureOverride}</p>`
    : `<p style="margin:28px 0 0;font-size:13px;color:${bodyColor};">${company}${support ? `<br/>${support}` : ""}</p>`;

  const preheaderBlock = preheader
    ? `<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${preheader}</div>`
    : "";

  const sectionExtras = (overrides?.sections ?? [])
    .filter((s) => s.visible && !s.locked && s.type !== "aipify_footer")
    .map((s) => {
      if (s.type === "divider") {
        return `<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />`;
      }
      if (s.type === "contact" && s.content.contactLine) {
        return `<p style="margin:12px 0;font-size:13px;color:${bodyColor};">${escapeHtml(s.content.contactLine)}</p>`;
      }
      if (s.type === "product_card" && (s.content.productName || s.content.productNote)) {
        return `<div style="margin:16px 0;padding:12px;border:1px solid #e2e8f0;border-radius:12px;"><strong style="color:${headingColor};">${escapeHtml(s.content.productName || "")}</strong><p style="margin:6px 0 0;font-size:13px;color:${bodyColor};">${escapeHtml(s.content.productNote || "")}</p></div>`;
      }
      if (s.type === "commission" && s.content.label) {
        return `<p style="margin:12px 0;font-size:13px;color:${bodyColor};"><strong>${escapeHtml(s.content.label)}</strong>${s.content.amountHint ? ` — ${escapeHtml(s.content.amountHint)}` : ""}</p>`;
      }
      if (s.type === "stats" && s.content.label) {
        return `<p style="margin:12px 0;font-size:13px;color:${bodyColor};"><strong>${escapeHtml(s.content.label)}</strong>${s.content.valueHint ? `: ${escapeHtml(s.content.valueHint)}` : ""}</p>`;
      }
      if (s.type === "social" && s.content.networks) {
        return `<p style="margin:12px 0;font-size:12px;color:${bodyColor};">${escapeHtml(s.content.networks)}</p>`;
      }
      if (s.type === "image" && s.content.imageUrl) {
        try {
          const u = new URL(s.content.imageUrl);
          if (u.protocol === "https:") {
            return `<div style="margin:16px 0;"><img src="${escapeHtml(u.toString())}" alt="${escapeHtml(s.content.alt || "")}" style="max-width:100%;height:auto;border:0;" /></div>`;
          }
        } catch {
          return "";
        }
      }
      return "";
    })
    .filter(Boolean)
    .join("");

  const html = `<!DOCTYPE html><html><body style="margin:0;background:${canvas};font-family:${fontStack};color:${bodyColor};">
  ${preheaderBlock}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${canvas};padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:${bodyBg};border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
        <tr><td style="background:${headerBg};padding:20px 24px;">
          ${logoHtml}
          <p style="margin:0;font-size:12px;color:#ffffff;opacity:0.9;text-transform:uppercase;letter-spacing:0.04em;">${program}</p>
        </td></tr>
        <tr><td style="padding:28px 24px;">
          <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:${headingColor};">${heading}</h1>
          <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:${bodyColor};white-space:pre-line;">${intro}</p>
          ${sectionExtras}
          ${ctaBlock}
          ${signatureBlock}
          <p style="margin:12px 0 0;font-size:11px;color:#94a3b8;">
            ${terms ? `<a href="${terms}" style="color:#94a3b8;">Terms</a>` : ""}
            ${terms && privacy ? " · " : ""}
            ${privacy ? `<a href="${privacy}" style="color:#94a3b8;">Privacy</a>` : ""}
          </p>
        </td></tr>
        <tr><td style="padding:0 24px 20px;background:${bodyBg};">
          ${systemFooter.html}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const plainText = [
    subject,
    preheader ? `\n${preheader}` : "",
    "",
    headingSource !== subjectSource ? applyVars(headingSource, vars, false) : "",
    introPlain,
    ctaHref ? `\n${ctaLabel}: ${ctaHref}` : "",
    "",
    signatureOverride || company,
    signatureOverride ? "" : support,
    systemFooter.plainText.trim(),
  ]
    .filter((line) => line !== "")
    .join("\n");

  return {
    ok: true,
    subject,
    html,
    plainText,
    templateKey: template.key,
    sendActivated: false,
  };
}
