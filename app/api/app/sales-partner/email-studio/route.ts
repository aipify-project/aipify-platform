import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { getLocale } from "@/lib/i18n/get-locale";
import { resolveEmailStudioWorkingLocale } from "@/lib/email-studio/working-locale";
import { createClient } from "@/lib/supabase/server";
import type { EmailStudioDraft } from "@/lib/email-studio/types";
import {
  activateEmailStudioDraft,
  restoreEmailStudioOriginal,
  saveEmailStudioDraft,
  storedVersionToDraft,
} from "@/lib/email-studio/persistence";
import {
  readEmailStudioVersionHistory,
  readEmailStudioWorkingVersion,
} from "@/lib/email-studio/core-rpc-read";
import { prepareEmailStudioTestSend } from "@/lib/email-studio/test-send";
import { buildEmailStudioKompisSuggestion } from "@/lib/email-studio/kompis-assist";
import { completeEmailStudioKompisPaidAssist } from "@/lib/email-studio/kompis-paid-completion";
import { isEmailStudioKompisPaidRuntimeActivated } from "@/lib/email-studio/kompis-paid";
import { validateEmailStudioActivation } from "@/lib/email-studio/activation-validation";
import { getEmailStudioDeliveryAnalytics } from "@/lib/email-studio/delivery-analytics";
import type { SalesPartnerWhiteLabelBranding } from "@/lib/sales-partner-commercial-product/white-label";

export const dynamic = "force-dynamic";

function statusForReason(reason: string): number {
  switch (reason) {
    case "persistence_closed":
    case "publish_closed":
    case "role_required":
    case "tenant_scope_denied":
    case "program_scope_denied":
      return 403;
    case "conflict":
      return 409;
    case "not_found":
    case "unknown_template":
    case "footer_unlocked":
    case "invalid_input":
      return 400;
    case "core_unavailable":
      return 503;
    default:
      return 500;
  }
}

async function requireEmailStudioAccess() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 }),
    };
  }
  const access = await requireReadyAppPortalContext(supabase);
  if (!access.ok) return access;
  const permission = await requireOrganizationViewPermission(
    supabase,
    "settings.view",
    "settings.manage",
  );
  if (!permission.ok) return permission;
  const organizationId = access.context.organization_id;
  if (!organizationId) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "organization_context_required" }, { status: 409 }),
    };
  }
  return { ok: true as const, supabase, user, organizationId };
}

/** GET ?templateKey=&locale=&history=1 */
export async function GET(request: Request) {
  try {
    const access = await requireEmailStudioAccess();
    if (!access.ok) return access.response;

    const url = new URL(request.url);
    const templateKey = (url.searchParams.get("templateKey") ?? "").trim();
    const locale = resolveEmailStudioWorkingLocale(
      url.searchParams.get("locale"),
      await getLocale(),
    );
    const history = url.searchParams.get("history") === "1";
    if (!templateKey) {
      return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400 });
    }
    if (!locale) {
      return NextResponse.json({ ok: false, reason: "missing_locale_copy" }, { status: 400 });
    }

    if (history) {
      const listed = await readEmailStudioVersionHistory({
        supabase: access.supabase,
        organizationId: access.organizationId,
        templateKey,
        locale,
      });
      if (!listed.ok) {
        return NextResponse.json({ ok: false, reason: listed.reason }, { status: statusForReason(listed.reason) });
      }
      return NextResponse.json({
        ok: true,
        history: listed.value.map((row) => ({
          id: row.id,
          versionStatus: row.versionStatus,
          revision: row.revision,
          subject: row.subject,
          updatedAt: row.updatedAt,
          activatedAt: row.activatedAt,
        })),
      });
    }

    const working = await readEmailStudioWorkingVersion({
      supabase: access.supabase,
      organizationId: access.organizationId,
      templateKey,
      locale,
    });
    if (!working.ok) {
      return NextResponse.json({ ok: false, reason: working.reason }, { status: statusForReason(working.reason) });
    }
    return NextResponse.json({
      ok: true,
      found: Boolean(working.value),
      draft: working.value ? storedVersionToDraft(working.value) : null,
      version: working.value,
      readPath: "core_rpc_or_service_role",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (isDatabaseExecutionError(message)) {
      const access_state = classifyAppPortalError(message);
      return NextResponse.json(
        { error: "load_error", access_state },
        { status: rpcErrorStatus(message, access_state) },
      );
    }
    console.error("[email-studio GET]", message);
    return NextResponse.json({ error: "load_error" }, { status: 500 });
  }
}

/**
 * POST actions: save | activate | restore
 * Never sends email.
 */
