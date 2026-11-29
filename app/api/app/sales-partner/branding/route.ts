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
  isSalesPartnerBrandingWritesActivated,
  salesPartnerBrandingCoreStatus,
} from "@/lib/sales-partner-commercial-product/branding-core";
import {
  defaultSalesPartnerWhiteLabel,
  validateSalesPartnerWhiteLabel,
} from "@/lib/sales-partner-commercial-product/white-label";

/**
 * Branding read/write for tenant Sales Partner programs.
 * Writers stay fail-closed until owner YES + Core apply.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const core = salesPartnerBrandingCoreStatus();
    return NextResponse.json({
      found: false,
      persisted: false,
      writesActivated: core.writesActivated,
      branding: defaultSalesPartnerWhiteLabel(),
      notice: "branding_writer_not_activated",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load branding";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    console.error("[sales-partner/branding GET]", message);
    return NextResponse.json(
      { error: message, access_state, found: false, persisted: false },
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
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
        ? body.programLocales.filter((x): x is string => typeof x === "string")
        : ["en"],
      defaultLocale: typeof body.defaultLocale === "string" ? body.defaultLocale : "en",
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

    return NextResponse.json(
      {
        saved: false,
        persisted: false,
        branding: validated.value,
        error: "branding_writer_not_activated",
        writesActivated: false,
      },
      { status: 423 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save branding";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    console.error("[sales-partner/branding PATCH]", message);
    return NextResponse.json(
      { error: message, access_state, saved: false, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
