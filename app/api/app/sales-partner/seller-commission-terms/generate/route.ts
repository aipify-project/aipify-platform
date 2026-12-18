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
  type CommissionTermsGenerationFacts,
} from "@/lib/kompis-document";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * One-click Kompis commission-terms generation.
 * Feature owner: CUSTOMER APP. Facts must come from Core / verified org context —
 * never invent rates. Does not auto-publish or write drafts until the client confirms.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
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
        ? body.sourceLocale.trim().toLowerCase()
        : "no";

    // Prefer client-supplied verified facts from the settings workspace load;
    // never invent missing commercial values.
    const facts: CommissionTermsGenerationFacts = {
      sourceLocale,
      companyDisplayName:
        typeof body?.companyDisplayName === "string" ? body.companyDisplayName : null,
      payingEntityName:
        typeof body?.payingEntityName === "string" ? body.payingEntityName : null,
      monthlyQualificationRule:
        typeof body?.monthlyQualificationRule === "string"
          ? body.monthlyQualificationRule
          : null,
      annualQualificationRule:
        typeof body?.annualQualificationRule === "string"
          ? body.annualQualificationRule
          : null,
      variantRateSummaries: Array.isArray(body?.variantRateSummaries)
        ? body.variantRateSummaries.filter(
            (row): row is string => typeof row === "string" && row.trim().length > 0,
          )
        : [],
      payoutPolicySummary:
        typeof body?.payoutPolicySummary === "string" ? body.payoutPolicySummary : null,
      refundPolicySummary:
        typeof body?.refundPolicySummary === "string" ? body.refundPolicySummary : null,
      freeTrialQualifies:
        typeof body?.freeTrialQualifies === "boolean" ? body.freeTrialQualifies : null,
      oneTimeCommissionOnly:
        typeof body?.oneTimeCommissionOnly === "boolean"
          ? body.oneTimeCommissionOnly
          : null,
    };

    // Org display name fallback from resolved APP context when client omits it.
    if (!facts.companyDisplayName) {
      const orgName =
        access.context.workspace_name?.trim() ||
        access.context.licensed_to?.trim() ||
        null;
      if (orgName) facts.companyDisplayName = orgName;
    }

    const result = generateCommissionTermsDocument(facts);
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          reason: result.reason,
          clarifications: result.clarifications,
          usedFacts: result.usedFacts,
          autoPublished: false,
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
      { error: message, access_state, ok: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
