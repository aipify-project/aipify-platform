/**
 * Platform Support write operations.
 * Live when bound to Staging/Production Core. Email send stays separately gated OFF.
 * Draft path: platform_support_post_external_reply_draft (blocked_unconfigured).
 * Public send path: platform_support_send_public_reply (inbox_persisted) — fail-closed until applied.
 */

import { SUPPORT_EMAIL_SEND_CONFIGURED } from "./channel-status";
import { resolveSupportCenterStagingLiveGates } from "./staging-core-activation";
import { stripUnresolvedTemplatePlaceholders } from "@/lib/support-intake/sanitize";
import { draftHasSupportSignature } from "./signature";
import {
  isSupportSendPublicReplyApplied,
  SUPPORT_SEND_PUBLIC_REPLY_RPC,
} from "./send-public-reply-contract";
import { SUPPORT_STATUS_TRANSITIONS } from "./types";

export { SUPPORT_STATUS_TRANSITIONS } from "./types";

export {
  SUPPORT_SEND_PUBLIC_REPLY_RPC,
  isSupportSendPublicReplyApplied,
} from "./send-public-reply-contract";

/** Compile-time Production default — closed. */
export const SUPPORT_WRITE_RPC_CONNECTED = false as const;
/** Compile-time Production default — closed. */
export const SUPPORT_WRITE_FEATURE_GATE = false as const;

export type SupportWriteDenialCode =
  | "core_not_applied"
  | "feature_gate_off"
  | "email_not_configured"
  | "validation"
  | "invalid_transition"
  | "forbidden"
  | "unknown";

export type SupportWriteResult =
  | {
      ok: true;
      live: true;
      id: string;
      deliveryStatus?: string;
      direction?: string;
      from?: string;
      to?: string;
      /** Customer email attempt after inbox persist — never invents provider success. */
      emailStatus?: string;
      /** Provider/gate status distinct from inbox persistence. */
      emailDeliveryStatus?: string;
      emailReason?: string;
      emailProviderMessageId?: string | null;
    }
  | { ok: false; live: false; code: SupportWriteDenialCode; message: string };

type RpcClient = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => any;
};

function deny(
  code: SupportWriteDenialCode,
  message: string,
): SupportWriteResult {
  return { ok: false, live: false, code, message };
}

function ensureWriteGates(): SupportWriteResult | null {
  const gates = resolveSupportCenterStagingLiveGates();
  if (!gates.writeRpcConnected) {
    return deny(
      "core_not_applied",
      "Skriveoperasjoner krever Core-oppsett (ikke aktivert).",
    );
  }
  if (!gates.writeFeatureGate) {
    return deny("feature_gate_off", "Support-skriving er deaktivert.");
  }
  return null;
}

export function getSupportWriteGateState() {
  const gates = resolveSupportCenterStagingLiveGates();
  return {
    rpcConnected: gates.writeRpcConnected,
    featureGate: gates.writeFeatureGate,
    live: Boolean(gates.writeRpcConnected && gates.writeFeatureGate),
    stagingBound: gates.stagingBound,
    emailSendConfigured: SUPPORT_EMAIL_SEND_CONFIGURED,
  };
}

export function canTransitionSupportStatus(
  from: string,
  to: string,
): boolean {
  const allowed = SUPPORT_STATUS_TRANSITIONS[from] ?? [];
  return allowed.includes(to);
}

