/**
 * Localized merchant seller message email preview only.
 * Never sends. Verified company sender + reply-to required for a future
 * bounded Staging transport YES. No Academy/exam templates. No public support@ exposure.
 */

export const TENANT_SELLER_EMAIL_SEND_ACTIVATED = false as const;

export type TenantSellerEmailTemplateKey =
  | "message_received"
  | "announcement_published";

export type TenantSellerEmailPreviewInput = {
  templateKey: TenantSellerEmailTemplateKey;
  locale: string;
  companyDisplayName: string;
  verifiedFrom: string | null;
  verifiedReplyTo: string | null;
  subjectVars?: Record<string, string>;
  bodyVars?: Record<string, string>;
};

export type TenantSellerEmailPreview =
  | {
      ok: true;
      send: false;
      locale: string;
      from: string;
      replyTo: string;
      subject: string;
      bodyPreview: string;
      templateKey: TenantSellerEmailTemplateKey;
    }
  | { ok: false; reason: string; send: false };

const SUBJECTS: Record<TenantSellerEmailTemplateKey, Record<string, string>> = {
  message_received: {
    en: "New message from {{company}}",
    no: "Ny melding fra {{company}}",
    sv: "Nytt meddelande från {{company}}",
    da: "Ny besked fra {{company}}",
    pl: "Nowa wiadomość od {{company}}",
    uk: "Нове повідомлення від {{company}}",
    es: "Nuevo mensaje de {{company}}",
  },
  announcement_published: {
    en: "Announcement from {{company}}",
    no: "Kunngjøring fra {{company}}",
    sv: "Meddelande från {{company}}",
    da: "Meddelelse fra {{company}}",
    pl: "Ogłoszenie od {{company}}",
    uk: "Оголошення від {{company}}",
    es: "Anuncio de {{company}}",
  },
};

const BODIES: Record<TenantSellerEmailTemplateKey, Record<string, string>> = {
  message_received: {
    en: "You have a new seller message. Open your Sales Partner inbox to reply.",
    no: "Du har en ny selgermelding. Åpne Sales Partner-innboksen for å svare.",
    sv: "Du har ett nytt säljarmeddelande. Öppna Sales Partner-inkorgen för att svara.",
    da: "Du har en ny sælgerbesked. Åbn Sales Partner-indbakken for at svare.",
    pl: "Masz nową wiadomość sprzedawcy. Otwórz skrzynkę Sales Partner, aby odpowiedzieć.",
    uk: "У вас нове повідомлення продавця. Відкрийте скриньку Sales Partner, щоб відповісти.",
    es: "Tienes un nuevo mensaje de vendedor. Abre la bandeja de Sales Partner para responder.",
  },
  announcement_published: {
    en: "A company announcement is available in your seller inbox.",
    no: "En bedriftskunngjøring er tilgjengelig i selgerinnboksen din.",
    sv: "Ett företagsmeddelande finns i din säljarinkorg.",
    da: "En virksomhedsmeddelelse er tilgængelig i din sælgerindbakke.",
    pl: "Ogłoszenie firmowe jest dostępne w skrzynce sprzedawcy.",
    uk: "Оголошення компанії доступне у вашій скриньці продавця.",
    es: "Hay un anuncio de la empresa en tu bandeja de vendedor.",
  },
};

function normalizeLocale(raw: string): string {
  const base = raw.trim().toLowerCase().split("-")[0] ?? "";
  if (!base) return "";
  if (base === "nb" || base === "nn") return "no";
  return base;
}

function applyVars(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? "");
}

function isVerifiedCompanyAddress(address: string | null | undefined): address is string {
  if (!address) return false;
  const trimmed = address.trim().toLowerCase();
  if (!trimmed.includes("@")) return false;
  if (trimmed === "support@aipify.ai") return false;
  if (trimmed.endsWith("@aipify.com")) return false;
  return true;
}

export function previewTenantSellerEmail(
  input: TenantSellerEmailPreviewInput,
): TenantSellerEmailPreview {
  if (TENANT_SELLER_EMAIL_SEND_ACTIVATED) {
    return { ok: false, reason: "send_flag_must_stay_false_until_yes", send: false };
  }
  if (!isVerifiedCompanyAddress(input.verifiedFrom)) {
    return { ok: false, reason: "verified_from_required", send: false };
  }
  if (!isVerifiedCompanyAddress(input.verifiedReplyTo)) {
    return { ok: false, reason: "verified_reply_to_required", send: false };
  }

  const locale = normalizeLocale(input.locale);
  const subjectMap = SUBJECTS[input.templateKey];
  const bodyMap = BODIES[input.templateKey];
  const subjectTemplate = (subjectMap[locale] ?? "").trim();
  const bodyTemplate = (bodyMap[locale] ?? "").trim();
  if (!subjectTemplate || !bodyTemplate) {
    return { ok: false, reason: "missing_locale_copy", send: false };
  }
  const vars = {
    company: input.companyDisplayName.trim() || "Company",
    ...(input.subjectVars ?? {}),
    ...(input.bodyVars ?? {}),
  };

  return {
    ok: true,
    send: false,
    locale,
    from: input.verifiedFrom.trim(),
    replyTo: input.verifiedReplyTo.trim(),
    subject: applyVars(subjectTemplate, vars),
    bodyPreview: applyVars(bodyTemplate, vars),
    templateKey: input.templateKey,
  };
}
