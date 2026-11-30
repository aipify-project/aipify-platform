/**
 * Localize known support Presence notification events for APP display.
 * Core may still store English/mixed strings; UI prefers locale registry copy.
 */

export type SupportNotificationCopy = {
  title: string;
  body: string;
};

const SUPPORT_PUBLIC_REPLY = "support_public_reply";
const SUPPORT_CUSTOMER_REPLY = "support_customer_reply";
const SUPPORT_NEW_TICKET = "support_new_ticket";

const COPY: Record<string, Record<string, SupportNotificationCopy>> = {
  en: {
    [SUPPORT_PUBLIC_REPLY]: {
      title: "New reply from Aipify Support",
      body: "Open Customer Support to read the reply.",
    },
    [SUPPORT_CUSTOMER_REPLY]: {
      title: "New customer reply",
      body: "Open Platform Support to read the latest message.",
    },
    [SUPPORT_NEW_TICKET]: {
      title: "New support ticket",
      body: "Open Platform Support to review the new request.",
    },
  },
  no: {
    [SUPPORT_PUBLIC_REPLY]: {
      title: "Nytt svar fra Aipify Support",
      body: "Åpne Kundeservice for å lese svaret.",
    },
    [SUPPORT_CUSTOMER_REPLY]: {
      title: "Nytt kundesvar",
      body: "Åpne Platform Support for å lese den siste meldingen.",
    },
    [SUPPORT_NEW_TICKET]: {
      title: "Ny supportsak",
      body: "Åpne Platform Support for å gjennomgå den nye forespørselen.",
    },
  },
  sv: {
    [SUPPORT_PUBLIC_REPLY]: {
      title: "Nytt svar från Aipify Support",
      body: "Öppna Kundservice för att läsa svaret.",
    },
    [SUPPORT_CUSTOMER_REPLY]: {
      title: "Nytt kundsvar",
      body: "Öppna Platform Support för att läsa det senaste meddelandet.",
    },
    [SUPPORT_NEW_TICKET]: {
      title: "Nytt supportärende",
      body: "Öppna Platform Support för att granska den nya förfrågan.",
    },
  },
  da: {
    [SUPPORT_PUBLIC_REPLY]: {
      title: "Nyt svar fra Aipify Support",
      body: "Åbn Kundeservice for at læse svaret.",
    },
    [SUPPORT_CUSTOMER_REPLY]: {
      title: "Nyt kundesvar",
      body: "Åbn Platform Support for at læse den seneste besked.",
    },
    [SUPPORT_NEW_TICKET]: {
      title: "Ny supportsag",
      body: "Åbn Platform Support for at gennemgå den nye anmodning.",
    },
  },
  pl: {
    [SUPPORT_PUBLIC_REPLY]: {
      title: "Nowa odpowiedź od Aipify Support",
      body: "Otwórz Obsługę klienta, aby przeczytać odpowiedź.",
    },
    [SUPPORT_CUSTOMER_REPLY]: {
      title: "Nowa odpowiedź klienta",
      body: "Otwórz Platform Support, aby przeczytać najnowszą wiadomość.",
    },
    [SUPPORT_NEW_TICKET]: {
      title: "Nowe zgłoszenie wsparcia",
      body: "Otwórz Platform Support, aby przejrzeć nowe zgłoszenie.",
    },
  },
  uk: {
    [SUPPORT_PUBLIC_REPLY]: {
      title: "Нова відповідь від Aipify Support",
      body: "Відкрийте Службу підтримки, щоб прочитати відповідь.",
    },
    [SUPPORT_CUSTOMER_REPLY]: {
      title: "Нова відповідь клієнта",
      body: "Відкрийте Platform Support, щоб прочитати останнє повідомлення.",
    },
    [SUPPORT_NEW_TICKET]: {
      title: "Нове звернення підтримки",
      body: "Відкрийте Platform Support, щоб переглянути новий запит.",
    },
  },
  es: {
    [SUPPORT_PUBLIC_REPLY]: {
      title: "Nueva respuesta de Aipify Support",
      body: "Abre Atención al cliente para leer la respuesta.",
    },
    [SUPPORT_CUSTOMER_REPLY]: {
      title: "Nueva respuesta del cliente",
      body: "Abre Platform Support para leer el mensaje más reciente.",
    },
    [SUPPORT_NEW_TICKET]: {
      title: "Nuevo ticket de soporte",
      body: "Abre Platform Support para revisar la nueva solicitud.",
    },
  },
};

export function presentSupportNotificationCopy(input: {
  eventType: string;
  locale: string;
  fallbackTitle: string;
  fallbackBody: string | null;
  /** Prefer Core metadata.event_key when present (semantic registry key). */
  eventKey?: string | null;
}): { title: string; body: string | null } {
  const locale = (input.locale || "en").slice(0, 2).toLowerCase();
  const table = COPY[locale] ?? COPY.en;
  const key = (input.eventKey || input.eventType || "").trim();
  const localized = table?.[key] ?? COPY.en?.[key];
  if (!localized) {
    return { title: input.fallbackTitle, body: input.fallbackBody };
  }
  return { title: localized.title, body: localized.body };
}
