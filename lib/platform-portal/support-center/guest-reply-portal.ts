/**
 * Secure web guest reply portal — distinct from inbound email association.
 * Fail-closed until Core token store RPC is applied. Never auto-links accounts.
 */

import {
  inspectSupportGuestReplyToken,
  isOpaqueSupportGuestReplyToken,
  normalizeSupportGuestReplyLocale,
  type SupportGuestReplyTokenRecord,
} from "./guest-reply-token";
import { stripUnresolvedTemplatePlaceholders } from "@/lib/support-intake/sanitize";

/**
 * Runtime Core readiness for guest-reply token RPCs.
 * Staging: set SUPPORT_GUEST_REPLY_CORE_APPLIED=true after Staging SQL apply.
 * Production: remains false until separate Production SQL YES + env activation.
 * Never compile-time-true globally — Production Core may lag Staging.
 */
function envFlagTrue(name: string): boolean {
  const value = process.env[name]?.trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes";
}

export const SUPPORT_GUEST_REPLY_CORE_APPLIED = envFlagTrue("SUPPORT_GUEST_REPLY_CORE_APPLIED");
export const SUPPORT_GUEST_REPLY_RPC_LOOKUP = "get_platform_support_guest_reply_session" as const;
export const SUPPORT_GUEST_REPLY_RPC_SUBMIT = "submit_platform_support_guest_reply" as const;
export const SUPPORT_GUEST_REPLY_RPC_PERSIST = "persist_platform_support_guest_reply_token" as const;

export type SupportGuestReplySession =
  | {
      ok: true;
      ticketId: string | null;
      ticketNumber: string;
      ticketStatus: string | null;
      expiresAtIso: string;
      localeHint: string | null;
    }
  | {
      ok: false;
      reason:
        | "invalid_token"
        | "expired"
        | "revoked"
        | "core_not_applied"
        | "not_found"
        | "rate_limited";
    };

export type SupportGuestReplySubmitResult =
  | {
      ok: true;
      messageId: string;
      deliveryStatus: "inbox_persisted";
      ticketId: string | null;
      ticketNumber: string | null;
    }
  | {
      ok: false;
      reason:
        | "invalid_token"
        | "expired"
        | "revoked"
        | "validation"
        | "core_not_applied"
        | "duplicate"
        | "rate_limited"
        | "forbidden";
    };

type RpcClient = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => any;
};

export function validateGuestReplyBody(body: string): { ok: true; body: string } | { ok: false } {
  const cleaned = stripUnresolvedTemplatePlaceholders(body).trim();
  if (cleaned.length < 10 || cleaned.length > 8000) return { ok: false };
  return { ok: true, body: cleaned };
}

/** Local inspect helper for unit tests — Core lookup is the live path. */
export function inspectLocalGuestReplyToken(input: {
  presentedToken: string;
  stored: SupportGuestReplyTokenRecord;
  now?: Date;
}): SupportGuestReplySession {
  if (!isOpaqueSupportGuestReplyToken(input.presentedToken)) {
    return { ok: false, reason: "invalid_token" };
  }
  const result = inspectSupportGuestReplyToken(input);
  if (!result.ok) {
    return {
      ok: false,
      reason: result.reason === "expired" ? "expired" : "invalid_token",
    };
  }
  return {
    ok: true,
    ticketId: input.stored.ticketId,
    ticketNumber: "PENDING",
    ticketStatus: null,
    expiresAtIso: input.stored.expiresAtIso,
    localeHint: null,
  };
}

/**
 * Persist opaque guest-reply token hash after outbound send preparation.
 * Fail-closed when Core is not applied — never stores plaintext token.
 */
