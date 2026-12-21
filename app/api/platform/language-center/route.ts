import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildLanguageCenterBundle } from "@/lib/global-language-center/center-bundle";
import { LANGUAGE_CENTER_RPC, interpretLanguageCenterRpcError } from "@/lib/global-language-center/core-rpc";
import { appendHistory, upsertDraftLocale } from "@/lib/global-language-center/draft-store";
import { planSupportReplyLocales } from "@/lib/global-language-center/email-studio-locale";
import type { MetadataLocaleInput } from "@/lib/global-language-center/locale-registry";
import { runTranslationBatch } from "@/lib/global-language-center/translation-adapter";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

async function requirePlatformAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE }) };
  }
  const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
  if (error || !isAdmin) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE }) };
  }
  return { supabase, user };
}

export async function GET() {
  try {
    const access = await requirePlatformAdmin();
    if ("error" in access && access.error) return access.error;
    const bundle = buildLanguageCenterBundle();

    const { data, error } = await access.supabase!.rpc(LANGUAGE_CENTER_RPC.getBundle);
    if (!error && data) {
      return NextResponse.json(
        {
          ...bundle,
          durable: data,
          durablePersistenceAvailable: true,
        },
        { headers: NO_STORE },
      );
    }

    const missing = interpretLanguageCenterRpcError(error?.message).missing;
    return NextResponse.json(
      {
        ...bundle,
        durablePersistenceAvailable: false,
        durablePersistenceReason: missing ? "rpc_missing_awaiting_staging_yes" : "rpc_error",
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to load Language Center" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  try {
    const access = await requirePlatformAdmin();
    if ("error" in access && access.error) return access.error;

    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      payload?: Record<string, unknown>;
    };
    const action = body.action ?? "";
    const payload = body.payload ?? {};

    if (action === "create_draft_locale") {
      const input: MetadataLocaleInput = {
        id: String(payload.id ?? ""),
        bcp47: payload.bcp47 ? String(payload.bcp47) : undefined,
        displayName: String(payload.displayName ?? ""),
        nativeName: payload.nativeName ? String(payload.nativeName) : undefined,
        direction: payload.direction === "rtl" ? "rtl" : "ltr",
        status: "draft",
        customerActive: false,
        publicEnabled: false,
      };

      const { data: durable, error: durableError } = await access.supabase!.rpc(
        LANGUAGE_CENTER_RPC.upsertLanguage,
        {
          p_payload: {
            locale_id: input.id,
            bcp47: input.bcp47,
            display_name: input.displayName,
            native_name: input.nativeName,
            direction: input.direction,
            status: "draft",
          },
        },
      );
      if (!durableError && durable) {
        return NextResponse.json(
          {
            ok: true,
            durable: true,
            draft: durable,
            bundle: buildLanguageCenterBundle(),
          },
          { headers: NO_STORE },
        );
      }

      const result = upsertDraftLocale(input, access.user!.id);
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400, headers: NO_STORE });
      }
      return NextResponse.json(
        {
          ok: true,
          durable: false,
          durablePersistenceReason: interpretLanguageCenterRpcError(durableError?.message).missing
            ? "rpc_missing_awaiting_staging_yes"
            : "rpc_error_fallback_process_store",
          draft: result.draft,
          bundle: buildLanguageCenterBundle(),
        },
        { headers: NO_STORE },
      );
    }

    if (action === "mock_translate_missing") {
      const targetLocaleId = String(payload.targetLocaleId ?? "");
      const bundle = buildLanguageCenterBundle();
      const units = bundle.coverage.staleUnits
        .filter((u) => u.localeId === targetLocaleId)
        .slice(0, 20);
      const result = runTranslationBatch({ targetLocaleId, units });
      appendHistory({
        actor: access.user!.id,
        action: "mock_translation_batch",
        detail: `Mock translate → ${targetLocaleId} · ${result.unitsProcessed} units · paid blocked`,
        localeId: targetLocaleId,
        costMinor: 0,
      });
      return NextResponse.json(
        { ok: true, result, bundle: buildLanguageCenterBundle() },
        { headers: NO_STORE },
      );
    }

    if (action === "preview_bilingual_support") {
      const requestedStaff = String(payload.staffUiLocale ?? "").trim();
      const staffUiLocale = requestedStaff
        ? matchCustomerActiveLocale(requestedStaff)
        : matchCustomerActiveLocale(await getLocale());
      const requestedRecipient = payload.recipientPreferredLocale
        ? String(payload.recipientPreferredLocale).trim()
        : "";
      const recipientPreferredLocale = requestedRecipient
        ? matchCustomerActiveLocale(requestedRecipient)
        : null;
      const requestedOrg = payload.organizationDefaultLocale
        ? String(payload.organizationDefaultLocale).trim()
        : "";
      const organizationDefaultLocale = requestedOrg
        ? matchCustomerActiveLocale(requestedOrg)
        : null;
      if (
        !staffUiLocale ||
        (requestedRecipient && !recipientPreferredLocale) ||
        (requestedOrg && !organizationDefaultLocale)
      ) {
        return NextResponse.json(
          { ok: false, error: "missing_locale_copy" },
          { status: 400, headers: NO_STORE },
        );
      }
      const planned = planSupportReplyLocales({
        originalText: String(payload.originalText ?? ""),
        staffUiLocale,
        recipientPreferredLocale,
        organizationDefaultLocale,
      });
      return NextResponse.json(
        {
          ok: true,
          preview: planned.preview,
          emailPlan: planned.emailPlan,
          sendAllowed: false,
        },
        { headers: NO_STORE },
      );
    }

    if (action === "refresh_coverage") {
      appendHistory({
        actor: access.user!.id,
        action: "coverage_scanned",
        detail: "Locale coverage rescanned against English baseline",
      });
      return NextResponse.json(
        { ok: true, bundle: buildLanguageCenterBundle() },
        { headers: NO_STORE },
      );
    }

    if (action === "check_seo_readiness") {
      appendHistory({
        actor: access.user!.id,
        action: "seo_readiness_checked",
        detail: "SEO readiness checked (GSC writes blocked)",
      });
      return NextResponse.json(
        { ok: true, bundle: buildLanguageCenterBundle() },
        { headers: NO_STORE },
      );
    }

    return NextResponse.json({ error: "unknown_action" }, { status: 400, headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "Action failed" }, { status: 500, headers: NO_STORE });
  }
}
