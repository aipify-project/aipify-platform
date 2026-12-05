import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  appendHistory,
  buildLanguageCenterBundle,
  previewBilingualSupportMessage,
  runTranslationBatch,
  upsertDraftLocale,
  type MetadataLocaleInput,
} from "@/lib/global-language-center";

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
    return NextResponse.json(buildLanguageCenterBundle(), { headers: NO_STORE });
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
      const result = upsertDraftLocale(input, access.user!.id);
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400, headers: NO_STORE });
      }
      return NextResponse.json(
        { ok: true, draft: result.draft, bundle: buildLanguageCenterBundle() },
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
      const preview = previewBilingualSupportMessage({
        originalText: String(payload.originalText ?? ""),
        originalLocaleId: payload.originalLocaleId
          ? String(payload.originalLocaleId)
          : null,
        staffUiLocale: String(payload.staffUiLocale ?? "en"),
        recipientPreferredLocale: payload.recipientPreferredLocale
          ? String(payload.recipientPreferredLocale)
          : null,
        organizationDefaultLocale: payload.organizationDefaultLocale
          ? String(payload.organizationDefaultLocale)
          : null,
      });
      return NextResponse.json({ ok: true, preview }, { headers: NO_STORE });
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