export async function persistSupportGuestReplyToken(input: {
  tokenHash: string;
  ticketId: string;
  recipientEmailNormalized: string;
  expiresAtIso: string;
  messageId?: string | null;
  locale?: string | null;
  rpc?: RpcClient;
}): Promise<{ ok: true } | { ok: false; reason: "core_not_applied" | "persist_failed" }> {
  if (!SUPPORT_GUEST_REPLY_CORE_APPLIED || !input.rpc) {
    return { ok: false, reason: "core_not_applied" };
  }
  const locale = normalizeSupportGuestReplyLocale(input.locale);
  const baseArgs = {
    p_token_hash: input.tokenHash,
    p_ticket_id: input.ticketId,
    p_recipient_email: input.recipientEmailNormalized,
    p_expires_at: input.expiresAtIso,
    p_message_id: input.messageId ?? null,
  };
  try {
    const persist = async (args: Record<string, unknown>) =>
      input.rpc!.rpc(SUPPORT_GUEST_REPLY_RPC_PERSIST, args);
    let { data, error } = locale
      ? await persist({ ...baseArgs, p_locale: locale })
      : await persist(baseArgs);
    if (locale && error) {
      ({ data, error } = await persist(baseArgs));
    }
    if (error || !data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, reason: "persist_failed" };
    }
    const row = data as Record<string, unknown>;
    if (row.ok === true) return { ok: true };
    return { ok: false, reason: "persist_failed" };
  } catch {
    return { ok: false, reason: "persist_failed" };
  }
}

export async function lookupSupportGuestReplySession(input: {
  token: string;
  rpc?: RpcClient;
}): Promise<SupportGuestReplySession> {
  if (!isOpaqueSupportGuestReplyToken(input.token)) {
    return { ok: false, reason: "invalid_token" };
  }
  if (!SUPPORT_GUEST_REPLY_CORE_APPLIED || !input.rpc) {
    return { ok: false, reason: "core_not_applied" };
  }
  try {
    const { data, error } = await input.rpc.rpc(SUPPORT_GUEST_REPLY_RPC_LOOKUP, {
      p_token: input.token,
    });
    if (error || !data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, reason: "not_found" };
    }
    const row = data as Record<string, unknown>;
    if (row.ok !== true) {
      const reason = typeof row.reason === "string" ? row.reason : "not_found";
      if (
        reason === "expired" ||
        reason === "revoked" ||
        reason === "rate_limited" ||
        reason === "invalid_token"
      ) {
        return { ok: false, reason };
      }
      return { ok: false, reason: "not_found" };
    }
    return {
      ok: true,
      ticketId: typeof row.ticket_id === "string" ? row.ticket_id : null,
      ticketNumber: typeof row.ticket_number === "string" ? row.ticket_number : "—",
      ticketStatus: typeof row.ticket_status === "string" ? row.ticket_status : null,
      expiresAtIso:
        typeof row.expires_at === "string" ? row.expires_at : new Date().toISOString(),
      localeHint: typeof row.locale === "string" ? row.locale : null,
    };
  } catch {
    return { ok: false, reason: "not_found" };
  }
}

export async function submitSupportGuestReply(input: {
  token: string;
  body: string;
  idempotencyKey?: string | null;
  rpc?: RpcClient;
}): Promise<SupportGuestReplySubmitResult> {
  if (!isOpaqueSupportGuestReplyToken(input.token)) {
    return { ok: false, reason: "invalid_token" };
  }
  const validated = validateGuestReplyBody(input.body);
  if (!validated.ok) return { ok: false, reason: "validation" };
  if (!SUPPORT_GUEST_REPLY_CORE_APPLIED || !input.rpc) {
    return { ok: false, reason: "core_not_applied" };
  }
  try {
    const { data, error } = await input.rpc.rpc(SUPPORT_GUEST_REPLY_RPC_SUBMIT, {
      p_token: input.token,
      p_body: validated.body,
      p_idempotency_key: input.idempotencyKey ?? null,
    });
    if (error || !data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, reason: "forbidden" };
    }
    const row = data as Record<string, unknown>;
    if (row.ok === true && typeof row.id === "string") {
      return {
        ok: true,
        messageId: row.id,
        deliveryStatus: "inbox_persisted",
        ticketId: typeof row.ticket_id === "string" ? row.ticket_id : null,
        ticketNumber: typeof row.ticket_number === "string" ? row.ticket_number : null,
      };
    }
    const reason = typeof row.reason === "string" ? row.reason : "forbidden";
    if (
      reason === "expired" ||
      reason === "revoked" ||
      reason === "duplicate" ||
      reason === "rate_limited" ||
      reason === "validation" ||
      reason === "invalid_token"
    ) {
      return { ok: false, reason };
    }
    return { ok: false, reason: "forbidden" };
  } catch {
    return { ok: false, reason: "forbidden" };
  }
}
