import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import { listDraftLocales } from "@/lib/global-language-center/draft-store";
import { listCustomerActiveGlobalLocales } from "@/lib/global-language-center/locale-registry";
import {
  mergeBusinessLanguageOptions,
  persistTenantBusinessLanguageSelection,
  searchBusinessLanguageOptions,
} from "@/lib/kompis-document";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function catalogPayload(query?: string | null) {
  const metadataLocales = listDraftLocales();
  const glcRows = listCustomerActiveGlobalLocales({ metadataLocales });
  const merged = mergeBusinessLanguageOptions({
    glcSuggested: glcRows.map((row) => ({
      id: row.id,
      bcp47: row.bcp47,
      displayName: row.displayName,
      nativeName: row.nativeName,
      direction: row.direction === "rtl" ? "rtl" : "ltr",
    })),
    includeExtendedCatalog: true,
  });
  const filtered = query
    ? searchBusinessLanguageOptions(merged, query)
    : merged;
  return {
    contentLocales: filtered,
    glcActiveIds: glcRows.map((row) => row.id),
    totalCatalog: merged.length,
  };
}

/**
 * Searchable tenant business languages for document creation.
 * Feature owner: CUSTOMER APP. Independent of Aipify UI locale whitelist.
 */
export async function GET(request: Request) {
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
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const url = new URL(request.url);
    const q = url.searchParams.get("q");
    return NextResponse.json({ ok: true, ...catalogPayload(q) }, { headers: NO_STORE });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "business_languages_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "business_languages_failed", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}

export async function PUT(request: Request) {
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
      typeof body?.sourceLocale === "string" ? body.sourceLocale : "no";
    const selectedLocales = Array.isArray(body?.selectedLocales)
      ? body.selectedLocales.filter((row): row is string => typeof row === "string")
      : [];

    const catalog = catalogPayload();
    const persisted = persistTenantBusinessLanguageSelection({
      sourceLocale,
      selectedLocales,
      glcActiveIds: catalog.glcActiveIds,
      catalog: catalog.contentLocales,
      actor: user.id,
    });
    if (!persisted.ok) {
      return NextResponse.json(
        { ok: false, error: persisted.error },
        { status: 422, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        selection: persisted.selection,
        draftLocalesUpserted: persisted.draftLocalesUpserted,
        documentLocalesToEnsure: persisted.documentLocalesToEnsure,
        contentLocales: catalogPayload().contentLocales,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to persist business languages";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "business_languages_failed", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
