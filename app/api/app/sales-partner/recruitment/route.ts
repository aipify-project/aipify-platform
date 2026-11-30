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
  defaultRecruitmentLandingDraft,
  RECRUITMENT_LANDING_WRITES_ACTIVATED,
  validateRecruitmentLandingDraft,
} from "@/lib/sales-partner-commercial-product/recruitment-landing";

/**
 * Recruitment landing draft read/write — fail-closed persist until Core YES.
 * Prefers existing branding fields for compatibility; does not delete branding.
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

    const draft = defaultRecruitmentLandingDraft(null);
    const { data, error } = await supabase.rpc("get_sales_partner_program_branding", {
      p_program_key: "tenant_commercial",
    });

    if (!error && data && typeof data === "object") {
      const payload = data as {
        ok?: boolean;
        branding?: {
          company_name?: string;
          program_name?: string;
          website_url?: string | null;
          support_contact?: string | null;
          terms_url?: string | null;
          privacy_url?: string | null;
          logo_path?: string | null;
        } | null;
      };
      if (payload.ok !== false && payload.branding) {
        const b = payload.branding;
        draft.companyDisplayName = String(b.company_name ?? "").trim() || draft.companyDisplayName;
        draft.programDisplayName = String(b.program_name ?? "").trim() || draft.programDisplayName;
        draft.destinationWebsiteUrl = b.website_url ?? "";
        draft.supportContact = b.support_contact ?? "";
        draft.termsUrl = b.terms_url ?? "";
        draft.privacyUrl = b.privacy_url ?? "";
        draft.logoPath = b.logo_path ?? null;
      }
    }

    return NextResponse.json({
      landing: draft,
      writesActivated: RECRUITMENT_LANDING_WRITES_ACTIVATED,
      persisted: false,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load recruitment";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state },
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

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ saved: false, error: "invalid_body" }, { status: 400 });
    }

    const validated = validateRecruitmentLandingDraft({
      companyDisplayName:
        typeof body.companyDisplayName === "string" ? body.companyDisplayName : "",
      programDisplayName:
        typeof body.programDisplayName === "string" ? body.programDisplayName : "",
      headline: typeof body.headline === "string" ? body.headline : "",
      intro: typeof body.intro === "string" ? body.intro : "",
      benefitsText: typeof body.benefitsText === "string" ? body.benefitsText : "",
      supportContact: typeof body.supportContact === "string" ? body.supportContact : "",
      destinationWebsiteUrl:
        typeof body.destinationWebsiteUrl === "string" ? body.destinationWebsiteUrl : "",
      termsUrl: typeof body.termsUrl === "string" ? body.termsUrl : "",
      privacyUrl: typeof body.privacyUrl === "string" ? body.privacyUrl : "",
      logoPath: typeof body.logoPath === "string" ? body.logoPath : null,
      slugCandidate: typeof body.slugCandidate === "string" ? body.slugCandidate : "",
      status: body.status === "published" ? "published" : "draft",
    });

    if (!validated.ok) {
      return NextResponse.json(
        { saved: false, issues: validated.issues, error: "validation_failed" },
        { status: 400 },
      );
    }

    if (!RECRUITMENT_LANDING_WRITES_ACTIVATED) {
      return NextResponse.json({
        saved: false,
        persisted: false,
        writesActivated: false,
        notice: "recruitment_writer_not_activated",
        draft: validated.value,
      });
    }

    return NextResponse.json({
      saved: false,
      persisted: false,
      writesActivated: true,
      notice: "recruitment_core_writer_pending",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save recruitment";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, saved: false, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
