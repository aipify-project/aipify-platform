import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import {
  generateCommissionTermsDocument,
  projectCommissionTermsFactsFromCore,
  type CommissionTermsGenerationFacts,
  type MerchantCommissionFactRow,
} from "@/lib/kompis-document";
import { coreProductRowToApiDraft } from "@/lib/sales-partner-commercial-product/product-commission-core";
import {
  FUTURE_PURCHASE_COMMISSION_CORE,
  emptyFuturePurchasePolicySnapshot,
  parseFuturePurchasePolicySnapshot,
} from "@/lib/sales-partner-commercial-product/future-purchase-commission-policy";

const NO_STORE = { "Cache-Control": "no-store" } as const;

type MerchantFactsLoad =
  | { ok: true; rows: MerchantCommissionFactRow[] }
  | { ok: false; reason: "core_facts_unavailable" };

async function loadMerchantCommissionFactRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<MerchantFactsLoad> {
  const { data, error } = await supabase.rpc("list_sales_partner_merchant_products", {
    p_program_key: "tenant_commercial",
    p_published_only: false,
  });
  if (error) return { ok: false, reason: "core_facts_unavailable" };
  const payload = (data ?? {}) as { ok?: boolean; rows?: Record<string, unknown>[] };
  if (payload.ok === false) return { ok: false, reason: "core_facts_unavailable" };
  if (!Array.isArray(payload.rows)) return { ok: true, rows: [] };
  return {
    ok: true,
    rows: payload.rows.map((row) => {
      const mapped = coreProductRowToApiDraft(row);
      return {
        productName: mapped.draft.productName,
        currency: mapped.draft.currency,
        mode: mapped.draft.mode,
        fixedAmountMajor: mapped.draft.fixedAmountMajor,
        percentRate: mapped.draft.percentRate,
        earningTrigger: mapped.draft.earningTrigger,
        publicationStatus: mapped.draft.publicationStatus,
        isSubscriptionProduct: mapped.draft.isSubscriptionProduct,
        variants: mapped.draft.variants,
      };
    }),
  };
}

/**
 * One-click Kompis commission-terms generation.
 * Feature owner: CUSTOMER APP. Facts from Core program rules + configured
 * merchant product commissions — never invent rates. Does not auto-publish.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const sourceLocale =
      typeof body?.sourceLocale === "string" && body.sourceLocale.trim()
        ? body.sourceLocale.trim()
        : "no";

    const companyFromBody =
      typeof body?.companyDisplayName === "string" ? body.companyDisplayName : null;
    const companyDisplayName =
      companyFromBody?.trim() ||
      access.context.workspace_name?.trim() ||
      access.context.licensed_to?.trim() ||
      null;

    const merchantLoad = await loadMerchantCommissionFactRows(supabase);
    if (!merchantLoad.ok) {
      return NextResponse.json(
        {
          ok: false,
          reason: "core_facts_unavailable",
          clarifications: [{ key: "core_facts_unavailable", question: "core_facts_unavailable" }],
          autoPublished: false,
          coreFactsProjected: false,
        },
        { status: 422, headers: NO_STORE },
      );
    }

    const dedicatedPolicy = await supabase.rpc(FUTURE_PURCHASE_COMMISSION_CORE.getMerchant, {
      p_program_key: "tenant_commercial",
    });
    let futurePurchasePolicy = emptyFuturePurchasePolicySnapshot();
    if (!dedicatedPolicy.error && dedicatedPolicy.data) {
      futurePurchasePolicy = parseFuturePurchasePolicySnapshot(dedicatedPolicy.data);
    } else {
      const existingPolicy = await supabase.rpc("get_sales_partner_attribution_policy", {
        p_program_key: "tenant_commercial",
      });
      if (!existingPolicy.error) {
        futurePurchasePolicy = parseFuturePurchasePolicySnapshot(existingPolicy.data);
      }
    }

    const facts: CommissionTermsGenerationFacts = projectCommissionTermsFactsFromCore({
      sourceLocale,
      companyDisplayName,
      payingEntityName:
        typeof body?.payingEntityName === "string" ? body.payingEntityName : null,
      merchantRows: merchantLoad.rows,
      payoutPolicySummary:
        typeof body?.payoutPolicySummary === "string" ? body.payoutPolicySummary : null,
      refundPolicySummary:
        typeof body?.refundPolicySummary === "string" ? body.refundPolicySummary : null,
      futurePurchasePolicy,
    });

    const result = generateCommissionTermsDocument(facts);
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          reason: result.reason,
          clarifications: result.clarifications,
          usedFacts: result.usedFacts,
          autoPublished: false,
          coreFactsProjected: true,
        },
        { status: 422, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        title: result.title,
        bodyHtml: result.bodyHtml,
        sourceLocale: result.sourceLocale,
        usedFacts: result.usedFacts,
        legalReviewRecommended: true,
        autoPublished: false,
        financialSeparation: result.financialSeparation,
        coreFactsProjected: true,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate seller commission terms";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "generate_failed", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
