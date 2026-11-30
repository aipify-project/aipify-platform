/**
 * Maps Agent 3 publication notices onto the canonical Presence bell contract.
 * Does not call record_presence_notification — callers pass the built args only
 * after a committed publish when SHARED_MARKETING_PUBLISH_ACTIVATED is true.
 */
import type { PublicationNotice } from "./publication-notification";

export const SHARED_MARKETING_PRESENCE_EVENT_TYPE =
  "shared_marketing_package_published" as const;

export type PresenceNotificationWriteArgs = {
  p_tenant_id: string;
  p_event_type: typeof SHARED_MARKETING_PRESENCE_EVENT_TYPE;
  p_level: "informational";
  p_title: string;
  p_body: string;
  p_channels: ["in_app"];
  p_actions: [];
  p_action_href: string;
  p_metadata: {
    dedupe_key: string;
    program_kind: string;
    seller_id: string;
    sound: boolean;
    email: false;
    source: "shared_marketing_publication";
  };
};

const TITLES: Record<string, string> = {
  en: "New marketing package",
  no: "Ny markedsføringspakke",
  sv: "Nytt marknadsföringspaket",
  da: "Ny marketingpakke",
  pl: "Nowy pakiet marketingowy",
  uk: "Новий маркетинговий пакет",
  es: "Nuevo paquete de marketing",
};

const BODIES: Record<string, string> = {
  en: "A published package is ready in your seller panel.",
  no: "En publisert pakke er klar i selgerpanelet ditt.",
  sv: "Ett publicerat paket är klart i din säljarpanel.",
  da: "En publiceret pakke er klar i dit sælgerpanel.",
  pl: "Opublikowany pakiet jest gotowy w panelu sprzedawcy.",
  uk: "Опублікований пакет готовий у вашій панелі продавця.",
  es: "Un paquete publicado está listo en tu panel de vendedor.",
};

export function buildPresenceArgsFromPublicationNotice(
  notice: PublicationNotice,
  tenantIdForBell: string,
): PresenceNotificationWriteArgs {
  const locale = notice.locale in TITLES ? notice.locale : "en";
  return {
    p_tenant_id: tenantIdForBell,
    p_event_type: SHARED_MARKETING_PRESENCE_EVENT_TYPE,
    p_level: "informational",
    p_title: TITLES[locale] ?? TITLES.en,
    p_body: BODIES[locale] ?? BODIES.en,
    p_channels: ["in_app"],
    p_actions: [],
    p_action_href: notice.deepLinkPath,
    p_metadata: {
      dedupe_key: notice.dedupeKey,
      program_kind: notice.programKind,
      seller_id: notice.sellerId,
      sound: notice.sound,
      email: false,
      source: "shared_marketing_publication",
    },
  };
}

/** Dual-role actors must receive isolated notices per program_kind. */
export function partitionNoticesByProgram(
  notices: readonly PublicationNotice[],
): Record<string, PublicationNotice[]> {
  const out: Record<string, PublicationNotice[]> = {};
  for (const notice of notices) {
    const key = notice.programKind;
    if (!out[key]) out[key] = [];
    out[key].push(notice);
  }
  return out;
}
