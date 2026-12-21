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
  RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
  RECRUITMENT_LANDING_WRITES_ACTIVATED,
  validateRecruitmentLandingDraft,
  type RecruitmentLandingDraft,
} from "@/lib/sales-partner-commercial-product/recruitment-landing";
import type { RecruitmentLandingCoreRow } from "@/lib/sales-partner-commercial-product/merchant-writer-core";
import {
  embedPageStudioDesignInLocaleVersions,
  extractPageStudioDesignFromLocaleVersions,
  extractPageStudioSectionsFromLocaleVersions,
  sanitizePageStudioDesign,
} from "@/lib/sales-partner-commercial-product/page-studio-design";
import { sanitizePageStudioSections } from "@/lib/sales-partner-commercial-product/page-studio-sections";
import { resolveAuthorizedMerchantDisplayName } from "@/lib/sales-partner-commercial-product/authorized-merchant-display-name";

function mapCoreLanding(row: RecruitmentLandingCoreRow | null | undefined): RecruitmentLandingDraft {
  const draft = defaultRecruitmentLandingDraft(null);
  if (!row) return draft;
  return {
    companyDisplayName: String(row.company_display_name ?? "").trim() || draft.companyDisplayName,
    programDisplayName: String(row.program_display_name ?? "").trim() || draft.programDisplayName,
    headline: String(row.headline ?? ""),
    intro: String(row.intro ?? ""),
    benefitsText: String(row.benefits_text ?? ""),
    supportContact: String(row.support_contact ?? ""),
    destinationWebsiteUrl: String(row.destination_website_url ?? ""),
    termsUrl: String(row.terms_url ?? ""),
    privacyUrl: String(row.privacy_url ?? ""),
    logoPath: row.logo_path ?? null,
    slugCandidate: String(row.slug ?? ""),
    status:
      row.status === "published"
        ? "published"
        : row.status === "unpublished"
          ? "unpublished"
          : "draft",
    publicPath: typeof row.public_path === "string" ? row.public_path : null,
  };
}