function mapRpcError(message: string): SupportWriteResult {
  const lower = message.toLowerCase();
  if (
    lower.includes("could not find the function") ||
    (lower.includes("function") && lower.includes("does not exist")) ||
    lower.includes("schema cache")
  ) {
    return deny(
      "core_not_applied",
      "Denne skriveoperasjonen venter på Core-godkjenning (RPC mangler).",
    );
  }
  if (lower.includes("platform portal access denied") || lower.includes("forbidden")) {
    return deny("forbidden", "Ingen tilgang.");
  }
  if (
    lower.includes("invalid_transition") ||
    lower.includes("invalid status") ||
    lower.includes("cannot change status") ||
    lower.includes("status transition") ||
    (lower.includes("check constraint") && lower.includes("status"))
  ) {
    return deny("invalid_transition", "Ugyldig status for denne saken.");
  }
  // Platform admins are auth.users / platform_admins — not customer `users` rows.
  if (
    lower.includes("assigned_support_owner_id_fkey") ||
    lower.includes("foreign key constraint") ||
    lower.includes("violates foreign key")
  ) {
    return deny(
      "validation",
      "Tildeling feilet: plattformbruker kan ikke lagres som ansvarlig før Core-FK er oppdatert (auth.users).",
    );
  }
  if (lower.includes("assignee_not_platform_admin") || lower.includes("assignee_not_allowed")) {
    return deny("validation", "Kun plattformadministratorer kan tildeles denne saken.");
  }
  if (lower.includes("invalid") || lower.includes("not found")) {
    return deny("validation", "validation");
  }
  return deny("unknown", "Skriveoperasjon feilet.");
}

export async function postInternalNote(input: {
  ticketId: string;
  body: string;
  agentUserId: string;
  rpc?: RpcClient;
}): Promise<SupportWriteResult> {
  const gated = ensureWriteGates();
  if (gated) return gated;
  if (!input.rpc) {
    return deny("unknown", "Intern notat-RPC er ikke tilgjengelig.");
  }
  const cleaned = btrim(input.body);
  if (cleaned.length < 1) {
    return deny("validation", "Notattekst mangler.");
  }
  const { data, error } = await input.rpc.rpc("platform_support_post_internal_note", {
    p_ticket_id: input.ticketId,
    p_body: cleaned,
  });
  if (error) return mapRpcError(error.message ?? "");
  const row = asObject(data);
  if (!row || row.ok !== true || typeof row.id !== "string") {
    return deny("unknown", "Intern notat-RPC returnerte ugyldig svar.");
  }
  return {
    ok: true,
    live: true,
    id: row.id,
    direction: typeof row.direction === "string" ? row.direction : "internal_note",
  };
}

/**
 * Stores an external reply DRAFT. Email send stays OFF — Core returns
 * delivery_status blocked_unconfigured. Never claims the message was sent.
 */
export async function postExternalReply(input: {
  ticketId: string;
  body: string;
  agentUserId: string;
  templateId?: string | null;
  templateVersion?: number | null;
  includeSignature: boolean;
  signatureText?: string | null;
  rpc?: RpcClient;
}): Promise<SupportWriteResult> {
  const gated = ensureWriteGates();
  if (gated) return gated;

  const cleaned = stripUnresolvedTemplatePlaceholders(input.body);
  if (cleaned.length < 1) {
    return deny("validation", "Svartekst mangler.");
  }

  // Signature may be appended for draft preview text only — never triggers send.
  // Never append twice: skip when the draft already carries the signature marker.
  const bodyWithOptionalSignature =
    input.includeSignature &&
    input.signatureText &&
    !draftHasSupportSignature(cleaned)
      ? `${cleaned}\n\n${input.signatureText}`
      : cleaned;

  if (!input.rpc) {
    return deny("unknown", "Svar-RPC er ikke tilgjengelig.");
  }

  // Email OFF: always draft path. SUPPORT_EMAIL_SEND_CONFIGURED stays false.
  void SUPPORT_EMAIL_SEND_CONFIGURED;
  const { data, error } = await input.rpc.rpc(
    "platform_support_post_external_reply_draft",
    {
      p_ticket_id: input.ticketId,
      p_body: bodyWithOptionalSignature,
      p_template_id: input.templateId ?? null,
      p_template_version: input.templateVersion ?? null,
      p_signature_version: null,
    },
  );
  if (error) return mapRpcError(error.message ?? "");
  const row = asObject(data);
  if (!row || row.ok !== true || typeof row.id !== "string") {
    return deny("unknown", "Svarutkast-RPC returnerte ugyldig svar.");
  }
  return {
    ok: true,
    live: true,
    id: row.id,
    direction: typeof row.direction === "string" ? row.direction : "outbound",
    deliveryStatus:
      typeof row.delivery_status === "string"
        ? row.delivery_status
        : "blocked_unconfigured",
  };
}

