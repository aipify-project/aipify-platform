/**
 * Standard Sales Partner commercial email library — reusable across tenants.
 * Transport/outbox owned by existing Core; send stays fail-closed here.
 * Event names are semantic; Core mapping documented per template.
 */

import { renderProductOfAipifyFooter } from "@/lib/aipify-product-attribution";
import type { SalesPartnerWhiteLabelBranding } from "./white-label";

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
  | "capacity_contract_only";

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

const EN = "en";
const NO = "no";

function i18n(en: string, no: string): Record<string, string> {
  return { [EN]: en, [NO]: no, sv: en, da: en, pl: en, uk: en, es: en };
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
    defaultSubject: i18n("We received your partner application", "Vi har mottatt partnersøknaden din"),
    defaultIntro: i18n(
      "Thank you for applying. We will review your application and follow up soon.",
      "Takk for søknaden. Vi vurderer den og følger opp snart.",
    ),
    defaultCtaLabel: i18n("View status", "Se status"),
  },
  {
    key: "partner_application_approved",
    audience: "seller",
    category: "lifecycle",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.partner_application_approved",
    required: false,
    editableFields: ["subject", "intro", "signature", "cta_label"],
    defaultSubject: i18n("Your partner application was approved", "Partnersøknaden din er godkjent"),
    defaultIntro: i18n(
      "Welcome aboard. Your seller access is ready when activation completes.",
      "Velkommen. Selgertilgang er klar når aktiveringen er fullført.",
    ),
    defaultCtaLabel: i18n("Open seller portal", "Åpne selgerportalen"),
  },
  {
    key: "partner_application_rejected",
    audience: "seller",
    category: "lifecycle",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.partner_application_rejected",
    required: false,
    editableFields: ["subject", "intro", "signature"],
    defaultSubject: i18n("Update on your partner application", "Oppdatering om partnersøknaden din"),
    defaultIntro: i18n(
      "We cannot approve your application at this time. Contact support if you need clarification.",
      "Vi kan ikke godkjenne søknaden nå. Kontakt support hvis du trenger avklaring.",
    ),
    defaultCtaLabel: i18n("Contact support", "Kontakt support"),
  },
  {
    key: "partner_invited",
    audience: "seller",
    category: "lifecycle",
    status: "render_ready",
    coreEventHint: "sales_partner.partner_invited",
    required: true,
    editableFields: ["subject", "intro", "signature", "cta_label"],
    defaultSubject: i18n("You are invited to join as a sales partner", "Du er invitert som salgspartner"),
    defaultIntro: i18n(
      "Use the secure one-time link to accept your invitation. The link expires for your security.",
      "Bruk den sikre engangslenken for å akseptere invitasjonen. Lenken utløper av sikkerhetshensyn.",
    ),
    defaultCtaLabel: i18n("Accept invitation", "Aksepter invitasjon"),
  },
  {
    key: "partner_welcome",
    audience: "seller",
    category: "lifecycle",
    status: "render_ready",
    coreEventHint: "sales_partner.partner_welcome",
    required: true,
    editableFields: ["subject", "intro", "signature", "cta_label"],
    defaultSubject: i18n("Welcome — your seller account is active", "Velkommen — selgerkontoen din er aktiv"),
    defaultIntro: i18n(
      "Your seller account is active. Open the portal to start with products, materials, and links.",
      "Selgerkontoen din er aktiv. Åpne portalen for produkter, materiell og lenker.",
    ),
    defaultCtaLabel: i18n("Open portal", "Åpne portal"),
  },
  {
    key: "academy_completed",
    audience: "seller",
    category: "academy",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.academy_completed",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Academy completed", "Academy fullført"),
    defaultIntro: i18n("You completed the required academy training.", "Du har fullført nødvendig Academy-opplæring."),
    defaultCtaLabel: i18n("View certificate", "Se sertifikat"),
  },
  {
    key: "sale_registered",
    audience: "seller",
    category: "commission",
    status: "render_ready",
    coreEventHint: "sales_partner.sale_registered",
    required: false,
    editableFields: ["subject", "intro"],
    defaultSubject: i18n("Sale registered", "Salg registrert"),
    defaultIntro: i18n(
      "A sale was registered on your attribution. Commission follows the program lifecycle when earned.",
      "Et salg er registrert på din attribusjon. Provisjon følger programmets livssyklus når den er opptjent.",
    ),
    defaultCtaLabel: i18n("View sales", "Se salg"),
  },
  {
    key: "first_qualifying_sale",
    audience: "seller",
    category: "commission",
    status: "render_ready",
    coreEventHint: "sales_partner.first_qualifying_sale",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("First qualifying sale", "Første kvalifiserende salg"),
    defaultIntro: i18n(
      "Your first qualifying sale is recorded. Keep using your personal sales link.",
      "Ditt første kvalifiserende salg er registrert. Fortsett å bruke din personlige salgslenke.",
    ),
    defaultCtaLabel: i18n("View details", "Se detaljer"),
  },
  {
    key: "commission_earned",
    audience: "seller",
    category: "commission",
    status: "render_ready",
    coreEventHint: "sales_partner.commission_earned",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Commission earned", "Provisjon opptjent"),
    defaultIntro: i18n(
      "Commission was earned on a qualifying paid period. Registered or pending sales are not listed here.",
      "Provisjon er opptjent for en kvalifiserende betalt periode. Registrerte eller ventende salg vises ikke her.",
    ),
    defaultCtaLabel: i18n("View commissions", "Se provisjoner"),
  },
  {
    key: "commission_adjusted",
    audience: "seller",
    category: "commission",
    status: "render_ready",
    coreEventHint: "sales_partner.commission_adjusted",
    required: true,
    editableFields: ["subject", "intro"],
    defaultSubject: i18n("Commission adjusted", "Provisjon justert"),
    defaultIntro: i18n(
      "A commission entry was adjusted (refund, chargeback, or correction). History is retained.",
      "En provisjonspost er justert (refusjon, chargeback eller korreksjon). Historikk beholdes.",
    ),
    defaultCtaLabel: i18n("View history", "Se historikk"),
  },
  {
    key: "commission_paid",
    audience: "seller",
    category: "commission",
    status: "render_ready",
    coreEventHint: "sales_partner.commission_paid",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Commission paid", "Provisjon utbetalt"),
    defaultIntro: i18n(
      "A confirmed payout was completed. Planned or earned-only amounts are not paid notices.",
      "En bekreftet utbetaling er gjennomført. Planlagte eller kun opptjente beløp er ikke utbetalingsvarsler.",
    ),
    defaultCtaLabel: i18n("Open payouts", "Åpne utbetalinger"),
  },
  {
    key: "payment_details_required",
    audience: "seller",
    category: "payment",
    status: "render_ready",
    coreEventHint: "sales_partner.payment_details_required",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Payment details required", "Utbetalingsdetaljer kreves"),
    defaultIntro: i18n(
      "Add payout details in the secure panel. Bank details are never included in this email.",
      "Legg inn utbetalingsdetaljer i det sikre panelet. Bankdetaljer sendes aldri i denne e-posten.",
    ),
    defaultCtaLabel: i18n("Update payment details", "Oppdater utbetalingsdetaljer"),
  },
  {
    key: "marketing_material_published",
    audience: "seller",
    category: "optional",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.marketing_material_published",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("New marketing material available", "Nytt markedsmateriell tilgjengelig"),
    defaultIntro: i18n(
      "New approved marketing material is published for your program.",
      "Nytt godkjent markedsmateriell er publisert for programmet ditt.",
    ),
    defaultCtaLabel: i18n("Open materials", "Åpne materiell"),
  },
  {
    key: "announcement_published",
    audience: "seller",
    category: "communication",
    status: "depends_agent3_messaging",
    coreEventHint: "sales_partner.announcement_published",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("New announcement", "Ny kunngjøring"),
    defaultIntro: i18n("A program announcement was published.", "En programkunngjøring er publisert."),
    defaultCtaLabel: i18n("Read announcement", "Les kunngjøring"),
  },
  {
    key: "message_received",
    audience: "seller",
    category: "communication",
    status: "depends_agent3_messaging",
    coreEventHint: "sales_partner.message_received",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("New message", "Ny melding"),
    defaultIntro: i18n("You have a new message in the seller portal.", "Du har en ny melding i selgerportalen."),
    defaultCtaLabel: i18n("Open messages", "Åpne meldinger"),
  },
  {
    key: "partner_suspended",
    audience: "seller",
    category: "lifecycle",
    status: "render_ready",
    coreEventHint: "sales_partner.partner_suspended",
    required: true,
    editableFields: ["subject", "intro"],
    defaultSubject: i18n("Seller access suspended", "Selgertilgang suspendert"),
    defaultIntro: i18n(
      "Your seller access was suspended. Contact your program administrator for next steps.",
      "Selgertilgangen din er suspendert. Kontakt programadministrator for videre steg.",
    ),
    defaultCtaLabel: i18n("Contact admin", "Kontakt admin"),
  },
  {
    key: "partner_reactivated",
    audience: "seller",
    category: "lifecycle",
    status: "render_ready",
    coreEventHint: "sales_partner.partner_reactivated",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Seller access restored", "Selgertilgang gjenopprettet"),
    defaultIntro: i18n("Your seller access is active again.", "Selgertilgangen din er aktiv igjen."),
    defaultCtaLabel: i18n("Open portal", "Åpne portal"),
  },
  {
    key: "sales_partner_subscription_welcome",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.subscription_welcome",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Sales Partner is ready for your organization", "Sales Partner er klar for organisasjonen"),
    defaultIntro: i18n(
      "Payment and entitlement are confirmed. Open admin to invite sellers and configure branding.",
      "Betaling og rettigheter er bekreftet. Åpne admin for å invitere selgere og sette merkevare.",
    ),
    defaultCtaLabel: i18n("Open admin", "Åpne admin"),
  },
  {
    key: "subscription_payment_failed",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.subscription_payment_failed",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Payment failed for Sales Partner", "Betaling feilet for Sales Partner"),
    defaultIntro: i18n(
      "We could not process the latest payment. Update billing to keep access.",
      "Vi kunne ikke behandle siste betaling. Oppdater fakturering for å beholde tilgang.",
    ),
    defaultCtaLabel: i18n("Update billing", "Oppdater fakturering"),
  },
  {
    key: "subscription_renewed",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.subscription_renewed",
    required: false,
    editableFields: ["subject", "intro"],
    defaultSubject: i18n("Sales Partner renewed", "Sales Partner fornyet"),
    defaultIntro: i18n("Your Sales Partner subscription renewed successfully.", "Sales Partner-abonnementet er fornyet."),
    defaultCtaLabel: i18n("View subscription", "Se abonnement"),
  },
  {
    key: "subscription_upgraded",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.subscription_upgraded",
    required: false,
    editableFields: ["subject", "intro"],
    defaultSubject: i18n("Sales Partner upgraded", "Sales Partner oppgradert"),
    defaultIntro: i18n(
      "Your plan capacity change is now effective.",
      "Endringen i plankapasitet er nå aktiv.",
    ),
    defaultCtaLabel: i18n("View plan", "Se plan"),
  },
  {
    key: "subscription_downgraded",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.subscription_downgraded",
    required: false,
    editableFields: ["subject", "intro"],
    defaultSubject: i18n("Sales Partner plan changed", "Sales Partner-plan endret"),
    defaultIntro: i18n(
      "Your plan capacity change is now effective.",
      "Endringen i plankapasitet er nå aktiv.",
    ),
    defaultCtaLabel: i18n("View plan", "Se plan"),
  },
  {
    key: "cancellation_confirmed",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.cancellation_confirmed",
    required: true,
    editableFields: ["subject", "intro"],
    defaultSubject: i18n("Cancellation confirmed", "Kansellering bekreftet"),
    defaultIntro: i18n(
      "Cancellation is confirmed. Access ends according to your agreement status.",
      "Kansellering er bekreftet. Tilgang avsluttes i henhold til avtalestatus.",
    ),
    defaultCtaLabel: i18n("View billing", "Se fakturering"),
  },
  {
    key: "access_ended",
    audience: "tenant_admin",
    category: "subscription",
    status: "depends_agent1_billing",
    coreEventHint: "sales_partner.access_ended",
    required: true,
    editableFields: ["subject", "intro"],
    defaultSubject: i18n("Sales Partner access ended", "Sales Partner-tilgang avsluttet"),
    defaultIntro: i18n(
      "Access to Sales Partner has ended for this organization.",
      "Tilgang til Sales Partner er avsluttet for denne organisasjonen.",
    ),
    defaultCtaLabel: i18n("View options", "Se alternativer"),
  },
  {
    key: "seller_capacity_warning",
    audience: "tenant_admin",
    category: "capacity",
    status: "capacity_contract_only",
    coreEventHint: "sales_partner.seller_capacity_warning",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Seller capacity almost full", "Selgerkapasitet nesten full"),
    defaultIntro: i18n(
      "Active sellers are near your plan limit. Review capacity before inviting more.",
      "Aktive selgere nærmer seg planens grense. Vurder kapasitet før du inviterer flere.",
    ),
    defaultCtaLabel: i18n("Review capacity", "Se kapasitet"),
  },
  {
    key: "seller_capacity_limit_reached",
    audience: "tenant_admin",
    category: "capacity",
    status: "capacity_contract_only",
    coreEventHint: "sales_partner.seller_capacity_limit_reached",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Seller capacity reached", "Selgerkapasitet nådd"),
    defaultIntro: i18n(
      "No additional sellers can be activated until capacity changes.",
      "Ingen flere selgere kan aktiveres før kapasiteten endres.",
    ),
    defaultCtaLabel: i18n("Manage plan", "Administrer plan"),
  },
  {
    key: "new_partner_application",
    audience: "tenant_admin",
    category: "lifecycle",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.new_partner_application",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("New partner application", "Ny partnersøknad"),
    defaultIntro: i18n("A new seller application is waiting for review.", "En ny selgersøknad venter på vurdering."),
    defaultCtaLabel: i18n("Review application", "Vurder søknad"),
  },
  {
    key: "payout_action_required",
    audience: "tenant_admin",
    category: "payment",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.payout_action_required",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Payout action required", "Utbetaling krever handling"),
    defaultIntro: i18n(
      "A payout step needs administrator attention.",
      "Et utbetalingssteg krever handling fra administrator.",
    ),
    defaultCtaLabel: i18n("Open payouts", "Åpne utbetalinger"),
  },
  {
    key: "invoice_receipt",
    audience: "buyer",
    category: "payment",
    status: "depends_agent1_billing",
    coreEventHint: "agent1.billing.invoice_issued",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Your invoice from {{brand}}", "Faktura fra {{brand}}"),
    defaultIntro: i18n(
      "Your invoice is ready. Billing amounts come from the commercial source of record — Aipify prepares the notice; payment status follows confirmed billing.",
      "Fakturaen din er klar. Beløp kommer fra kommersiell kilde — Aipify forbereder varselet; betalingsstatus følger bekreftet fakturering.",
    ),
    defaultCtaLabel: i18n("View invoice", "Se faktura"),
  },
  {
    key: "payment_recovery",
    audience: "buyer",
    category: "payment",
    status: "depends_agent1_billing",
    coreEventHint: "agent1.billing.payment_recovery",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Payment needs attention — {{brand}}", "Betaling trenger oppmerksomhet — {{brand}}"),
    defaultIntro: i18n(
      "A payment step needs attention. Access follows your agreement terms after confirmed recovery — no pressure language.",
      "Et betalingssteg trenger oppmerksomhet. Tilgang følger avtalen etter bekreftet gjenoppretting — uten press.",
    ),
    defaultCtaLabel: i18n("Update payment", "Oppdater betaling"),
  },
  {
    key: "employee_invitation",
    audience: "employee",
    category: "lifecycle",
    status: "render_ready",
    coreEventHint: "sales_partner.employee_invitation",
    required: true,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("You are invited to {{brand}}", "Du er invitert til {{brand}}"),
    defaultIntro: i18n(
      "You have been invited to join the workspace. Accept when ready — Aipify will guide the next step.",
      "Du er invitert til arbeidsområdet. Godta når du er klar — Aipify veileder neste steg.",
    ),
    defaultCtaLabel: i18n("Accept invitation", "Godta invitasjon"),
  },
  {
    key: "employee_invitation_accepted",
    audience: "tenant_admin",
    category: "lifecycle",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.employee_invitation_accepted",
    required: false,
    editableFields: ["subject", "intro"],
    defaultSubject: i18n("Invitation accepted", "Invitasjon godtatt"),
    defaultIntro: i18n(
      "An invited teammate accepted and can now use licensed access.",
      "En invitert kollega har godtatt og kan nå bruke lisensiert tilgang.",
    ),
    defaultCtaLabel: i18n("Open team", "Åpne team"),
  },
  {
    key: "seller_capacity_reminder",
    audience: "tenant_admin",
    category: "capacity",
    status: "optional_when_flow_exists",
    coreEventHint: "sales_partner.seller_capacity_approaching",
    required: false,
    editableFields: ["subject", "intro", "cta_label"],
    defaultSubject: i18n("Seller capacity is nearly full", "Selgerkapasitet er nesten full"),
    defaultIntro: i18n(
      "Your active seller seats are approaching the package limit. Review capacity before onboarding more sellers.",
      "Aktive selgerplasser nærmer seg pakkegrensen. Se over kapasitet før flere selgere onboarde.",
    ),
    defaultCtaLabel: i18n("Review capacity", "Se kapasitet"),
  },
];

