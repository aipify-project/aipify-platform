/**
 * Persist invitation delivery_status after provider accept or fail.
 * Writer default remains not_sent. Provider accept is not inbox receipt.
 */

export const SALES_PARTNER_INVITE_DELIVERY_STATUSES = [
  "not_sent",
  "queued",
  "sent",
  "failed",
] as const;

export type SalesPartnerInviteDeliveryStatus =
  (typeof SALES_PARTNER_INVITE_DELIVERY_STATUSES)[number];

export function isSalesPartnerInviteDeliveryStatus(
  value: unknown,
): value is SalesPartnerInviteDeliveryStatus {
  return (
    typeof value === "string" &&
    (SALES_PARTNER_INVITE_DELIVERY_STATUSES as readonly string[]).includes(value)
  );
}

export function nextInviteDeliveryStatusAfterSend(sendOk: boolean): "sent" | "failed" {
  return sendOk ? "sent" : "failed";
}

export function isMissingInviteDeliveryPersistRpc(message: string | undefined): boolean {
  const m = (message ?? "").toLowerCase();
  return (
    m.includes("could not find the function") ||
    m.includes("record_sales_partner_seller_invitation_delivery") ||
    m.includes("schema cache") ||
    m.includes("does not exist")
  );
}

type RpcClient = {
  rpc: (
    fn: "record_sales_partner_seller_invitation_delivery",
    args: {
      p_invitation_id: string;
      p_delivery_status: "queued" | "sent" | "failed";
    },
  ) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

export async function persistSalesPartnerInviteDelivery(
  supabase: RpcClient,
  invitationId: string,
  deliveryStatus: "queued" | "sent" | "failed",
): Promise<{
  persisted: boolean;
  deliveryStatus: SalesPartnerInviteDeliveryStatus;
  reason: string | null;
}> {
  const { data, error } = await supabase.rpc(
    "record_sales_partner_seller_invitation_delivery",
    {
      p_invitation_id: invitationId,
      p_delivery_status: deliveryStatus,
    },
  );
  if (error) {
    return {
      persisted: false,
      deliveryStatus: "not_sent",
      reason: isMissingInviteDeliveryPersistRpc(error.message)
        ? "delivery_persist_rpc_absent"
        : "delivery_persist_failed",
    };
  }
  const payload = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  const stored = payload?.delivery_status;
  if (payload?.ok === true && isSalesPartnerInviteDeliveryStatus(stored)) {
    return { persisted: true, deliveryStatus: stored, reason: null };
  }
  return {
    persisted: false,
    deliveryStatus: "not_sent",
    reason: typeof payload?.reason === "string" ? payload.reason : "delivery_persist_rejected",
  };
}