/**
 * Persists a public reply into the customer-visible APP thread.
 * Fail-closed with core_not_applied until platform_support_send_public_reply is applied.
 * Then attempts customer email via fail-closed transport (gates default OFF).
 * Never claims email was sent unless the provider accepts the message.
 */
export async function sendPublicSupportReply(input: {
  ticketId: string;
  body: string;
  agentUserId: string;
  templateId?: string | null;
  templateVersion?: number | null;
  includeSignature: boolean;
  signatureText?: string | null;
  idempotencyKey?: string | null;
  /** Server-resolved recipient only — never trust browser-only invent. */
  recipientEmail?: string | null;
  recipientName?: string | null;
  ticketNumber?: string | null;
  includeGuestReplyToken?: boolean;
  locale?: string | null;
  rpc?: RpcClient;
}): Promise<SupportWriteResult> {
  const gated = ensureWriteGates();
  if (gated) return gated;
  if (!isSupportSendPublicReplyApplied()) {
    return deny(
      "core_not_applied",
      "Send svar venter på plattformaktivering. Utkast kan fortsatt lagres.",
    );
  }

  const cleaned = stripUnresolvedTemplatePlaceholders(input.body);
  if (cleaned.length < 1) {
    return deny("validation", "Svartekst mangler.");
  }

  const bodyWithOptionalSignature =
    input.includeSignature &&
    input.signatureText &&
    !draftHasSupportSignature(cleaned)
      ? `${cleaned}\n\n${input.signatureText}`
      : cleaned;

  if (!input.rpc) {
    return deny("unknown", "Svar-RPC er ikke tilgjengelig.");
  }

  const { data, error } = await input.rpc.rpc(SUPPORT_SEND_PUBLIC_REPLY_RPC, {
    p_ticket_id: input.ticketId,
    p_body: bodyWithOptionalSignature,
    p_idempotency_key: input.idempotencyKey ?? null,
    p_template_id: input.templateId ?? null,
    p_template_version: input.templateVersion ?? null,
    p_include_signature: Boolean(input.includeSignature),
  });
  if (error) return mapRpcError(error.message ?? "");
  const row = asObject(data);
  if (!row || row.ok !== true || typeof row.id !== "string") {
    return deny("unknown", "Send-svar-RPC returnerte ugyldig svar.");
  }

  const inboxStatus =
    typeof row.delivery_status === "string" ? row.delivery_status : "inbox_persisted";

  const { resolveSupportReplyRecipientEmail, dispatchSupportReplyCustomerEmail } =
    await import("./reply-email-dispatch");

  const recipient = await resolveSupportReplyRecipientEmail({
    ticketId: input.ticketId,
    explicitEmail: input.recipientEmail,
    rpc: input.rpc,
  });

  const ticketNumber =
    (typeof input.ticketNumber === "string" && input.ticketNumber.trim()) ||
    (typeof recipient.ticketNumber === "string" && recipient.ticketNumber.trim()) ||
    (typeof row.ticket_number === "string" ? row.ticket_number : null) ||
    `SUP-${input.ticketId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

  let recipientLocale = input.locale ?? recipient.locale ?? null;
  if (!recipientLocale) {
    try {
      const { resolveSupportReplyRecipientFromCore } = await import(
        "./reply-recipient-core"
      );
      recipientLocale =
        (await resolveSupportReplyRecipientFromCore(input.ticketId)).locale ?? null;
    } catch {
      recipientLocale = null;
    }
  }

  const emailDispatch = await dispatchSupportReplyCustomerEmail({
    ticketId: input.ticketId,
    ticketNumber,
    messageId: row.id,
    replyBody: bodyWithOptionalSignature,
    recipientEmail: recipient.email,
    recipientName: input.recipientName ?? recipient.displayName ?? null,
    // Guest/public tickets always get a secure reply path when email is resolved.
    includeGuestReplyToken:
      input.includeGuestReplyToken ?? Boolean(recipient.email),
    idempotencyKey: input.idempotencyKey ?? `support-public-reply:${input.ticketId}:${row.id}`,
    locale: recipientLocale,
    rpc: input.rpc,
  });

  // Inbox persist is authoritative and is never erased by a failed/blocked email send.
  // Email status is reported separately so UI cannot imply "delivered" when gates block.
  return {
    ok: true,
    live: true,
    id: row.id,
    direction: typeof row.direction === "string" ? row.direction : "outbound",
    deliveryStatus: inboxStatus,
    emailStatus: emailDispatch.emailStatus,
    emailDeliveryStatus: emailDispatch.deliveryStatus,
    emailReason: `${recipient.source}:${emailDispatch.reason}`,
    emailProviderMessageId: emailDispatch.providerMessageId,
  };
}

export async function updateSupportTicketStatus(input: {
  ticketId: string;
  fromStatus: string;
  toStatus: string;
  agentUserId: string;
  rpc?: RpcClient;
}): Promise<SupportWriteResult> {
  const gated = ensureWriteGates();
  if (gated) return gated;
  if (!canTransitionSupportStatus(input.fromStatus, input.toStatus)) {
    return deny(
      "invalid_transition",
      `Kan ikke endre status fra «${input.fromStatus}» til «${input.toStatus}».`,
    );
  }
  if (!input.rpc) {
    return deny("unknown", "Status-RPC er ikke tilgjengelig.");
  }
  const { data, error } = await input.rpc.rpc("platform_support_update_ticket_status", {
    p_ticket_id: input.ticketId,
    p_to_status: input.toStatus,
  });
  if (error) return mapRpcError(error.message ?? "");
  const row = asObject(data);
  if (!row || row.ok !== true) {
    return deny("unknown", "Status-RPC returnerte ugyldig svar.");
  }
  return {
    ok: true,
    live: true,
    id: input.ticketId,
    from: typeof row.from === "string" ? row.from : input.fromStatus,
    to: typeof row.to === "string" ? row.to : input.toStatus,
  };
}

export async function assignSupportTicket(input: {
  ticketId: string;
  assigneeUserId: string | null;
  agentUserId: string;
  rpc?: RpcClient;
}): Promise<SupportWriteResult> {
  const gated = ensureWriteGates();
  if (gated) return gated;
  if (!input.rpc) {
    return deny("unknown", "Tildelings-RPC er ikke tilgjengelig.");
  }
  const { data, error } = await input.rpc.rpc("platform_support_assign_ticket", {
    p_ticket_id: input.ticketId,
    p_assignee_user_id: input.assigneeUserId,
  });
  if (error) return mapRpcError(error.message ?? "");
  const row = asObject(data);
  if (!row || row.ok !== true) {
    return deny("unknown", "Tildelings-RPC returnerte ugyldig svar.");
  }
  return {
    ok: true,
    live: true,
    id: input.ticketId,
  };
}

export function httpStatusForWriteDenial(code: SupportWriteDenialCode): number {
  switch (code) {
    case "forbidden":
      return 403;
    case "validation":
    case "invalid_transition":
      return 400;
    case "email_not_configured":
    case "core_not_applied":
    case "feature_gate_off":
      return 503;
    default:
      return 500;
  }
}

function btrim(value: string): string {
  return value.trim();
}

function asObject(data: unknown): Record<string, unknown> | null {
  return data && typeof data === "object" && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : null;
}
