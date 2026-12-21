/**
 * Localized customer-facing Support email copy.
 * A requested locale without copy fails closed. An omitted locale uses English
 * so customer mail still delivers. Admin notify remains operator English.
 */

export const SUPPORT_EMAIL_COPY_LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;
export type SupportEmailCopyLocale = (typeof SUPPORT_EMAIL_COPY_LOCALES)[number];

export type SupportEmailCopy = {
  subjectUpdate: string;
  subjectReceived: string;
  subjectClosed: string;
  subjectReopened: string;
  subjectDefault: string;
  defaultUpdateBody: string;
  guestReplyLink: string;
  ticketFooter: string;
  greetingNamed: string;
  greetingAnonymous: string;
  intakeReceived: string;
  intakeSubject: string;
  intakeFollowUp: string;
  intakeSignOff: string;
};

const COPY: Record<SupportEmailCopyLocale, SupportEmailCopy> = {
  en: {
    subjectUpdate: "Aipify Support — update on {ticket}",
    subjectReceived: "Aipify Support — we received {ticket}",
    subjectClosed: "Aipify Support — {ticket} closed",
    subjectReopened: "Aipify Support — {ticket} reopened",
    subjectDefault: "Aipify Support — {ticket}",
    defaultUpdateBody:
      "Your Aipify Support ticket {ticket} has a new update. Sign in to view the full conversation.",
    guestReplyLink: "Secure reply link",
    ticketFooter: "Ticket {ticket} · {legalEntity}",
    greetingNamed: "Hello {name},",
    greetingAnonymous: "Hello,",
    intakeReceived: "We received your request and registered it as {ticket}.",
    intakeSubject: "Subject: {subject}",
    intakeFollowUp:
      "Aipify Support will follow up. You can reply using the secure link in later messages when available.",
    intakeSignOff: "— Aipify Support",
  },
  no: {
    subjectUpdate: "Aipify kundeservice — oppdatering om {ticket}",
    subjectReceived: "Aipify kundeservice — vi har mottatt {ticket}",
    subjectClosed: "Aipify kundeservice — {ticket} er avsluttet",
    subjectReopened: "Aipify kundeservice — {ticket} er gjenåpnet",
    subjectDefault: "Aipify kundeservice — {ticket}",
    defaultUpdateBody:
      "Kundeservicesaken {ticket} har en ny oppdatering. Logg inn for å se hele samtalen.",
    guestReplyLink: "Sikker svarlenke",
    ticketFooter: "Sak {ticket} · {legalEntity}",
    greetingNamed: "Hei {name},",
    greetingAnonymous: "Hei,",
    intakeReceived: "Vi har mottatt henvendelsen din og registrert den som {ticket}.",
    intakeSubject: "Emne: {subject}",
    intakeFollowUp:
      "Aipify kundeservice følger opp. Du kan svare via den sikre lenken i senere meldinger når den er tilgjengelig.",
    intakeSignOff: "— Aipify kundeservice",
  },
  sv: {
    subjectUpdate: "Aipify kundservice — uppdatering om {ticket}",
    subjectReceived: "Aipify kundservice — vi har tagit emot {ticket}",
    subjectClosed: "Aipify kundservice — {ticket} är avslutad",
    subjectReopened: "Aipify kundservice — {ticket} är återöppnad",
    subjectDefault: "Aipify kundservice — {ticket}",
    defaultUpdateBody:
      "Kundserviceärendet {ticket} har en ny uppdatering. Logga in för att se hela konversationen.",
    guestReplyLink: "Säker svarslänk",
    ticketFooter: "Ärende {ticket} · {legalEntity}",
    greetingNamed: "Hej {name},",
    greetingAnonymous: "Hej,",
    intakeReceived: "Vi har tagit emot din förfrågan och registrerat den som {ticket}.",
    intakeSubject: "Ämne: {subject}",
    intakeFollowUp:
      "Aipify kundservice följer upp. Du kan svara via den säkra länken i senare meddelanden när den finns tillgänglig.",
    intakeSignOff: "— Aipify kundservice",
  },
  da: {
    subjectUpdate: "Aipify kundeservice — opdatering om {ticket}",
    subjectReceived: "Aipify kundeservice — vi har modtaget {ticket}",
    subjectClosed: "Aipify kundeservice — {ticket} er afsluttet",
    subjectReopened: "Aipify kundeservice — {ticket} er genåbnet",
    subjectDefault: "Aipify kundeservice — {ticket}",
    defaultUpdateBody:
      "Kundeservicesagen {ticket} har en ny opdatering. Log ind for at se hele samtalen.",
    guestReplyLink: "Sikkert svarlink",
    ticketFooter: "Sag {ticket} · {legalEntity}",
    greetingNamed: "Hej {name},",
    greetingAnonymous: "Hej,",
    intakeReceived: "Vi har modtaget din henvendelse og registreret den som {ticket}.",
    intakeSubject: "Emne: {subject}",
    intakeFollowUp:
      "Aipify kundeservice følger op. Du kan svare via det sikre link i senere beskeder, når det er tilgængeligt.",
    intakeSignOff: "— Aipify kundeservice",
  },
  pl: {
    subjectUpdate: "Obsługa klienta Aipify — aktualizacja sprawy {ticket}",
    subjectReceived: "Obsługa klienta Aipify — otrzymaliśmy {ticket}",
    subjectClosed: "Obsługa klienta Aipify — sprawa {ticket} została zamknięta",
    subjectReopened: "Obsługa klienta Aipify — sprawa {ticket} została ponownie otwarta",
    subjectDefault: "Obsługa klienta Aipify — {ticket}",
    defaultUpdateBody:
      "Sprawa {ticket} ma nową aktualizację. Zaloguj się, aby zobaczyć całą rozmowę.",
    guestReplyLink: "Bezpieczny link odpowiedzi",
    ticketFooter: "Sprawa {ticket} · {legalEntity}",
    greetingNamed: "Witaj {name},",
    greetingAnonymous: "Witaj,",
    intakeReceived: "Otrzymaliśmy Twoje zgłoszenie i zarejestrowaliśmy je jako {ticket}.",
    intakeSubject: "Temat: {subject}",
    intakeFollowUp:
      "Obsługa klienta Aipify odpowie w tej sprawie. Możesz odpowiedzieć przez bezpieczny link w późniejszych wiadomościach, gdy będzie dostępny.",
    intakeSignOff: "— Obsługa klienta Aipify",
  },
  uk: {
    subjectUpdate: "Підтримка клієнтів Aipify — оновлення щодо {ticket}",
    subjectReceived: "Підтримка клієнтів Aipify — ми отримали {ticket}",
    subjectClosed: "Підтримка клієнтів Aipify — звернення {ticket} закрито",
    subjectReopened: "Підтримка клієнтів Aipify — звернення {ticket} знову відкрито",
    subjectDefault: "Підтримка клієнтів Aipify — {ticket}",
    defaultUpdateBody:
      "У зверненні {ticket} є нове оновлення. Увійдіть, щоб переглянути всю розмову.",
    guestReplyLink: "Безпечне посилання для відповіді",
    ticketFooter: "Звернення {ticket} · {legalEntity}",
    greetingNamed: "Вітаємо, {name}!",
    greetingAnonymous: "Вітаємо!",
    intakeReceived: "Ми отримали ваше звернення і зареєстрували його як {ticket}.",
    intakeSubject: "Тема: {subject}",
    intakeFollowUp:
      "Підтримка клієнтів Aipify відповість щодо цього звернення. Ви зможете відповісти через безпечне посилання в наступних повідомленнях, коли воно буде доступне.",
    intakeSignOff: "— Підтримка клієнтів Aipify",
  },
  es: {
    subjectUpdate: "Atención al cliente de Aipify — actualización de {ticket}",
    subjectReceived: "Atención al cliente de Aipify — hemos recibido {ticket}",
    subjectClosed: "Atención al cliente de Aipify — {ticket} cerrado",
    subjectReopened: "Atención al cliente de Aipify — {ticket} reabierto",
    subjectDefault: "Atención al cliente de Aipify — {ticket}",
    defaultUpdateBody:
      "El ticket {ticket} tiene una nueva actualización. Inicia sesión para ver la conversación completa.",
    guestReplyLink: "Enlace seguro de respuesta",
    ticketFooter: "Ticket {ticket} · {legalEntity}",
    greetingNamed: "Hola {name},",
    greetingAnonymous: "Hola,",
    intakeReceived: "Hemos recibido tu solicitud y la registramos como {ticket}.",
    intakeSubject: "Asunto: {subject}",
    intakeFollowUp:
      "Atención al cliente de Aipify hará el seguimiento. Puedes responder con el enlace seguro de mensajes posteriores cuando esté disponible.",
    intakeSignOff: "— Atención al cliente de Aipify",
  },
};