/**
 * Recruitment landing draft read/write — fail-closed persist until Core YES.
 * Prefers recruitment Core RPC when present; branding fields as compatibility fallback.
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

    const { data: landingRpc, error: landingError } = await supabase.rpc(
      "get_sales_partner_recruitment_landing",
      { p_program_key: "tenant_commercial" },
    );

    if (!landingError && landingRpc && typeof landingRpc === "object") {
      const payload = landingRpc as {
        ok?: boolean;
        found?: boolean;
        persisted?: boolean;
        landing?: RecruitmentLandingCoreRow | null;
      };
      if (payload.ok !== false && payload.landing) {
        const landing = mapCoreLanding(payload.landing);
        const organizationName = resolveAuthorizedMerchantDisplayName({
          brandingName: landing.companyDisplayName,
          workspaceName: access.context.workspace_name,
          licensedTo: access.context.licensed_to,
        });
        if (!landing.companyDisplayName.trim() && organizationName) {
          landing.companyDisplayName = organizationName;
        }
        if (!landing.programDisplayName.trim() && organizationName) {
          landing.programDisplayName = organizationName;
        }
        return NextResponse.json({
          landing,
          organizationName,
          pageStudioDesign: extractPageStudioDesignFromLocaleVersions(
            payload.landing.locale_versions,
          ),
          pageStudioSections: extractPageStudioSectionsFromLocaleVersions(
            payload.landing.locale_versions,
          ),
          localeVersions: payload.landing.locale_versions ?? {},
          writesActivated: RECRUITMENT_LANDING_WRITES_ACTIVATED,
          publishActivated: RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
          slugLocked: landing.status === "published" && Boolean(landing.slugCandidate?.trim()),
          persisted: Boolean(payload.persisted ?? payload.found),
          source: "recruitment_core",
        });
      }
      if (payload.ok !== false) {
        const organizationName = resolveAuthorizedMerchantDisplayName({
          workspaceName: access.context.workspace_name,
          licensedTo: access.context.licensed_to,
        });
        return NextResponse.json({
          landing: defaultRecruitmentLandingDraft(organizationName),
          organizationName,
          pageStudioDesign: extractPageStudioDesignFromLocaleVersions({}),
          pageStudioSections: extractPageStudioSectionsFromLocaleVersions({}),
          writesActivated: RECRUITMENT_LANDING_WRITES_ACTIVATED,
          publishActivated: RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
          slugLocked: false,
          persisted: false,
          source: "recruitment_core",
        });
      }
    }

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

    const organizationName = resolveAuthorizedMerchantDisplayName({
      brandingName: draft.companyDisplayName,
      workspaceName: access.context.workspace_name,
      licensedTo: access.context.licensed_to,
    });
    if (!draft.companyDisplayName.trim() && organizationName) {
      draft.companyDisplayName = organizationName;
    }
    if (!draft.programDisplayName.trim() && organizationName) {
      draft.programDisplayName = organizationName;
    }

    return NextResponse.json({
      landing: draft,
      organizationName,
      writesActivated: RECRUITMENT_LANDING_WRITES_ACTIVATED,
      publishActivated: RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
      pageStudioSections: extractPageStudioSectionsFromLocaleVersions({}),
      slugLocked: false,
      persisted: false,
      source: "branding_fallback",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load recruitment";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "recruitment_failed", access_state },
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
        publishActivated: RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
        notice: "recruitment_writer_not_activated",
        draft: validated.value,
      });
    }

    // Permanent URL: after first publish, ignore client slug changes (Core also preserves).
    let slugCandidate = validated.value.slugCandidate;
    let slugLocked = false;
    {
      const { data: existingRpc } = await supabase.rpc("get_sales_partner_recruitment_landing", {
        p_program_key: "tenant_commercial",
      });
      const existing = existingRpc as {
        landing?: { status?: string; slug?: string | null } | null;
      } | null;
      const existingSlug =
        typeof existing?.landing?.slug === "string" ? existing.landing.slug.trim() : "";
      if (existing?.landing?.status === "published" && existingSlug) {
        slugLocked = true;
        slugCandidate = existingSlug;
      }
    }

    const localeVersionsRaw =
      body.localeVersions && typeof body.localeVersions === "object"
        ? (body.localeVersions as Record<string, unknown>)
        : {};
    const pageStudioDesign = sanitizePageStudioDesign(body.pageStudioDesign);
    const pageStudioSections = sanitizePageStudioSections(body.pageStudioSections);
    const localeVersions = embedPageStudioDesignInLocaleVersions(
      localeVersionsRaw,
      pageStudioDesign,
      pageStudioSections,
    );

    const { data, error } = await supabase.rpc("upsert_sales_partner_recruitment_landing", {
      p_program_key: "tenant_commercial",
      p_company_display_name: validated.value.companyDisplayName,
      p_program_display_name: validated.value.programDisplayName,
      p_headline: validated.value.headline,
      p_intro: validated.value.intro,
      p_benefits_text: validated.value.benefitsText,
      p_support_contact: validated.value.supportContact,
      p_destination_website_url: validated.value.destinationWebsiteUrl,
      p_terms_url: validated.value.termsUrl,
      p_privacy_url: validated.value.privacyUrl,
      p_logo_path: validated.value.logoPath,
      p_slug_candidate: slugCandidate,
      p_locale_versions: localeVersions,
      p_idempotency_key:
        typeof body.idempotencyKey === "string" ? body.idempotencyKey : crypto.randomUUID(),
    });

    if (error) {
      console.error("[sales-partner/recruitment PATCH rpc]", error.message);
      return NextResponse.json({
        saved: false,
        persisted: false,
        writesActivated: true,
        notice: "recruitment_core_writer_pending",
        error: "recruitment_save_failed",
      });
    }

    const payload = data as {
      ok?: boolean;
      persisted?: boolean;
      reason?: string;
      landing?: RecruitmentLandingCoreRow;
    } | null;

    if (!payload?.ok || !payload.persisted) {
      return NextResponse.json({
        saved: false,
        persisted: false,
        writesActivated: true,
        publishActivated: RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
        slugLocked,
        notice: payload?.reason ?? "recruitment_core_rejected",
        draft: { ...validated.value, slugCandidate },
      });
    }

    return NextResponse.json({
      saved: true,
      persisted: true,
      writesActivated: true,
      publishActivated: RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
      slugLocked,
      landing: mapCoreLanding(payload.landing),
      pageStudioDesign: extractPageStudioDesignFromLocaleVersions(
        payload.landing?.locale_versions ?? localeVersions,
      ),
      pageStudioSections: extractPageStudioSectionsFromLocaleVersions(
        payload.landing?.locale_versions ?? localeVersions,
      ),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save recruitment";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      {
        error: "recruitment_failed",
        access_state,
        saved: false,
        persisted: false,
        writesActivated: RECRUITMENT_LANDING_WRITES_ACTIVATED,
        publishActivated: RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
      },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
