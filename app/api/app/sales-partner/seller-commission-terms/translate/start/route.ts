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
  getPaidTranslationUsageSnapshot,
  KC_DOC_PAID_TRANSLATION_YES,
  prepareDocumentTranslationPlan,
  translateDocumentWithProvider,
} from "@/lib/kompis-document";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Start scoped paid document translation (YES_KC_DOC_PAID_TRANSLATION_PROOF_V1).
 * Feature owner: CUSTOMER APP. Never auto-publishes. Hard-capped.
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
    const documentId =
      typeof body?.documentId === "string" && body.documentId.trim()
        ? body.documentId.trim()
        : `seller_commission_terms:${access.context.organization_id ?? "unknown"}`;
    const sourceLocale =
      typeof body?.sourceLocale === "string" ? body.sourceLocale : "no";
    const title = typeof body?.title === "string" ? body.title : "";
    const bodyHtml = typeof body?.bodyHtml === "string" ? body.bodyHtml : "";
    const targetLocales = Array.isArray(body?.targetLocales)
      ? body.targetLocales.filter((row): row is string => typeof row === "string")
      : [];
    const yesToken =
      typeof body?.yesToken === "string" ? body.yesToken.trim() : "";

    if (yesToken !== KC_DOC_PAID_TRANSLATION_YES.token) {
      return NextResponse.json(
        {
          ok: false,
          error: "yes_token_required",
          expected: KC_DOC_PAID_TRANSLATION_YES.token,
          mockNotAcceptedAsProof: true,
        },
        { status: 403, headers: NO_STORE },
      );
    }

    const prepared = prepareDocumentTranslationPlan({
      documentId,
      sourceLocale,
      title,
      bodyHtml,
      targetLocales,
    });
    if (!prepared.ok) {
      return NextResponse.json(
        { ok: false, error: prepared.error, mockNotAcceptedAsProof: true },
        { status: 422, headers: NO_STORE },
      );
    }
    if (!prepared.paidStartAllowed) {
      return NextResponse.json(
        {
          ok: false,
          error: "paid_start_blocked",
          paidStartBlockCode: prepared.paidStartBlockCode,
          cost: prepared.cost,
          mockNotAcceptedAsProof: true,
        },
        { status: 403, headers: NO_STORE },
      );
    }

    const drafts: Array<{
      targetLocale: string;
      title: string;
      bodyHtml: string;
      directionHint: "ltr" | "rtl";
      usage: {
        estimatedUsd: number;
        actualUsd: number;
        inputTokens: number;
        outputTokens: number;
        model: string;
      };
    }> = [];

    for (const unit of prepared.units) {
      const translated = await translateDocumentWithProvider({
        unitKey: unit.unitKey,
        sourceLocale: unit.sourceLocale,
        targetLocale: unit.targetLocale,
        title,
        bodyHtml,
      });
      if (!translated.ok) {
        return NextResponse.json(
          {
            ok: false,
            error: translated.code,
            detail: translated.detail,
            completedDrafts: drafts,
            usage: getPaidTranslationUsageSnapshot(),
            autoPublished: false,
            mock: false,
          },
          { status: 502, headers: NO_STORE },
        );
      }
      drafts.push({
        targetLocale: unit.targetLocale,
        title: translated.title,
        bodyHtml: translated.bodyHtml,
        directionHint: translated.directionHint,
        usage: translated.usage,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        drafts,
        autoPublished: false,
        mock: false,
        neverAutoPublish: true,
        yesToken: KC_DOC_PAID_TRANSLATION_YES.token,
        usage: getPaidTranslationUsageSnapshot(),
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to start document translation";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "seller_commission_terms_translate_failed", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
