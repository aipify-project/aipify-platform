import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireReadyAppPortalContext } from "@/lib/tenant/app-portal-route-access";
import { assertKompisOperatorRateLimit } from "@/lib/kompis-operator/rate-limit";
import { mapKompisOperatorRpcError } from "@/lib/kompis-operator/parse";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { resolveProductCatalogLocale } from "@/lib/product-catalog/catalog-locale";
import { loadAppSoftwareCatalog } from "@/lib/product-catalog/load-app-software-catalog";
import { reviseIntelligentWebsiteDocument } from "@/lib/website-page-studio/intelligent-revision";
import { translateIntelligentWebsiteDocument } from "@/lib/website-page-studio/intelligent-translation";
import { prepareWebsitePageKompisAssist } from "@/lib/website-page-studio/kompis-assist";
import {
  listIntelligentStudioDrafts,
  loadIntelligentStudioDraft,
  updateIntelligentStudioDraft,
} from "@/lib/website-page-studio/persist";
import { sanitizeWebsitePageDocument } from "@/lib/website-page-studio/schema";
import { attachWebsitePageMedia } from "@/lib/website-page-studio/media-attach";
import {
  applyWhiteLabelRecruitmentBranding,
  type WhiteLabelRecruitmentBranding,
} from "@/lib/website-page-studio/white-label";
import { resolvePageStudioEntitlements } from "@/lib/website-page-studio/entitlements";
import {
  applyWebsitePageDesignPatch,
  moveWebsitePageSection,
  setWebsitePageSectionVisible,
} from "@/lib/website-page-studio/section-layout";
import {
  WEBSITE_PAGE_LIVE_PUBLICATION_ARMED,
  WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
  type WebsitePageDocument,
  type WebsitePageMediaRef,
} from "@/lib/website-page-studio";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

async function entitlementOk(locale: string): Promise<boolean> {
  const catalogLocale = resolveProductCatalogLocale(locale);
  if (!catalogLocale) return false;
  try {
    const catalog = await loadAppSoftwareCatalog(catalogLocale);
    return (
      catalog.activeProductKeys.has("kompis_web") ||
      catalog.activeProductKeys.has("website_kompis")
    );
  } catch {
    return false;
  }
}

/**
 * GET — list Intelligent Page Studio drafts for the tenant,
 * or load one draft when ?draftId= is provided.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401, headers });
    }
    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;
    const organizationId = access.context.organization_id ?? "";
    const rate = await assertKompisOperatorRateLimit({
      supabase,
      userId: user.id,
      organizationId: organizationId || "unknown",
      kind: "plan",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many requests.", code: "rate_limited" },
        { status: 429, headers },
      );
    }

    const draftId = new URL(request.url).searchParams.get("draftId") ?? "";
    if (!draftId) {
      const listed = await listIntelligentStudioDrafts({
        supabase,
        organizationId,
      });
      if (!listed.ok) {
        return NextResponse.json(
          { error: "Unable to list drafts.", code: listed.errorCode },
          { status: 500, headers },
        );
      }
      return NextResponse.json(
        {
          ok: true,
          drafts: listed.drafts,
          livePublicationArmed: false,
        },
        { headers },
      );
    }
    const loaded = await loadIntelligentStudioDraft({
      supabase,
      draftId,
      organizationId,
    });
    if (!loaded.ok) {
      return NextResponse.json({ error: "Draft not found.", code: loaded.errorCode }, { status: 404, headers });
    }
    return NextResponse.json(
      {
        ok: true,
        document: loaded.document,
        draft: {
          id: loaded.draft.id ?? draftId,
          version: loaded.draft.version ?? null,
          status: loaded.draft.status ?? "draft",
          title: loaded.draft.title ?? null,
        },
        livePublicationArmed: false,
      },
      { headers },
    );
  } catch (error) {
    const mapped = mapKompisOperatorRpcError(error instanceof Error ? error.message : "");
    return NextResponse.json(
      { error: "Unable to load draft.", code: mapped.code },
      { status: mapped.status, headers },
    );
  }
}

/**
 * PATCH — save manual edits, or apply Kompis revise/translate against a draft.
 * Never publishes.
 */
