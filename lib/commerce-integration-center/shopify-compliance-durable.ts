/**
 * Durable Shopify compliance processing (customers/data_request, customers/redact, shop/redact).
 * HTTP ACK alone is insufficient — requests must be enqueued and processed.
 * Vault/connection revoke requires owner YES + env flag (never silent Production delete).
 */

import { createHash } from "node:crypto";
import { redactShopifyCompliancePayloadForAudit } from "./shopify-privacy-minimize";

export const SHOPIFY_COMPLIANCE_DURABLE_TOPICS = [
  "customers/data_request",
  "customers/redact",
  "shop/redact",
] as const;

export type ShopifyComplianceTopic =
  (typeof SHOPIFY_COMPLIANCE_DURABLE_TOPICS)[number];

/** Owner YES shopify_compliance_webhooks_durable_execution with production_vault_delete_on_shop_redact=YES */
export const SHOPIFY_COMPLIANCE_VAULT_DELETE_ENV =
  "AIPIFY_SHOPIFY_COMPLIANCE_VAULT_DELETE_ON_SHOP_REDACT" as const;

export function isShopifyComplianceVaultDeleteAuthorized(): boolean {
  return process.env[SHOPIFY_COMPLIANCE_VAULT_DELETE_ENV] === "true";
}

export type ShopifyComplianceDurablePlan = {
  topic: ShopifyComplianceTopic;
  shop_domain: string | null;
  shop_id: string | null;
  customer_external_id: string | null;
  order_ids: unknown[];
  webhook_idempotency_key: string;
  payload_fingerprint: string;
  due_within_days: 30;
  actions: string[];
};

export function buildShopifyComplianceDurablePlan(input: {
  topic: string;
  body: Record<string, unknown>;
  webhookId: string;
  rawBody: string;
}): ShopifyComplianceDurablePlan | { error: "unsupported_topic" } {
  if (
    !SHOPIFY_COMPLIANCE_DURABLE_TOPICS.includes(
      input.topic as ShopifyComplianceTopic,
    )
  ) {
    return { error: "unsupported_topic" };
  }
  const topic = input.topic as ShopifyComplianceTopic;
  const audit = redactShopifyCompliancePayloadForAudit(topic, input.body);
  const orderIds = Array.isArray(audit.orders_requested)
    ? audit.orders_requested
    : Array.isArray(audit.orders_to_redact)
      ? audit.orders_to_redact
      : [];

  const idempotencyKey = input.webhookId
    ? createHash("sha256").update(input.webhookId).digest("hex").slice(0, 24)
    : createHash("sha256").update(input.rawBody).digest("hex").slice(0, 24);

  const fingerprint = createHash("sha256")
    .update(input.rawBody)
    .digest("hex")
    .slice(0, 32);

  const actions: string[] =
    topic === "customers/data_request"
      ? ["enqueue", "export_ids_only", "no_email_send"]
      : topic === "customers/redact"
        ? ["enqueue", "redact_customer_ids_if_any", "no_pii_assumed"]
        : [
            "enqueue",
            isShopifyComplianceVaultDeleteAuthorized()
              ? "revoke_shopify_connection_and_vault"
              : "await_vault_delete_yes",
          ];

  return {
    topic,
    shop_domain:
      typeof audit.shop_domain === "string" ? audit.shop_domain : null,
    shop_id: audit.shop_id != null ? String(audit.shop_id) : null,
    customer_external_id:
      audit.customer_id != null ? String(audit.customer_id) : null,
    order_ids: orderIds,
    webhook_idempotency_key: idempotencyKey,
    payload_fingerprint: fingerprint,
    due_within_days: 30,
    actions,
  };
}

export type ShopifyComplianceDurableResult = {
  ok: boolean;
  durable_execution: string;
  plan: ShopifyComplianceDurablePlan;
  enqueue?: Record<string, unknown> | null;
  process?: Record<string, unknown> | null;
  error?: string;
};

/**
 * Enqueue + process when Core RPCs exist. Fail soft if SQL candidate not applied yet.
 * Never sends email. Vault delete only when env YES flag is set.
 */
export async function runShopifyComplianceDurable(
  plan: ShopifyComplianceDurablePlan,
): Promise<ShopifyComplianceDurableResult> {
  let admin: ReturnType<
    typeof import("@/lib/supabase/service-role").createServiceRoleClient
  >;
  try {
    const { createServiceRoleClient } = await import(
      "@/lib/supabase/service-role"
    );
    admin = createServiceRoleClient();
  } catch {
    return {
      ok: false,
      durable_execution: "pending_sql_and_service_role",
      plan,
      error: "service_role_unavailable",
    };
  }

  const { data: enqueued, error: enqueueError } = await admin.rpc(
    "enqueue_shopify_compliance_request",
    {
      p_topic: plan.topic,
      p_shop_domain: plan.shop_domain,
      p_shop_id: plan.shop_id,
      p_customer_external_id: plan.customer_external_id,
      p_order_ids: plan.order_ids,
      p_webhook_idempotency_key: plan.webhook_idempotency_key,
      p_payload_fingerprint: plan.payload_fingerprint,
      p_due_within_days: plan.due_within_days,
    },
  );

  if (enqueueError) {
    const missing =
      /could not find|does not exist|function .*enqueue_shopify_compliance/i.test(
        enqueueError.message,
      );
    return {
      ok: false,
      durable_execution: missing
        ? "pending_sql_candidate_apply"
        : "enqueue_failed",
      plan,
      enqueue: null,
      error: enqueueError.message.slice(0, 180),
    };
  }

  const row = (enqueued ?? {}) as { id?: string; status?: string };
  if (!row.id) {
    return {
      ok: false,
      durable_execution: "enqueue_missing_id",
      plan,
      enqueue: (enqueued as Record<string, unknown>) ?? null,
      error: "missing_request_id",
    };
  }

  const allowVault = isShopifyComplianceVaultDeleteAuthorized();
  const { data: processed, error: processError } = await admin.rpc(
    "process_shopify_compliance_request",
    {
      p_request_id: row.id,
      p_allow_vault_delete: allowVault,
    },
  );

  if (processError) {
    return {
      ok: true,
      durable_execution: "enqueued_process_failed",
      plan,
      enqueue: (enqueued as Record<string, unknown>) ?? null,
      process: null,
      error: processError.message.slice(0, 180),
    };
  }

  const processRow = (processed ?? {}) as { status?: string };
  return {
    ok: true,
    durable_execution: processRow.status ?? "processed",
    plan,
    enqueue: (enqueued as Record<string, unknown>) ?? null,
    process: (processed as Record<string, unknown>) ?? null,
  };
}
