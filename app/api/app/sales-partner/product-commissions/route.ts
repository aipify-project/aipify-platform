import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import {
  PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED,
  validateProductCommissionDraft,
  type ProductCommissionRegisterDraft,
} from "@/lib/sales-partner-commercial-product/product-commission-register";
import {
  validateCicProductPublish,
  validateCicProductPublishBulk,
} from "@/lib/commerce-integration-center/publish-gate";
import { decideCommissionSyncOverwrite } from "@/lib/commerce-integration-center/commission-snapshot";
import {
  OPERATIONAL_REGISTER_PERSISTENCE,
  archiveOperationalProduct,
  listOperationalProducts,
  listPublishedOperationalProducts,
  upsertOperationalProduct,
} from "@/lib/commerce-integration-center/operational-register";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function draftFromBody(body: Record<string, unknown>): Partial<ProductCommissionRegisterDraft> {
  return {
    productName: typeof body.productName === "string" ? body.productName : "",
    referencePriceMajor:
      typeof body.referencePriceMajor === "number" ? body.referencePriceMajor : null,
    currency: typeof body.currency === "string" ? body.currency : "NOK",
    mode: body.mode === "percent" ? "percent" : "fixed",
    fixedAmountMajor: typeof body.fixedAmountMajor === "number" ? body.fixedAmountMajor : null,
    percentRate: typeof body.percentRate === "number" ? body.percentRate : null,
    earningTrigger:
      body.earningTrigger === "second_distinct_paid_period" ||
      body.earningTrigger === "every_qualifying_payment"
        ? body.earningTrigger
        : "first_confirmed_payment",
    providerNamespace: typeof body.providerNamespace === "string" ? body.providerNamespace : null,
    externalProductId: typeof body.externalProductId === "string" ? body.externalProductId : null,
    externalVariantId: typeof body.externalVariantId === "string" ? body.externalVariantId : null,
    salesPageUrl: typeof body.salesPageUrl === "string" ? body.salesPageUrl : null,
    shortDescription: typeof body.shortDescription === "string" ? body.shortDescription : null,
    imageUrl: typeof body.imageUrl === "string" ? body.imageUrl : null,
    approvalDelayDays:
      typeof body.approvalDelayDays === "number" ? body.approvalDelayDays : null,
    manualApprovalRequired: body.manualApprovalRequired !== false,
    isSubscriptionProduct: body.isSubscriptionProduct === true,
    publicationStatus:
      body.publicationStatus === "published" ||
      body.publicationStatus === "archived" ||
      body.publicationStatus === "excluded"
        ? body.publicationStatus
        : "draft",
    excludeFromGeneralFallback: body.excludeFromGeneralFallback === true,
  };
}

