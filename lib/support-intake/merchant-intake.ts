/**
 * Merchant Sales Partner → Aipify Support intake.
 * Distinct from Growth Partners (`platform_support_intake_partner_create`) and
 * from merchant seller↔company messages (`tenant-seller-messages`).
 *
 * Ordinary code stays fail-closed until the sealed merchant RPC is applied
 * and a separate owner activation YES exists. Never trusts client tenant IDs.
 */

export const MERCHANT_SUPPORT_INTAKE_RPC =
  "platform_support_intake_merchant_create" as const;

export const MERCHANT_SUPPORT_INTAKE_SQL_PATH =
  "docs/platform/sql-candidates/platform_support_intake_merchant_create_v1.sql" as const;

/** Gate: RPC applied + owner activation (YES_SUPPORT_MODULE_CUSTOMER_CHANNEL_ACTIVATION). */
export const MERCHANT_SUPPORT_INTAKE_RPC_CONNECTED = true as const;
export const MERCHANT_SUPPORT_INTAKE_FEATURE_GATE = true as const;

export const MERCHANT_SUPPORT_PROGRAM_KIND = "tenant_commercial" as const;

export type MerchantSupportIntakeActor = {
  userId: string;
  /** Server-resolved program id — never from the client body. */
  programId: string;
  membershipStatus: "active" | "invited" | "suspended" | "terminated" | "unknown";
  role: "seller" | "program_owner" | "program_admin" | "unknown";
};

export type MerchantSupportIntakePayload = {
  subject: string;
  message: string;
  category?: string | null;
  priority?: string | null;
};

export type MerchantSupportIntakeResult =
  | {
      ok: true;
      live: true;
      ticketId: string;
      ticketNumber: string;
      channel: "merchant";
      programKind: typeof MERCHANT_SUPPORT_PROGRAM_KIND;
    }
  | {
      ok: false;
      live: false;
      code:
        | "rpc_not_applied"
        | "feature_gate_off"
        | "unauthorized"
        | "forbidden"
        | "membership_inactive"
        | "cross_program"
        | "validation"
        | "unknown";
      message: string;
    };

export function getMerchantSupportIntakeGateState() {
  return {
    rpcName: MERCHANT_SUPPORT_INTAKE_RPC,
    sqlPath: MERCHANT_SUPPORT_INTAKE_SQL_PATH,
    rpcConnected: MERCHANT_SUPPORT_INTAKE_RPC_CONNECTED,
    featureGate: MERCHANT_SUPPORT_INTAKE_FEATURE_GATE,
    live: Boolean(
      MERCHANT_SUPPORT_INTAKE_RPC_CONNECTED && MERCHANT_SUPPORT_INTAKE_FEATURE_GATE,
    ),
    programKind: MERCHANT_SUPPORT_PROGRAM_KIND,
    growthPartnerRpc: "platform_support_intake_partner_create" as const,
    sellerCompanyMessagesPlane: "tenant_commercial" as const,
    emailTransportEnabled: false as const,
  };
}

export function assertMerchantMembershipAllowsIntake(
  actor: MerchantSupportIntakeActor,
): MerchantSupportIntakeResult | null {
  if (!actor.userId || !actor.programId) {
    return {
      ok: false,
      live: false,
      code: "unauthorized",
      message: "Merchant membership could not be resolved from the signed session.",
    };
  }
  if (actor.membershipStatus !== "active") {
    return {
      ok: false,
      live: false,
      code: "membership_inactive",
      message: "Only an active merchant Sales Partner membership may open Aipify Support.",
    };
  }
  if (
    actor.role !== "seller" &&
    actor.role !== "program_owner" &&
    actor.role !== "program_admin"
  ) {
    return {
      ok: false,
      live: false,
      code: "forbidden",
      message: "This membership role cannot open merchant Support with Aipify.",
    };
  }
  return null;
}

/**
 * Submit merchant → Aipify Support. Fail-closed while the sealed RPC is absent.
 * When live, callers must pass a server-resolved actor and never client org IDs.
 */
export async function submitMerchantSupportIntake(input: {
  payload: MerchantSupportIntakePayload;
  actor: MerchantSupportIntakeActor;
  rpc?: {
    rpc: (
      fn: string,
      args?: Record<string, unknown>,
    ) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
  };
  idempotencyKey?: string | null;
}): Promise<MerchantSupportIntakeResult> {
  if (!MERCHANT_SUPPORT_INTAKE_RPC_CONNECTED) {
    return {
      ok: false,
      live: false,
      code: "rpc_not_applied",
      message:
        "Merchant Sales Partner Support requires the sealed Core intake RPC. Growth Partner intake is a different path.",
    };
  }
  if (!MERCHANT_SUPPORT_INTAKE_FEATURE_GATE) {
    return {
      ok: false,
      live: false,
      code: "feature_gate_off",
      message: "Merchant Support intake is prepared but not activated.",
    };
  }

  const membershipDeny = assertMerchantMembershipAllowsIntake(input.actor);
  if (membershipDeny) return membershipDeny;

  const subject = String(input.payload.subject ?? "").trim();
  const message = String(input.payload.message ?? "").trim();
  if (subject.length < 3 || subject.length > 200 || message.length < 10 || message.length > 8000) {
    return {
      ok: false,
      live: false,
      code: "validation",
      message: "Subject or message length is outside the allowed range.",
    };
  }
  if (!input.rpc) {
    return {
      ok: false,
      live: false,
      code: "unknown",
      message: "Support intake RPC client is unavailable.",
    };
  }

  const { data, error } = await input.rpc.rpc(MERCHANT_SUPPORT_INTAKE_RPC, {
    p_title: subject,
    p_body: message,
    p_category: input.payload.category ?? "general",
    p_priority: input.payload.priority ?? "normal",
    p_program_id: input.actor.programId,
    p_idempotency_key: input.idempotencyKey ?? null,
  });
  if (error) {
    const msg = error.message ?? "";
    if (/forbidden|membership|inactive|suspended/i.test(msg)) {
      return {
        ok: false,
        live: false,
        code: "forbidden",
        message: "Merchant Support intake was denied for this membership.",
      };
    }
    return {
      ok: false,
      live: false,
      code: "unknown",
      message: "Merchant Support intake failed.",
    };
  }

  const row =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;
  const ticketId =
    typeof row?.ticket_id === "string"
      ? row.ticket_id
      : typeof row?.ticketId === "string"
        ? row.ticketId
        : null;
  if (!ticketId) {
    return {
      ok: false,
      live: false,
      code: "unknown",
      message: "Merchant Support intake returned no ticket id.",
    };
  }
  const ticketNumber =
    typeof row?.ticket_number === "string" && row.ticket_number.trim()
      ? row.ticket_number.trim()
      : `SUP-${ticketId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  return {
    ok: true,
    live: true,
    ticketId,
    ticketNumber,
    channel: "merchant",
    programKind: MERCHANT_SUPPORT_PROGRAM_KIND,
  };
}

export function httpStatusForMerchantIntakeDenial(
  code: Extract<MerchantSupportIntakeResult, { ok: false }>["code"],
): number {
  switch (code) {
    case "unauthorized":
      return 401;
    case "forbidden":
    case "membership_inactive":
    case "cross_program":
      return 403;
    case "validation":
      return 400;
    case "rpc_not_applied":
    case "feature_gate_off":
      return 503;
    default:
      return 500;
  }
}