export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401, headers });
    }
    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;
    const organizationId = access.context.organization_id ?? "";

    const rate = await assertKompisOperatorRateLimit({
      supabase,
      userId: user.id,
      organizationId: organizationId || "unknown",
      kind: "plan",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many requests.", code: "rate_limited" },
        { status: 429, headers },
      );
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const draftId = typeof body.draftId === "string" ? body.draftId : "";
    const expectedVersion =
      typeof body.expectedVersion === "number" ? body.expectedVersion : null;
    const action = typeof body.action === "string" ? body.action : "save";
    if (!draftId || expectedVersion == null) {
      return NextResponse.json(
        { error: "draftId and expectedVersion required", code: "invalid_input" },
        { status: 400, headers },
      );
    }

    const loaded = await loadIntelligentStudioDraft({
      supabase,
      draftId,
      organizationId,
    });
    if (!loaded.ok) {
      return NextResponse.json({ error: "Draft not found.", code: loaded.errorCode }, { status: 404, headers });
    }

    const entitled = await entitlementOk(loaded.document.defaultLocale);
    let nextDocument: WebsitePageDocument = loaded.document;
    let messageKey = "websitePageStudio.draftSaved";

    if (action === "revise") {
      const requestedLocale = typeof body.locale === "string" ? body.locale.trim() : "";
      const mappedLocale = requestedLocale ? matchCustomerActiveLocale(requestedLocale) : null;
      if (requestedLocale && !mappedLocale) {
        return NextResponse.json({ ok: false, code: "missing_locale_copy" }, { status: 400, headers });
      }
      const revised = reviseIntelligentWebsiteDocument({
        document: loaded.document,
        customerIntent: typeof body.customerIntent === "string" ? body.customerIntent : "",
        locale: mappedLocale ?? undefined,
        entitlementGranted: entitled,
      });
      if (!revised.ok) {
        return NextResponse.json({ ok: false, code: revised.reason }, { status: 400, headers });
      }
      nextDocument = revised.document;
      messageKey = revised.messageKey;
    } else if (action === "translate") {
      const requestedTargets = Array.isArray(body.targetLocales)
        ? body.targetLocales.filter((l): l is string => typeof l === "string")
        : [];
      const targets = requestedTargets
        .map((l) => matchCustomerActiveLocale(l))
        .filter((l): l is NonNullable<typeof l> => Boolean(l));
      if (requestedTargets.length > 0 && targets.length !== requestedTargets.length) {
        return NextResponse.json({ ok: false, code: "missing_locale_copy" }, { status: 400, headers });
      }
      const translated = translateIntelligentWebsiteDocument({
        document: loaded.document,
        targetLocales: targets,
        entitlementGranted: entitled,
      });
      if (!translated.ok) {
        return NextResponse.json({ ok: false, code: translated.reason }, { status: 400, headers });
      }
      nextDocument = translated.document;
      messageKey = translated.messageKey;
    } else if (action === "request_publish_approval") {
      if (!entitled) {
        return NextResponse.json(
          { ok: false, code: "entitlement_denied" },
          { status: 403, headers },
        );
      }
      const assist = prepareWebsitePageKompisAssist({
        schemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
        action: "request_publish_approval",
        organizationId,
        pageId: loaded.document.pageId,
        locale: loaded.document.defaultLocale,
        actorId: user.id,
        customerIntent:
          typeof body.customerIntent === "string" && body.customerIntent.trim()
            ? body.customerIntent.trim()
            : "Request publish approval for Page Studio draft",
        riskLevel: 3,
        entitlementGranted: entitled,
      });
      if (!assist.ok) {
        return NextResponse.json({ ok: false, code: assist.reason }, { status: 400, headers });
      }
      return NextResponse.json(
        {
          ok: true,
          document: loaded.document,
          draftId,
          version: expectedVersion,
          messageKey: assist.messageKey,
          status: assist.status,
          livePublicationArmed: WEBSITE_PAGE_LIVE_PUBLICATION_ARMED,
          approvalsHref: "/app/approvals",
        },
        { headers },
      );
    } else if (action === "attach_media") {
      if (!entitled) {
        return NextResponse.json({ ok: false, code: "entitlement_denied" }, { status: 403, headers });
      }
      const media = Array.isArray(body.media) ? (body.media as WebsitePageMediaRef[]) : [];
      const attached = attachWebsitePageMedia({
        document: loaded.document,
        media,
        replace: body.replace === true,
      });
      if (!attached.ok) {
        return NextResponse.json(
          { ok: false, code: attached.errorCode, detail: attached.detail },
          { status: 400, headers },
        );
      }
      nextDocument = attached.document;
      messageKey = "websitePageStudio.draftSaved";
    } else if (action === "apply_white_label") {
      const catalogLocale = resolveProductCatalogLocale(loaded.document.defaultLocale);
      const catalog = catalogLocale
        ? await loadAppSoftwareCatalog(catalogLocale).catch(() => null)
        : null;
      const entitlements = resolvePageStudioEntitlements(catalog?.activeProductKeys ?? null);
      const applied = applyWhiteLabelRecruitmentBranding({
        document: loaded.document,
        entitlements,
        branding: (body.branding && typeof body.branding === "object"
          ? body.branding
          : {}) as Partial<WhiteLabelRecruitmentBranding>,
      });
      if (!applied.ok) {
        return NextResponse.json({ ok: false, code: applied.errorCode }, { status: 400, headers });
      }
      nextDocument = applied.document;
      messageKey = "websitePageStudio.draftSaved";
    } else if (action === "reorder_sections") {
      const sectionId = typeof body.sectionId === "string" ? body.sectionId : "";
      const delta = body.delta === -1 || body.delta === 1 ? body.delta : 0;
      if (!sectionId || delta === 0) {
        return NextResponse.json({ ok: false, code: "invalid_input" }, { status: 400, headers });
      }
      nextDocument = {
        ...loaded.document,
        sections: moveWebsitePageSection(loaded.document.sections, sectionId, delta),
        revision: loaded.document.revision + 1,
        updatedAtIso: new Date().toISOString(),
        aipifyFooterRequired: true,
      };
      messageKey = "websitePageStudio.draftSaved";
    } else if (action === "toggle_section") {
      const sectionId = typeof body.sectionId === "string" ? body.sectionId : "";
      if (!sectionId) {
        return NextResponse.json({ ok: false, code: "invalid_input" }, { status: 400, headers });
      }
      const current = loaded.document.sections.find((s) => s.id === sectionId);
      nextDocument = setWebsitePageSectionVisible(
        loaded.document,
        sectionId,
        !(current?.visible ?? false),
      );
      messageKey = "websitePageStudio.draftSaved";
    } else if (action === "update_design") {
      const designPatch =
        body.design && typeof body.design === "object"
          ? (body.design as Record<string, unknown>)
          : {};
      nextDocument = applyWebsitePageDesignPatch(loaded.document, {
        heroBackground:
          typeof designPatch.heroBackground === "string"
            ? designPatch.heroBackground
            : undefined,
        heroText:
          typeof designPatch.heroText === "string" ? designPatch.heroText : undefined,
        accentColor:
          typeof designPatch.accentColor === "string"
            ? designPatch.accentColor
            : undefined,
        ctaBackground:
          typeof designPatch.ctaBackground === "string"
            ? designPatch.ctaBackground
            : undefined,
        ctaText:
          typeof designPatch.ctaText === "string" ? designPatch.ctaText : undefined,
      });
      messageKey = "websitePageStudio.draftSaved";
    } else if (body.document) {
      const sanitized = sanitizeWebsitePageDocument(body.document);
      if (!sanitized.ok) {
        return NextResponse.json(
          { ok: false, code: sanitized.errorCode },
          { status: 400, headers },
        );
      }
      if (sanitized.document.organizationId !== organizationId) {
        return NextResponse.json({ ok: false, code: "tenant_mismatch" }, { status: 403, headers });
      }
      nextDocument = sanitized.document;
    }

    if (!entitled) {
      return NextResponse.json(
        { ok: false, code: "entitlement_denied" },
        { status: 403, headers },
      );
    }

    const updated = await updateIntelligentStudioDraft({
      supabase,
      draftId,
      expectedVersion,
      document: nextDocument,
      organizationId,
    });
    if (!updated.ok) {
      const status = updated.errorCode === "draft_version_conflict" ? 409 : 500;
      return NextResponse.json({ ok: false, code: updated.errorCode }, { status, headers });
    }

    return NextResponse.json(
      {
        ok: true,
        document: nextDocument,
        draftId: updated.draftId,
        version: updated.version,
        messageKey,
        livePublicationArmed: false,
      },
      { headers },
    );
  } catch (error) {
    const mapped = mapKompisOperatorRpcError(error instanceof Error ? error.message : "");
    return NextResponse.json(
      { error: "Unable to update draft.", code: mapped.code },
      { status: mapped.status, headers },
    );
  }
}