/**
 * Product commission register.
 * Core writers remain fail-closed until YES; operational session register enables
 * draft/publish UX without claiming Core persistence.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const organizationId = access.context.organization_id;
    if (!organizationId) {
      return NextResponse.json({ error: "organization_required" }, { status: 403, headers: NO_STORE });
    }

    const url = new URL(request.url);
    const publishedOnly = url.searchParams.get("publishedOnly") === "1";

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    const programId = commercial.ready ? commercial.snapshot.program.programId : "unknown";

    const rows = publishedOnly
      ? listPublishedOperationalProducts({ organizationId, programId })
      : listOperationalProducts(organizationId, programId);

    return NextResponse.json(
      {
        rows: rows.map((r) => ({
          id: r.id,
          draft: r.draft,
          mappingStatus: r.mappingStatus,
          sourceProviderId: r.sourceProviderId,
          commissionSnapshot: r.commissionSnapshot,
          updatedAt: r.updatedAt,
        })),
        writesActivated: PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED,
        coreReady: PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED,
        persistence: OPERATIONAL_REGISTER_PERSISTENCE,
        empty_verified: rows.length === 0,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load product commissions";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const organizationId = access.context.organization_id;
    if (!organizationId) {
      return NextResponse.json(
        { persisted: false, error: "organization_required" },
        { status: 403, headers: NO_STORE },
      );
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { persisted: false, error: "commercial_license_required" },
        { status: 403, headers: NO_STORE },
      );
    }
    const programId = commercial.snapshot.program.programId;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json(
        { persisted: false, error: "invalid_body" },
        { status: 400, headers: NO_STORE },
      );
    }

    // Bulk publish path
    if (body.action === "bulk_publish" && Array.isArray(body.rows)) {
      const candidates = body.rows.map((row) => {
        const r = (row ?? {}) as Record<string, unknown>;
        return {
          draft: draftFromBody(r),
          sourceProductActive: r.sourceProductActive !== false,
          eligibleVariantIds: Array.isArray(r.eligibleVariantIds)
            ? r.eligibleVariantIds.filter((x): x is string => typeof x === "string")
            : [],
          requiresVariantSelection: r.requiresVariantSelection === true,
          id: typeof r.id === "string" ? r.id : undefined,
        };
      });
      const bulk = validateCicProductPublishBulk(
        candidates.map(({ draft, sourceProductActive, eligibleVariantIds, requiresVariantSelection }) => ({
          draft,
          sourceProductActive,
          eligibleVariantIds,
          requiresVariantSelection,
        })),
      );
      const published = bulk.published.map(({ index, draft }) => {
        const id = candidates[index]?.id;
        return upsertOperationalProduct({
          organizationId,
          programId,
          id,
          draft,
          mappingStatus: "mapped_product",
        });
      });
      return NextResponse.json(
        {
          persisted: false,
          persistence: OPERATIONAL_REGISTER_PERSISTENCE,
          writesActivated: PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED,
          publishedCount: published.length,
          failureCount: bulk.failures.length,
          published: published.map((r) => ({ id: r.id, draft: r.draft })),
          failures: bulk.failures,
        },
        { status: 200, headers: NO_STORE },
      );
    }

    if (body.action === "archive" && typeof body.id === "string") {
      const archived = archiveOperationalProduct(organizationId, body.id);
      if (!archived) {
        return NextResponse.json(
          { persisted: false, error: "not_found" },
          { status: 404, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        {
          persisted: false,
          persistence: OPERATIONAL_REGISTER_PERSISTENCE,
          row: { id: archived.id, draft: archived.draft },
        },
        { status: 200, headers: NO_STORE },
      );
    }

    const partial = draftFromBody(body);
    const wantsPublish = partial.publicationStatus === "published";

    if (wantsPublish) {
      const gate = validateCicProductPublish({
        draft: partial,
        sourceProductActive: body.sourceProductActive !== false,
        eligibleVariantIds: Array.isArray(body.eligibleVariantIds)
          ? body.eligibleVariantIds.filter((x): x is string => typeof x === "string")
          : [],
        requiresVariantSelection: body.requiresVariantSelection === true,
      });
      if (!gate.ok) {
        return NextResponse.json(
          {
            persisted: false,
            error: "publish_gate_failed",
            issues: gate.issues,
            draftIssues: gate.draftIssues,
          },
          { status: 400, headers: NO_STORE },
        );
      }

      const existingId = typeof body.id === "string" ? body.id : undefined;
      const existing = existingId
        ? listOperationalProducts(organizationId, programId).find((r) => r.id === existingId)
        : undefined;
      if (existing?.commissionSnapshot && existing.draft.publicationStatus === "published") {
        const sync = decideCommissionSyncOverwrite({
          publicationStatus: "published",
          approvedSnapshot: {
            snapshotId: existing.id,
            canonicalProductId: existing.id,
            mode: existing.commissionSnapshot.mode,
            fixedAmountMajor: existing.commissionSnapshot.fixedAmountMajor,
            percentRate: existing.commissionSnapshot.percentRate,
            currency: existing.commissionSnapshot.currency,
            approvedAt: existing.commissionSnapshot.approvedAt,
            approvedByActorId: user.id,
          },
          incoming: {
            mode: gate.draft.mode,
            fixedAmountMajor: gate.draft.fixedAmountMajor,
            percentRate: gate.draft.percentRate,
            currency: gate.draft.currency,
          },
        });
        if (sync.action === "conflict") {
          return NextResponse.json(
            {
              persisted: false,
              error: "commission_snapshot_locked",
              approved: sync.approved,
            },
            { status: 409, headers: NO_STORE },
          );
        }
      }

      const row = upsertOperationalProduct({
        organizationId,
        programId,
        id: existingId,
        draft: gate.draft,
        mappingStatus: "mapped_product",
        sourceProviderId:
          typeof body.providerNamespace === "string" ? body.providerNamespace : null,
      });

      return NextResponse.json(
        {
          persisted: false,
          operationalSaved: true,
          persistence: OPERATIONAL_REGISTER_PERSISTENCE,
          writesActivated: PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED,
          mappingStatus: row.mappingStatus,
          row: { id: row.id, draft: row.draft },
        },
        { status: 200, headers: NO_STORE },
      );
    }

    const validated = validateProductCommissionDraft(partial);
    if (!validated.ok) {
      return NextResponse.json(
        { persisted: false, error: "validation_failed", issues: validated.issues },
        { status: 400, headers: NO_STORE },
      );
    }

    const row = upsertOperationalProduct({
      organizationId,
      programId,
      id: typeof body.id === "string" ? body.id : undefined,
      draft: validated.value,
      mappingStatus: validated.mappingStatus,
      sourceProviderId:
        typeof body.providerNamespace === "string" ? body.providerNamespace : null,
    });

    if (PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED) {
      return NextResponse.json(
        {
          persisted: false,
          writesActivated: true,
          error: "core_writer_pending",
          operationalSaved: true,
          persistence: OPERATIONAL_REGISTER_PERSISTENCE,
          row: { id: row.id, draft: row.draft },
        },
        { status: 200, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        persisted: false,
        operationalSaved: true,
        writesActivated: false,
        persistence: OPERATIONAL_REGISTER_PERSISTENCE,
        mappingStatus: validated.mappingStatus,
        row: { id: row.id, draft: row.draft },
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save product commission";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { persisted: false, error: message, access_state },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
