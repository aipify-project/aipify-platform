/**
 * Bedrift system-email integration point — transport OFF.
 * Feature owner coordination: Agent 4 owns shared white-label / Product of Aipify
 * email infrastructure. Agent 2 (Bedrift) consumes; does not duplicate providers.
 */

export const BEDRIFT_SYSTEM_EMAIL_DELIVERY_CONNECTED = false as const;

export const BEDRIFT_SYSTEM_EMAIL_EVENTS = [
  "employee_invitation",
  "employee_welcome",
  "role_or_access_changed",
  "meeting_scheduled",
  "meeting_updated",
  "meeting_cancelled",
] as const;

export type BedriftSystemEmailEvent = (typeof BEDRIFT_SYSTEM_EMAIL_EVENTS)[number];

export type BedriftSystemEmailContract = {
  deliveryConnected: false;
  owner: "agent_4_shared_white_label";
  consumer: "agent_2_kompis_bedrift";
  footerRequired: "Product of Aipify";
  footerUrl: "https://aipify.ai";
  tracking: "central_product_placement_template_link_no_pii";
  blockedReasons: readonly string[];
};

export const BEDRIFT_SYSTEM_EMAIL_CONTRACT: BedriftSystemEmailContract = {
  deliveryConnected: false,
  owner: "agent_4_shared_white_label",
  consumer: "agent_2_kompis_bedrift",
  footerRequired: "Product of Aipify",
  footerUrl: "https://aipify.ai",
  tracking: "central_product_placement_template_link_no_pii",
  blockedReasons: [
    "Agent 4 shared white-label email contract not published for Bedrift events",
    "BEDRIFT_SYSTEM_EMAIL_DELIVERY_CONNECTED=false",
    "TEAM_INVITE_DELIVERY_CONNECTED=false",
    "no Production mass-send or Staging send without exact owner YES",
  ],
};

export function prepareBedriftSystemEmail(event: BedriftSystemEmailEvent): {
  ok: true;
  send: false;
  event: BedriftSystemEmailEvent;
  reason: "delivery_not_connected";
} {
  void event;
  return {
    ok: true,
    send: false,
    event,
    reason: "delivery_not_connected",
  };
}
