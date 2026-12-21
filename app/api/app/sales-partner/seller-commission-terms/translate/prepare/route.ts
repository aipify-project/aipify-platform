import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import { prepareDocumentTranslationPlan } from "@/lib/kompis-document";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Prepare (dry-run) document translation plan for seller commission terms.
 * Feature owner: CUSTOMER APP. Never starts paid provider calls from this route.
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

    return NextResponse.json(
      {
        ok: true,
        paidCallsAllowed: prepared.paidCallsAllowed,
        requiresOwnerYes: prepared.requiresOwnerYes,
        neverAutoPublish: prepared.neverAutoPublish,
        yesToken: prepared.yesToken,
        units: prepared.units,
        cost: prepared.cost,
        paidStartAllowed: prepared.paidStartAllowed,
        paidStartBlockCode: prepared.paidStartBlockCode,
        mockNotAcceptedAsProof: prepared.mockNotAcceptedAsProof,
        started: false,
        notice: prepared.paidStartAllowed
          ? "paid_start_allowed"
          : "paid_translation_blocked_awaiting_owner_yes_or_env_arm",
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to prepare document translation";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "seller_commission_terms_translate_failed", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
