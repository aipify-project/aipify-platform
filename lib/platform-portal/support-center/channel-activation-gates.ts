/**
 * Support channel activation gates (Platform Operational Completion B).
 * Contracts only — no activation, no sends, no Agent 3 duplication.
 *
 * Distinguishes:
 * - Aipify Growth Partners support (partner intake)
 * - Merchant Sales Partner module customer support (module)
 * - Merchant-to-seller private messaging (not this Support Center)
 * - Kompis handoff → one idempotent Platform ticket with authorized context
 */

import {
  listSupportChannelActivations,
  SUPPORT_EMAIL_SEND_CONFIGURED,
  type SupportChannelActivation,
} from "@/lib/platform-portal/support-center/channel-status";

export type SupportChannelActivationGate = {
  channelId: SupportChannelActivation["id"];
  businessLabel: string;
  currentStatus: SupportChannelActivation["status"];
  activationBlocked: boolean;
  blockers: readonly string[];
  requiredOwnerYes: readonly string[];
  notes: string;
};

const GATE_META: Record<
  SupportChannelActivation["id"],
  Omit<SupportChannelActivationGate, "channelId" | "currentStatus">
> = {
  web: {
    businessLabel: "Public website contact / feedback → ticket",
    activationBlocked: false,
    blockers: [],
    requiredOwnerYes: [],
    notes:
      "Public forms already route to tickets when SUPPORT_INTAKE_* live. Runtime health remains unverified until public submit proves rate-limit store.",
  },
  app: {
    businessLabel: "Customer APP support intake",
    activationBlocked: false,
    blockers: SUPPORT_EMAIL_SEND_CONFIGURED
      ? []
      : ["outbound_email_reply_transport_not_configured"],
    requiredOwnerYes: SUPPORT_EMAIL_SEND_CONFIGURED
      ? []
      : ["YES_SUPPORT_OUTBOUND_EMAIL_REPLY_TRANSPORT"],
    notes:
      "Incoming tickets live. Do not equate bounded Resend transport test with support reply delivery.",
  },
  partner: {
    businessLabel: "Aipify Growth Partners support",
    activationBlocked: false,
    blockers: [],
    requiredOwnerYes: [],
    notes: "Shares SUPPORT_INTAKE_* gates with web — not a separate partner mailbox.",
  },
  merchant: {
    businessLabel: "Merchant support intake",
    activationBlocked: true,
    blockers: [
      "channel_not_activated",
      "merchant_intake_gate_not_live",
    ],
    requiredOwnerYes: [
      "YES_SUPPORT_MERCHANT_CHANNEL_ACTIVATION",
    ],
    notes:
      "Distinct from Growth Partners and from Sales Partner module customer support. Fail-closed until merchant intake gate is live.",
  },
  module: {
    businessLabel: "Sales Partner module — merchant customer support",
    activationBlocked: true,
    blockers: [
      "channel_not_activated",
      "merchant_intake_rpc_prepared_not_applied",
      "rate_limit_and_permissions_evidence_required",
    ],
    requiredOwnerYes: [
      "YES_APPLY_SUPPORT_MERCHANT_INTAKE_RPC_STAGING",
      "YES_SUPPORT_MODULE_CUSTOMER_CHANNEL_ACTIVATION",
      "YES_SUPPORT_MODULE_CHANNEL_E2E",
    ],
    notes:
      "Ordinary adapter + sealed SQL platform_support_intake_merchant_create_v1 prepared. Distinct from Growth Partners and from merchant↔seller private messaging. Fail-closed until apply + activation YES.",
  },
  kompis: {
    businessLabel: "Website Kompis / Buddy handoff",
    activationBlocked: true,
    blockers: [
      "channel_not_activated",
      "authorized_context_and_consent_gate_required",
      "idempotent_ticket_create_not_live",
      "must_not_expose_secrets_or_unrelated_conversations",
    ],
    requiredOwnerYes: [
      "YES_SUPPORT_KOMPIS_HANDOFF_CHANNEL_ACTIVATION",
      "YES_SUPPORT_KOMPIS_HANDOFF_E2E",
    ],
    notes:
      "One idempotent Platform ticket with authorized context only. Uses shared support transport + Core tickets.",
  },
};

export function listSupportChannelActivationGates(): SupportChannelActivationGate[] {
  return listSupportChannelActivations().map((ch) => {
    const meta = GATE_META[ch.id];
    return {
      channelId: ch.id,
      currentStatus: ch.status,
      ...meta,
    };
  });
}

/** @deprecated Prefer listSupportChannelActivationGates() — kept for stable export name. */
export const SUPPORT_CHANNEL_ACTIVATION_GATES = listSupportChannelActivationGates();

export function listBlockedSupportChannelActivations(): SupportChannelActivationGate[] {
  return listSupportChannelActivationGates().filter((g) => g.activationBlocked);
}

export function supportOutboundEmailSendConfigured(): boolean {
  return Boolean(SUPPORT_EMAIL_SEND_CONFIGURED);
}
