/**
 * Map APP product-commission drafts ↔ Core RPC payloads.
 * Writers remain gated by PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED.
 */

import {
  majorToMinor,
  percentToBasisPoints,
} from "./merchant-writer-core";
import type { ProductCommissionRegisterDraft } from "./product-commission-register";
import { parseMerchantProductVariants } from "./merchant-product-variants";

export function draftToUpsertRpcArgs(input: {
  draft: ProductCommissionRegisterDraft;
  productId?: string | null;
  idempotencyKey: string;
  sourceConnectionId?: string | null;
  sourceProviderId?: string | null;
}) {
  const { draft } = input;
  return {
    p_program_key: "tenant_commercial",
    p_product_id: input.productId ?? null,
    p_product_name: draft.productName,
    p_reference_price_minor:
      draft.referencePriceMajor != null ? majorToMinor(draft.referencePriceMajor) : null,
    p_currency: draft.currency,
    p_mode: draft.mode,
    p_fixed_amount_minor:
      draft.mode === "fixed" && draft.fixedAmountMajor != null
        ? majorToMinor(draft.fixedAmountMajor)
        : null,
    p_percent_basis_points:
      draft.mode === "percent" && draft.percentRate != null
        ? percentToBasisPoints(draft.percentRate)
        : null,
    p_earning_trigger: draft.earningTrigger,
    // Recurring period terms live on ProductCommissionRegisterDraft for A7 / CSP
    // rate-version Core (V5.1). Merchant product upsert signature does not accept
    // p_recurring_* until a separate SQL YES extends that RPC — do not send extras.
    p_sales_page_url: draft.salesPageUrl,
    p_short_description: draft.shortDescription,
    p_image_url: draft.imageUrl,
    p_approval_delay_days: draft.approvalDelayDays,
    p_manual_approval_required: draft.manualApprovalRequired,
    p_is_subscription_product: draft.isSubscriptionProduct,
    p_exclude_from_general_fallback: draft.excludeFromGeneralFallback,
    p_provider_namespace: draft.providerNamespace,
    p_external_product_id: draft.externalProductId,
    p_external_variant_id: draft.externalVariantId,
    p_source_connection_id: input.sourceConnectionId ?? null,
    p_source_provider_id: input.sourceProviderId ?? draft.providerNamespace,
    p_idempotency_key: input.idempotencyKey,
  };
}

export function coreProductRowToApiDraft(row: Record<string, unknown>): {
  id: string;
  draft: ProductCommissionRegisterDraft;
  mappingStatus: string;
  sourceProviderId: string | null;
  updatedAt: string | null;
} {
  const mode = row.mode === "percent" ? "percent" : "fixed";
  const fixedMinor =
    typeof row.fixed_amount_minor === "number" ? row.fixed_amount_minor : null;
  const percentBp =
    typeof row.percent_basis_points === "number" ? row.percent_basis_points : null;
  const refMinor =
    typeof row.reference_price_minor === "number" ? row.reference_price_minor : null;
  const mapping = (row.mapping ?? null) as Record<string, unknown> | null;
  return {
    id: String(row.id),
    draft: {
      productName: typeof row.product_name === "string" ? row.product_name : "",
      referencePriceMajor: refMinor != null ? refMinor / 100 : null,
      currency: typeof row.currency === "string" ? row.currency : "NOK",
      mode,
      fixedAmountMajor: mode === "fixed" && fixedMinor != null ? fixedMinor / 100 : null,
      percentRate: mode === "percent" && percentBp != null ? percentBp / 100 : null,
      earningTrigger:
        row.earning_trigger === "second_distinct_paid_period" ||
        row.earning_trigger === "every_qualifying_payment"
          ? row.earning_trigger
          : "first_confirmed_payment",
      recurringStartPeriod:
        typeof row.recurring_start_period === "number" &&
        Number.isInteger(row.recurring_start_period) &&
        row.recurring_start_period >= 1
          ? row.recurring_start_period
          : 1,
      recurringMaxPeriods:
        typeof row.recurring_max_periods === "number" &&
        Number.isInteger(row.recurring_max_periods) &&
        row.recurring_max_periods >= 1
          ? row.recurring_max_periods
          : null,
      providerNamespace:
        typeof mapping?.provider_namespace === "string" ? mapping.provider_namespace : null,
      externalProductId:
        typeof mapping?.external_product_id === "string" ? mapping.external_product_id : null,
      externalVariantId:
        typeof mapping?.external_variant_id === "string" ? mapping.external_variant_id : null,
      salesPageUrl: typeof row.sales_page_url === "string" ? row.sales_page_url : null,
      shortDescription:
        typeof row.short_description === "string" ? row.short_description : null,
      imageUrl: typeof row.image_url === "string" ? row.image_url : null,
      approvalDelayDays:
        typeof row.approval_delay_days === "number" ? row.approval_delay_days : null,
      manualApprovalRequired: row.manual_approval_required !== false,
      isSubscriptionProduct: row.is_subscription_product === true,
      publicationStatus:
        row.publication_status === "published" ||
        row.publication_status === "archived" ||
        row.publication_status === "excluded"
          ? row.publication_status
          : "draft",
      excludeFromGeneralFallback: row.exclude_from_general_fallback === true,
      variants: parseMerchantProductVariants(row.variants_json),
    },
    mappingStatus: mapping ? "mapped_product" : "unmapped",
    sourceProviderId:
      typeof row.source_provider_id === "string" ? row.source_provider_id : null,
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : null,
  };
}