export function getSalesPartnerEmailTemplate(
  key: string,
): SalesPartnerEmailTemplateDefinition | null {
  return SALES_PARTNER_EMAIL_TEMPLATES.find((t) => t.key === key) ?? null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export type RenderSalesPartnerEmailInput = {
  templateKey: string;
  locale: string;
  branding: SalesPartnerWhiteLabelBranding;
  variables?: Record<string, string>;
  ctaHref?: string | null;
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
  | { ok: false; reason: "unknown_template" | "unsafe_cta" };

function pickLocale(map: Record<string, string>, locale: string): string {
  return map[locale] || map.en || Object.values(map)[0] || "";
}

function applyVars(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    const value = vars[key];
    return value == null ? "" : escapeHtml(String(value));
  });
}

export function renderSalesPartnerSystemEmail(
  input: RenderSalesPartnerEmailInput,
): RenderSalesPartnerEmailResult {
  const template = getSalesPartnerEmailTemplate(input.templateKey);
  if (!template) return { ok: false, reason: "unknown_template" };

  const vars = input.variables ?? {};
  const subject = applyVars(pickLocale(template.defaultSubject, input.locale), vars).replace(
    /&lt;|&gt;|&amp;|&quot;|&#39;/g,
    (m) =>
      ({ "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#39;": "'" } as Record<string, string>)[
        m
      ] ?? m,
  );
  const intro = applyVars(pickLocale(template.defaultIntro, input.locale), vars);
  const ctaLabel = applyVars(pickLocale(template.defaultCtaLabel, input.locale), vars);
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

  const attribution = renderProductOfAipifyFooter({
    module: "sales_partner",
    channel: "email",
    placement: "email_footer",
    contentKey: template.key,
  });

  const primary = escapeHtml(input.branding.primaryColor);
  const company = escapeHtml(input.branding.companyName);
  const program = escapeHtml(input.branding.programName);
  const support = input.branding.supportContact
    ? escapeHtml(input.branding.supportContact)
    : "";
  const terms = input.branding.termsUrl ? escapeHtml(input.branding.termsUrl) : "";
  const privacy = input.branding.privacyUrl ? escapeHtml(input.branding.privacyUrl) : "";

  const ctaBlock =
    ctaHref && ctaLabel
      ? `<p style="margin:24px 0;"><a href="${escapeHtml(ctaHref)}" style="display:inline-block;background:${primary};color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;">${ctaLabel}</a></p>`
      : "";

  const html = `<!DOCTYPE html><html><body style="margin:0;background:#F7F6F3;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7F6F3;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;padding:28px 24px;border:1px solid #e2e8f0;">
        <tr><td>
          <p style="margin:0 0 4px;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:0.04em;">${program}</p>
          <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0f172a;">${escapeHtml(subject)}</h1>
          <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">${intro}</p>
          ${ctaBlock}
          <p style="margin:28px 0 0;font-size:13px;color:#475569;">${company}${support ? `<br/>${support}` : ""}</p>
          <p style="margin:12px 0 0;font-size:11px;color:#94a3b8;">
            ${terms ? `<a href="${terms}" style="color:#94a3b8;">Terms</a>` : ""}
            ${terms && privacy ? " · " : ""}
            ${privacy ? `<a href="${privacy}" style="color:#94a3b8;">Privacy</a>` : ""}
          </p>
          ${attribution?.html ?? ""}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const plainText = [
    subject,
    "",
    pickLocale(template.defaultIntro, input.locale),
    ctaHref ? `\n${ctaLabel}: ${ctaHref}` : "",
    "",
    company,
    support,
    attribution?.plainText?.trim() ?? "Product of Aipify\nhttps://aipify.ai/",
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
