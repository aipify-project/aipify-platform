import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { LOCALES } from "@/lib/i18n/config";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { createClient } from "@/lib/supabase/server";
import {
  isSalesPartnerBrandingWritesActivated,
  salesPartnerBrandingCoreStatus,
} from "@/lib/sales-partner-commercial-product/branding-core";
import {
  defaultSalesPartnerWhiteLabel,
  validateSalesPartnerWhiteLabel,
  type SalesPartnerWhiteLabelBranding,
} from "@/lib/sales-partner-commercial-product/white-label";

type CoreBrandingRow = {
  company_name?: string;
  program_name?: string;
  logo_path?: string | null;
  logo_content_type?: string | null;
  primary_color?: string;
  secondary_color?: string;
  website_url?: string | null;
  support_contact?: string | null;
  sender_display_name?: string | null;
  reply_to_email?: string | null;
  custom_from_allowed?: boolean;
  terms_url?: string | null;
  privacy_url?: string | null;
  social_links?: Array<{ network?: string; url?: string }> | null;
  program_locales?: string[] | null;
  default_locale?: string | null;
};

function mapCoreBranding(row: CoreBrandingRow | null | undefined): SalesPartnerWhiteLabelBranding {
  if (!row) return defaultSalesPartnerWhiteLabel();
  const programLocales = Array.isArray(row.program_locales) && row.program_locales.length
    ? row.program_locales.filter((x): x is string => typeof x === "string")
    : defaultSalesPartnerWhiteLabel().programLocales;
  const storedDefaultLocale = typeof row.default_locale === "string" ? row.default_locale.trim() : "";
  return {
    companyName: String(row.company_name ?? "").trim(),
    programName: String(row.program_name ?? "").trim() || "Sales Partner",
    logoPath: row.logo_path ?? null,
    primaryColor: row.primary_color ?? "#7C3AED",
    secondaryColor: row.secondary_color ?? "#6366F1",
    websiteUrl: row.website_url ?? null,
    supportContact: row.support_contact ?? null,
    senderDisplayName: row.sender_display_name ?? null,
    replyToEmail: row.reply_to_email ?? null,
    customFromAllowed: Boolean(row.custom_from_allowed),
    termsUrl: row.terms_url ?? null,
    privacyUrl: row.privacy_url ?? null,
    socialLinks: Array.isArray(row.social_links)
      ? row.social_links
          .filter(
            (x): x is { network: string; url: string } =>
              !!x && typeof x.network === "string" && typeof x.url === "string",
          )
          .map((x) => ({ network: x.network, url: x.url }))
      : [],
    programLocales,
    defaultLocale: storedDefaultLocale || programLocales[0] || "",
    allowRemoveVendorAttribution: false,
  };
}

