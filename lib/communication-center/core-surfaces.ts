/**
 * Communication Center V1 — single Communication Core surface map.
 * Ordinary code inventories existing SoR only. No parallel message registry,
 * notification engine, or email system is introduced here.
 */

export const COMMUNICATION_CORE_JOB =
  "AIPIFY_COMMUNICATION_CENTER_V1-Agent3" as const;

export type CommunicationCoreSurface = {
  id: string;
  layer: "PLATFORM" | "APP" | "GROWTH_PARTNERS" | "SALES_PARTNER" | "SUPPORT" | "VOC";
  purpose: string;
  authoritativeStore: string;
  deliveryChannel: "presence_notifications" | "support_ticket_core" | "voc_feedback" | "seller_messages" | "email_outbox";
  notes: string;
};

/**
 * One shared delivery spine:
 * - In-app unread/bell → presence_notifications + list/action RPCs
 * - Support tickets → Platform Support Ticket Core (unchanged by CC V1)
 * - Customer feedback → voc_feedback_submissions via submit_voc_feedback
 * - Seller / Growth Partner messages → existing seller communication Core
 * - Email → existing outbox/templates only (no send without separate YES)
 */
export const COMMUNICATION_CORE_SURFACES: readonly CommunicationCoreSurface[] = [
  {
    id: "app-presence-inbox",
    layer: "APP",
    purpose: "Unified in-app notifications, unread badge, mark read, archive",
    authoritativeStore: "presence_notifications",
    deliveryChannel: "presence_notifications",
    notes: "UnifiedNotificationFeedProvider + NotificationInboxPanel; one feed API.",
  },
  {
    id: "platform-support-center",
    layer: "SUPPORT",
    purpose: "Operator ticket inbox and customer replies",
    authoritativeStore: "platform_support Ticket Core",
    deliveryChannel: "support_ticket_core",
    notes: "Support Center V2 ops rail is exclusive; Ticket Core preserved.",
  },
  {
    id: "app-voc-feedback",
    layer: "VOC",
    purpose: "Share feedback / Kompis-related customer feedback intake",
    authoritativeStore: "voc_feedback_submissions",
    deliveryChannel: "voc_feedback",
    notes: "ShareFeedbackDialog → POST /api/voice-of-the-customer/submit → submit_voc_feedback.",
  },
  {
    id: "sales-partner-messages",
    layer: "SALES_PARTNER",
    purpose: "Merchant seller team messaging and announcements",
    authoritativeStore: "seller communication Core (existing)",
    deliveryChannel: "seller_messages",
    notes: "Communication Center V1 extends this surface — no parallel mailbox tables.",
  },
  {
    id: "growth-partners-messages",
    layer: "GROWTH_PARTNERS",
    purpose: "Aipify Growth Partner program communication",
    authoritativeStore: "seller communication Core (program-scoped)",
    deliveryChannel: "seller_messages",
    notes: "Reuse components; separate program/tenant ACL — never mix with merchant sellers.",
  },
  {
    id: "platform-communication-reuse",
    layer: "PLATFORM",
    purpose: "Platform reuse of Growth Partner communication UI",
    authoritativeStore: "seller communication Core (program-scoped)",
    deliveryChannel: "seller_messages",
    notes: "No merchant-private conversation browse without audited support access.",
  },
  {
    id: "email-outbox",
    layer: "PLATFORM",
    purpose: "Transactional / notice email contracts",
    authoritativeStore: "existing email outbox + template registry",
    deliveryChannel: "email_outbox",
    notes: "Review-only in this job. No real send without separate owner YES.",
  },
] as const;

export function listCommunicationCoreSurfaces(): readonly CommunicationCoreSurface[] {
  return COMMUNICATION_CORE_SURFACES;
}

export function assertSingleNotificationStore(
  surfaces: readonly CommunicationCoreSurface[] = COMMUNICATION_CORE_SURFACES,
): boolean {
  const presence = surfaces.filter((s) => s.deliveryChannel === "presence_notifications");
  return presence.length === 1 && presence[0]?.authoritativeStore === "presence_notifications";
}