export async function POST(request: Request) {
  try {
    const access = await requireEmailStudioAccess();
    if (!access.ok) return access.response;

    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      draft?: EmailStudioDraft;
      templateKey?: string;
      locale?: string;
      expectedRevision?: string | null;
      branding?: SalesPartnerWhiteLabelBranding | null;
      recipient?: string | null;
      environment?: "staging" | "production";
      kompisAction?: string;
      kompisField?: "subject" | "body" | "heading" | "signature";
      kompisText?: string;
    };
    const action = typeof body.action === "string" ? body.action.trim() : "";

    if (action === "save") {
      if (!body.draft) {
        return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400 });
      }
      const locale = resolveEmailStudioWorkingLocale(body.draft.locale, await getLocale());
      if (!locale) {
        return NextResponse.json({ ok: false, reason: "missing_locale_copy" }, { status: 400 });
      }
      const saved = await saveEmailStudioDraft({
        organizationId: access.organizationId,
        userId: access.user.id,
        draft: { ...body.draft, locale },
        expectedRevision: body.expectedRevision ?? body.draft.revision,
      });
      if (!saved.ok) {
        return NextResponse.json({ ok: false, reason: saved.reason }, { status: statusForReason(saved.reason) });
      }
      return NextResponse.json({
        ok: true,
        draft: storedVersionToDraft(saved.value),
        version: saved.value,
      });
    }

    if (action === "activate") {
      const templateKey = typeof body.templateKey === "string" ? body.templateKey.trim() : body.draft?.templateKey;
      const locale = resolveEmailStudioWorkingLocale(
        typeof body.locale === "string" ? body.locale : body.draft?.locale,
        await getLocale(),
      );
      const expectedRevision =
        typeof body.expectedRevision === "string"
          ? body.expectedRevision
          : body.draft?.revision;
      if (!templateKey || !expectedRevision || !body.draft) {
        return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400 });
      }
      if (!locale) {
        return NextResponse.json({ ok: false, reason: "missing_locale_copy" }, { status: 400 });
      }
      const validation = validateEmailStudioActivation(body.draft);
      if (!validation.ok) {
        return NextResponse.json(
          { ok: false, reason: "validation_failed", validation },
          { status: 400 },
        );
      }
      const activated = await activateEmailStudioDraft({
        organizationId: access.organizationId,
        userId: access.user.id,
        templateKey,
        locale,
        expectedRevision,
      });
      if (!activated.ok) {
        return NextResponse.json(
          { ok: false, reason: activated.reason },
          { status: statusForReason(activated.reason) },
        );
      }
      return NextResponse.json({
        ok: true,
        draft: storedVersionToDraft(activated.value),
        version: activated.value,
        validation,
      });
    }

    if (action === "test_send") {
      if (!body.draft) {
        return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400 });
      }
      const prepared = prepareEmailStudioTestSend({
        draft: body.draft,
        branding: body.branding ?? null,
        recipient: body.recipient,
        environment: body.environment,
      });
      if (!prepared.ok) {
        return NextResponse.json(prepared, { status: 403 });
      }
      return NextResponse.json(prepared);
    }

    if (action === "assist") {
      const kompisAction = body.kompisAction;
      const field = body.kompisField ?? "body";
      const text = typeof body.kompisText === "string" ? body.kompisText : body.draft?.body ?? "";
      if (
        !kompisAction ||
        !["improve_text", "translate", "more_professional", "more_personal", "shorter", "propose_subject"].includes(
          kompisAction,
        )
      ) {
        return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400 });
      }
      const actionKey = kompisAction as
        | "improve_text"
        | "translate"
        | "more_professional"
        | "more_personal"
        | "shorter"
        | "propose_subject";
      const targetLocale = resolveEmailStudioWorkingLocale(
        (typeof body.draft?.locale === "string" && body.draft.locale) ||
          (typeof body.locale === "string" ? body.locale : ""),
        await getLocale(),
      );
      if (!targetLocale) {
        return NextResponse.json({ ok: false, reason: "missing_locale_copy" }, { status: 400 });
      }

      if (isEmailStudioKompisPaidRuntimeActivated()) {
        const paid = await completeEmailStudioKompisPaidAssist({
          organizationId: access.organizationId,
          action: actionKey,
          text,
          targetLocale,
        });
        if (paid.ok) {
          const suggestion = buildEmailStudioKompisSuggestion({
            action: actionKey,
            field,
            text,
            targetLocale,
            paidSuggestionText: paid.text,
            paidCallExecuted: true,
            estimatedUsd: paid.estimatedUsd,
            infrastructureModelAlias: paid.modelAlias,
          });
          return NextResponse.json({
            ok: true,
            suggestion,
            paid: {
              estimatedUsd: paid.estimatedUsd,
              inputTokens: paid.inputTokens,
              outputTokens: paid.outputTokens,
              modelAlias: paid.modelAlias,
              profileId: paid.profileId,
              providerKey: paid.providerKey,
              latencyMs: paid.latencyMs,
            },
          });
        }
      }

      const suggestion = buildEmailStudioKompisSuggestion({
        action: actionKey,
        field,
        text,
        targetLocale,
      });
      return NextResponse.json({ ok: true, suggestion });
    }

    if (action === "analytics") {
      return NextResponse.json({ ok: true, analytics: getEmailStudioDeliveryAnalytics() });
    }

    if (action === "restore") {
      const templateKey = typeof body.templateKey === "string" ? body.templateKey.trim() : "";
      const locale = resolveEmailStudioWorkingLocale(
        typeof body.locale === "string" ? body.locale : "",
        await getLocale(),
      );
      if (!templateKey) {
        return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400 });
      }
      if (!locale) {
        return NextResponse.json({ ok: false, reason: "missing_locale_copy" }, { status: 400 });
      }
      const restored = await restoreEmailStudioOriginal({
        organizationId: access.organizationId,
        userId: access.user.id,
        templateKey,
        locale,
      });
      if (!restored.ok) {
        return NextResponse.json(
          { ok: false, reason: restored.reason },
          { status: statusForReason(restored.reason) },
        );
      }
      return NextResponse.json({ ok: true, ...restored.value });
    }

    return NextResponse.json({ ok: false, reason: "invalid_input" }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (isDatabaseExecutionError(message)) {
      const access_state = classifyAppPortalError(message);
      return NextResponse.json(
        { error: "load_error", access_state },
        { status: rpcErrorStatus(message, access_state) },
      );
    }
    console.error("[email-studio POST]", message);
    return NextResponse.json({ error: "load_error" }, { status: 500 });
  }
}