/**
 * Branding read/write for tenant Sales Partner programs.
 * Writers stay fail-closed until owner YES + Core apply.
 * When activated, GET/PATCH call Core RPCs (no fake success).
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const core = salesPartnerBrandingCoreStatus();
    const { data, error } = await supabase.rpc("get_sales_partner_program_branding", {
      p_program_key: "tenant_commercial",
    });
    if (error) {
      // Foundation missing or RPC unavailable — honest defaults, never fake persisted.
      console.error("[sales-partner/branding GET rpc]", error.message);
      return NextResponse.json({
        found: false,
        persisted: false,
        writesActivated: core.writesActivated,
        branding: defaultSalesPartnerWhiteLabel(),
        notice: core.writesActivated
          ? "branding_read_unavailable"
          : "branding_writer_not_activated",
      });
    }

    const payload = (data ?? {}) as {
      ok?: boolean;
      found?: boolean;
      persisted?: boolean;
      branding?: CoreBrandingRow | null;
      reason?: string;
    };

    if (payload.ok === false) {
      return NextResponse.json(
        {
          found: false,
          persisted: false,
          writesActivated: core.writesActivated,
          error: payload.reason ?? "branding_read_failed",
          notice: core.writesActivated
            ? "branding_read_failed"
            : "branding_writer_not_activated",
        },
        { status: 400 },
      );
    }

    const found = Boolean(payload.found);
    return NextResponse.json({
      found,
      persisted: Boolean(payload.persisted && found),
      writesActivated: core.writesActivated,
      branding: mapCoreBranding(payload.branding),
      notice: found
        ? "branding_loaded"
        : core.writesActivated
          ? "branding_defaults"
          : "branding_writer_not_activated",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load branding";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    console.error("[sales-partner/branding GET]", message);
    return NextResponse.json(
      { error: "branding_failed", access_state, found: false, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    if (!isSalesPartnerBrandingWritesActivated()) {
      return NextResponse.json(
        {
          saved: false,
          persisted: false,
          writesActivated: false,
          error: "branding_writer_not_activated",
        },
        { status: 423 },
      );
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ saved: false, error: "invalid_body" }, { status: 400 });
    }

    const validated = validateSalesPartnerWhiteLabel({
      companyName: typeof body.companyName === "string" ? body.companyName : "",
      programName: typeof body.programName === "string" ? body.programName : "",
      primaryColor: typeof body.primaryColor === "string" ? body.primaryColor : "",
      secondaryColor: typeof body.secondaryColor === "string" ? body.secondaryColor : "",
      websiteUrl: typeof body.websiteUrl === "string" ? body.websiteUrl : null,
      supportContact: typeof body.supportContact === "string" ? body.supportContact : null,
      replyToEmail: typeof body.replyToEmail === "string" ? body.replyToEmail : null,
      termsUrl: typeof body.termsUrl === "string" ? body.termsUrl : null,
      privacyUrl: typeof body.privacyUrl === "string" ? body.privacyUrl : null,
      senderDisplayName:
        typeof body.senderDisplayName === "string" ? body.senderDisplayName : null,
      customFromAllowed: Boolean(body.customFromAllowed),
      domainVerified: Boolean(body.domainVerified),
      programLocales: Array.isArray(body.programLocales)
        ? body.programLocales
            .filter((x): x is string => typeof x === "string")
            .map((x) => {
              const mapped = matchCustomerActiveLocale(x);
              if (mapped) return mapped;
              const tag = x.trim();
              return (LOCALES as readonly string[]).includes(tag) ? tag : null;
            })
            .filter((x): x is string => Boolean(x))
        : defaultSalesPartnerWhiteLabel().programLocales,
      defaultLocale:
        typeof body.defaultLocale === "string"
          ? (matchCustomerActiveLocale(body.defaultLocale) ??
            ((LOCALES as readonly string[]).includes(body.defaultLocale.trim())
              ? body.defaultLocale.trim()
              : ""))
          : "",
      socialLinks: Array.isArray(body.socialLinks)
        ? body.socialLinks
            .filter(
              (x): x is { network: string; url: string } =>
                !!x &&
                typeof x === "object" &&
                typeof (x as { network?: unknown }).network === "string" &&
                typeof (x as { url?: unknown }).url === "string",
            )
            .map((x) => ({ network: x.network, url: x.url }))
        : [],
      logoPath: typeof body.logoPath === "string" ? body.logoPath : null,
      logoMime: typeof body.logoMime === "string" ? body.logoMime : null,
      logoByteLength:
        typeof body.logoByteLength === "number" ? body.logoByteLength : undefined,
      allowRemoveVendorAttribution: body.allowRemoveVendorAttribution === true,
    });

    if (!validated.ok) {
      return NextResponse.json(
        { saved: false, issues: validated.issues, error: "validation_failed" },
        { status: 400 },
      );
    }

    const value = validated.value;
    const idempotencyKey =
      typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : `branding-${Date.now()}`;

    const { data, error } = await supabase.rpc("upsert_sales_partner_program_branding", {
      p_program_key: "tenant_commercial",
      p_company_name: value.companyName,
      p_program_name: value.programName,
      p_logo_path: value.logoPath,
      p_logo_content_type: typeof body.logoMime === "string" ? body.logoMime : null,
      p_primary_color: value.primaryColor,
      p_secondary_color: value.secondaryColor,
      p_website_url: value.websiteUrl,
      p_support_contact: value.supportContact,
      p_contact_email: null,
      p_sender_display_name: value.senderDisplayName,
      p_reply_to_email: value.replyToEmail,
      p_custom_from_allowed: value.customFromAllowed,
      p_terms_url: value.termsUrl,
      p_privacy_url: value.privacyUrl,
      p_social_links: value.socialLinks,
      p_program_locales: value.programLocales,
      p_default_locale: value.defaultLocale,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      console.error("[sales-partner/branding PATCH rpc]", error.message);
      return NextResponse.json(
        {
          saved: false,
          persisted: false,
          writesActivated: true,
          error: "branding_save_failed",
          access_state: "database_execution_error",
        },
        { status: 503 },
      );
    }

    const payload = (data ?? {}) as {
      ok?: boolean;
      persisted?: boolean;
      branding?: CoreBrandingRow | null;
      reason?: string;
    };

    if (payload.ok === false) {
      return NextResponse.json(
        {
          saved: false,
          persisted: false,
          writesActivated: true,
          error: payload.reason ?? "branding_write_failed",
        },
        { status: 400 },
      );
    }

    if (!payload.persisted) {
      return NextResponse.json(
        {
          saved: false,
          persisted: false,
          writesActivated: true,
          error: "branding_not_persisted",
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      saved: true,
      persisted: true,
      writesActivated: true,
      branding: mapCoreBranding(payload.branding) ?? value,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save branding";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    console.error("[sales-partner/branding PATCH]", message);
    return NextResponse.json(
      { error: "branding_save_failed", access_state, saved: false, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
