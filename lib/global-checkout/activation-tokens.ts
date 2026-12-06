/**
 * Single-use activation token helpers.
 * Raw token is returned to the buyer once; Core stores only SHA-256 hash.
 * Issuance/consume require activation-store SQL applied (separate YES).
 */

import { createHash, randomBytes } from "node:crypto";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { ACCOUNT_ACTIVATION_POLICY } from "./account-activation";

export function hashActivationToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function mintActivationTokenRaw(): string {
  return `act_${randomBytes(24).toString("base64url")}`;
}

export async function issuePublicCheckoutActivationToken(input: {
  purchaseRef: string;
  ttlMinutes?: number;
}): Promise<
  | { ok: true; rawToken: string; expiresAt: string; purchaseId: string }
  | { ok: false; error: string }
> {
  const rawToken = mintActivationTokenRaw();
  const tokenHash = hashActivationToken(rawToken);
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc("issue_public_checkout_activation_token", {
      p_purchase_ref: input.purchaseRef,
      p_token_hash: tokenHash,
      p_ttl_minutes: input.ttlMinutes ?? ACCOUNT_ACTIVATION_POLICY.activationTokenTtlMinutes,
    });
    if (error) {
      return {
        ok: false,
        error: error.message?.includes("function")
          ? "activation_store_rpc_missing"
          : "issue_failed",
      };
    }
    const row = data as Record<string, unknown> | null;
    if (!row || row.ok !== true) {
      return {
        ok: false,
        error: typeof row?.error === "string" ? row.error : "issue_rejected",
      };
    }
    return {
      ok: true,
      rawToken,
      expiresAt: String(row.expires_at),
      purchaseId: String(row.purchase_id),
    };
  } catch {
    return { ok: false, error: "issue_exception" };
  }
}

export async function consumePublicCheckoutActivationToken(input: {
  rawToken: string;
}): Promise<
  | { ok: true; purchase: Record<string, unknown> }
  | { ok: false; error: string }
> {
  const tokenHash = hashActivationToken(input.rawToken.trim());
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc("consume_public_checkout_activation_token", {
      p_token_hash: tokenHash,
    });
    if (error) {
      return {
        ok: false,
        error: error.message?.includes("function")
          ? "activation_store_rpc_missing"
          : "consume_failed",
      };
    }
    const row = data as Record<string, unknown> | null;
    if (!row || row.ok !== true) {
      return {
        ok: false,
        error: typeof row?.error === "string" ? row.error : "consume_rejected",
      };
    }
    return { ok: true, purchase: row };
  } catch {
    return { ok: false, error: "consume_exception" };
  }
}