export function resolveSupportEmailCopyLocale(
  raw: string | null | undefined,
): SupportEmailCopyLocale | null {
  const token = (raw ?? "").trim().toLowerCase().split("-")[0] ?? "";
  const mapped = token === "nb" || token === "nn" ? "no" : token === "ua" ? "uk" : token;
  return (SUPPORT_EMAIL_COPY_LOCALES as readonly string[]).includes(mapped)
    ? (mapped as SupportEmailCopyLocale)
    : null;
}

/**
 * Keep a requested or stored locale. When locale is omitted, deliver English
 * copy. Do not treat an unsupported requested locale as English.
 */
export function resolveSupportEmailDeliveryLocale(
  raw: string | null | undefined,
): SupportEmailCopyLocale | null {
  if (!(raw ?? "").trim()) return "en";
  return resolveSupportEmailCopyLocale(raw);
}

export function getSupportEmailCopy(locale: string | null | undefined): SupportEmailCopy | null {
  const resolved = resolveSupportEmailCopyLocale(locale);
  return resolved ? COPY[resolved] : null;
}

export function fillSupportEmailCopy(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => vars[key] ?? "");
}

export function buildSupportEmailSubject(
  templateKey: string,
  ticketNumber: string,
  locale: string | null | undefined,
): string | null {
  const copy = getSupportEmailCopy(locale);
  if (!copy) return null;
  const vars = { ticket: ticketNumber };
  if (templateKey === "public-reply-to-customer" || templateKey === "public-reply-to-partner") {
    return fillSupportEmailCopy(copy.subjectUpdate, vars);
  }
  if (templateKey === "case-created-to-customer") {
    return fillSupportEmailCopy(copy.subjectReceived, vars);
  }
  if (templateKey === "case-closed") {
    return fillSupportEmailCopy(copy.subjectClosed, vars);
  }
  if (templateKey === "case-reopened") {
    return fillSupportEmailCopy(copy.subjectReopened, vars);
  }
  return fillSupportEmailCopy(copy.subjectDefault, vars);
}

export function buildSupportIntakeCustomerBody(input: {
  locale: string | null | undefined;
  name?: string | null;
  ticketNumber: string;
  subject?: string | null;
}): string | null {
  const copy = getSupportEmailCopy(input.locale);
  if (!copy) return null;
  const name = (input.name ?? "").trim();
  const subject = (input.subject ?? "").trim();
  return [
    name
      ? fillSupportEmailCopy(copy.greetingNamed, { name })
      : copy.greetingAnonymous,
    "",
    fillSupportEmailCopy(copy.intakeReceived, { ticket: input.ticketNumber }),
    subject ? fillSupportEmailCopy(copy.intakeSubject, { subject }) : null,
    "",
    copy.intakeFollowUp,
    "",
    copy.intakeSignOff,
  ]
    .filter((line) => line !== null)
    .join("\n");
}
