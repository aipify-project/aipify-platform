/**
 * Merchant commission rule precedence for tenant_commercial programs.
 * Modes: general_only | product_only | combined (variant > product > optional general).
 */

import type {
  ProductCommissionRegisterDraft,
  ProductCommissionScopeMode,
  ProductEarningTrigger,
} from "./product-commission-register";
import type { MerchantCommissionRuleDraft } from "./commission-rules";

export type MatchedCommissionSource =
  | "variant"
  | "product"
  | "general"
  | "excluded"
  | "unmapped"
  | "none";

export type OrderLineMappingInput = {
  providerNamespace: string;
  externalProductId: string | null;
  externalVariantId: string | null;
};

export type ProductRuleRow = {
  id: string;
  draft: ProductCommissionRegisterDraft;
};

export type PrecedenceDecision = {
  source: MatchedCommissionSource;
  productRuleId: string | null;
  rule: ProductCommissionRegisterDraft | MerchantCommissionRuleDraft | null;
  earningTrigger: ProductEarningTrigger | "general_default" | null;
  reason: string;
};

function matchesVariant(row: ProductRuleRow, line: OrderLineMappingInput): boolean {
  const d = row.draft;
  return (
    !!d.providerNamespace &&
    d.providerNamespace === line.providerNamespace &&
    !!d.externalVariantId &&
    d.externalVariantId === line.externalVariantId
  );
}

function matchesProduct(row: ProductRuleRow, line: OrderLineMappingInput): boolean {
  const d = row.draft;
  return (
    !!d.providerNamespace &&
    d.providerNamespace === line.providerNamespace &&
    !!d.externalProductId &&
    d.externalProductId === line.externalProductId &&
    !d.externalVariantId
  );
}

/**
 * Resolve commission rule for one purchased line.
 * Exact variant mapping always beats product mapping.
 * Title/slug/price matching is forbidden — only provider IDs.
 */
export function resolveLineCommissionRule(input: {
  scopeMode: ProductCommissionScopeMode;
  line: OrderLineMappingInput;
  productRules: ProductRuleRow[];
  generalRule: MerchantCommissionRuleDraft | null;
  /** Combined mode only: merchant must opt in to general fallback. */
  generalFallbackEnabled: boolean;
}): PrecedenceDecision {
  const active = input.productRules.filter(
    (r) =>
      r.draft.publicationStatus === "published" || r.draft.publicationStatus === "excluded",
  );

  const variant = active.find((r) => matchesVariant(r, input.line));
  if (variant) {
    if (variant.draft.publicationStatus === "excluded" || variant.draft.excludeFromGeneralFallback) {
      return {
        source: "excluded",
        productRuleId: variant.id,
        rule: null,
        earningTrigger: null,
        reason: "explicit_variant_exclusion",
      };
    }
    return {
      source: "variant",
      productRuleId: variant.id,
      rule: variant.draft,
      earningTrigger: variant.draft.earningTrigger,
      reason: "exact_variant_mapping",
    };
  }

  const product = active.find((r) => matchesProduct(r, input.line));
  if (product) {
    if (product.draft.publicationStatus === "excluded" || product.draft.excludeFromGeneralFallback) {
      return {
        source: "excluded",
        productRuleId: product.id,
        rule: null,
        earningTrigger: null,
        reason: "explicit_product_exclusion",
      };
    }
    return {
      source: "product",
      productRuleId: product.id,
      rule: product.draft,
      earningTrigger: product.draft.earningTrigger,
      reason: "exact_product_mapping",
    };
  }

  if (input.scopeMode === "product_only") {
    return {
      source: "unmapped",
      productRuleId: null,
      rule: null,
      earningTrigger: null,
      reason: "product_only_unmapped_no_commission",
    };
  }

  if (input.scopeMode === "general_only") {
    if (!input.generalRule) {
      return {
        source: "none",
        productRuleId: null,
        rule: null,
        earningTrigger: null,
        reason: "general_only_missing_rule",
      };
    }
    return {
      source: "general",
      productRuleId: null,
      rule: input.generalRule,
      earningTrigger: "general_default",
      reason: "general_only",
    };
  }

  // combined
  if (!input.generalFallbackEnabled || !input.generalRule) {
    return {
      source: "unmapped",
      productRuleId: null,
      rule: null,
      earningTrigger: null,
      reason: "combined_unmapped_general_fallback_disabled",
    };
  }

  return {
    source: "general",
    productRuleId: null,
    rule: input.generalRule,
    earningTrigger: "general_default",
    reason: "combined_general_fallback",
  };
}
