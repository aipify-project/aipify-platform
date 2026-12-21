import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  SALES_PARTNER_PRIVATE_SIGNED_URL_TTL_SECONDS,
  SALES_PARTNER_PRIVATE_STORAGE,
} from "@/lib/shared-marketing/private-storage-contract";
import {
  buildEmailStudioBrandingLogoObjectPath,
  emailStudioBrandingLogoStorageNote,
  gateEmailStudioBrandingLogoUpload,
  validateEmailStudioLogoUploadProbe,
} from "@/lib/email-studio/branding-logo";
import { isSalesPartnerBrandingWritesActivated } from "@/lib/sales-partner-commercial-product/branding-core";
import { defaultSalesPartnerWhiteLabel } from "@/lib/sales-partner-commercial-product/white-label";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Branding logo upload intent + remove — reuses private storage + branding Core path.
 * Binary upload stays fail-closed until private storage YES.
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

    const body = (await request.json().catch(() => null)) as {
      action?: string;
      filename?: string;
      mime?: string;
      byte_length?: number;
      magic_prefix_b64?: string;
    } | null;

    const action = typeof body?.action === "string" ? body.action.trim() : "upload_intent";

    if (action === "remove") {
      if (!isSalesPartnerBrandingWritesActivated()) {
        return NextResponse.json(
          { ok: false, reason: "branding_writer_not_activated" },
          { status: 423, headers: NO_STORE },
        );
      }
      const current = await supabase.rpc("get_sales_partner_program_branding", {
        p_program_key: "tenant_commercial",
      });
      const branding = (current.data as { branding?: Record<string, unknown> } | null)?.branding;
      if (!branding) {
        return NextResponse.json(
          { ok: false, reason: "branding_not_found" },
          { status: 404, headers: NO_STORE },
        );
      }
      const storedDefaultLocale =
        typeof branding.default_locale === "string" ? branding.default_locale.trim() : "";
      if (!storedDefaultLocale) {
        return NextResponse.json(
          { ok: false, reason: "missing_locale_copy" },
          { status: 400, headers: NO_STORE },
        );
      }
      const upsert = await supabase.rpc("upsert_sales_partner_program_branding", {
        p_program_key: "tenant_commercial",
        p_company_name: branding.company_name,
        p_program_name: branding.program_name,
        p_logo_path: null,
        p_logo_content_type: null,
        p_primary_color: branding.primary_color,
        p_secondary_color: branding.secondary_color,
        p_website_url: branding.website_url ?? null,
        p_support_contact: branding.support_contact ?? null,
        p_contact_email: null,
        p_sender_display_name: branding.sender_display_name ?? null,
        p_reply_to_email: branding.reply_to_email ?? null,
        p_custom_from_allowed: Boolean(branding.custom_from_allowed),
        p_terms_url: branding.terms_url ?? null,
        p_privacy_url: branding.privacy_url ?? null,
        p_social_links: branding.social_links ?? [],
        p_program_locales:
          Array.isArray(branding.program_locales) && branding.program_locales.length
            ? branding.program_locales
            : defaultSalesPartnerWhiteLabel().programLocales,
        p_default_locale: storedDefaultLocale,
        p_idempotency_key: `logo-remove-${Date.now()}`,
      });
      if (upsert.error) {
        return NextResponse.json(
          { ok: false, reason: "branding_logo_remove_failed" },
          { status: 503, headers: NO_STORE },
        );
      }
      return NextResponse.json({ ok: true, removed: true, logoPath: null }, { headers: NO_STORE });
    }

    const gate = gateEmailStudioBrandingLogoUpload();
    if (!gate.ok) {
      return NextResponse.json(
        {
          ok: false,
          reason: gate.reason,
          storage_activated: SALES_PARTNER_PRIVATE_STORAGE.status === "activated",
          note: emailStudioBrandingLogoStorageNote(),
        },
        { status: 403, headers: NO_STORE },
      );
    }

    const commercial = await resolveCommercialPanelAccess({ prefer: "sales_partner_commercial" });
    if (
      commercial.kind !== "allowed" ||
      commercial.source !== "tenant_commercial" ||
      !commercial.organizationId ||
      !commercial.programId
    ) {
      return NextResponse.json({ ok: false, reason: "forbidden" }, { status: 403, headers: NO_STORE });
    }

    const filenameRaw = typeof body?.filename === "string" ? body.filename.trim() : "";
    const mime = typeof body?.mime === "string" ? body.mime.trim() : "";
    if (!filenameRaw || !mime || typeof body?.magic_prefix_b64 !== "string") {
      return NextResponse.json({ ok: false, reason: "invalid_payload" }, { status: 400, headers: NO_STORE });
    }

    let prefixBytes: Uint8Array;
    try {
      prefixBytes = Uint8Array.from(Buffer.from(body.magic_prefix_b64, "base64"));
    } catch {
      return NextResponse.json(
        { ok: false, reason: "invalid_magic_prefix" },
        { status: 400, headers: NO_STORE },
      );
    }

    const probe = validateEmailStudioLogoUploadProbe({
      bytes: prefixBytes,
      declaredMime: mime,
      filename: filenameRaw,
      byteLength: typeof body.byte_length === "number" ? body.byte_length : undefined,
    });
    if (!probe.ok) {
      return NextResponse.json(
        { ok: false, reason: probe.reason },
        { status: 400, headers: NO_STORE },
      );
    }

    const objectPath = buildEmailStudioBrandingLogoObjectPath({
      organizationId: commercial.organizationId,
      programId: commercial.programId,
      filename: filenameRaw.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120),
    });
    if (!objectPath.ok) {
      return NextResponse.json(
        { ok: false, reason: objectPath.reason },
        { status: 400, headers: NO_STORE },
      );
    }

    const signed = await supabase.storage
      .from(SALES_PARTNER_PRIVATE_STORAGE.bucket)
      .createSignedUploadUrl(objectPath.path);

    if (signed.error || !signed.data?.signedUrl) {
      return NextResponse.json(
        {
          ok: false,
          reason: "signed_upload_failed",
          detail: "bucket_or_policy_pending_owner_yes",
        },
        { status: 503, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        bucket: SALES_PARTNER_PRIVATE_STORAGE.bucket,
        path: objectPath.path,
        signed_url: signed.data.signedUrl,
        token: signed.data.token,
        mime: probe.mime,
        ttl_seconds: SALES_PARTNER_PRIVATE_SIGNED_URL_TTL_SECONDS,
        note: emailStudioBrandingLogoStorageNote(),
        next: "upload_to_signed_url_then_patch_branding_logoPath",
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "logo_upload_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { ok: false, error: "branding_logo_failed", access_state },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}

export async function GET() {
  const gate = gateEmailStudioBrandingLogoUpload();
  return NextResponse.json(
    {
      ok: true,
      uploadAllowed: gate.ok,
      reason: gate.ok ? null : gate.reason,
      brandingWritesActivated: isSalesPartnerBrandingWritesActivated(),
      storage: SALES_PARTNER_PRIVATE_STORAGE.status,
      note: emailStudioBrandingLogoStorageNote(),
    },
    { headers: NO_STORE },
  );
}
