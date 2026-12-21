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
  coreProductRowToApiDraft,
  draftToUpsertRpcArgs,
} from "@/lib/sales-partner-commercial-product/product-commission-core";
import {
  MERCHANT_PRODUCT_VARIANTS_WRITES_ACTIVATED,
  emptyMerchantProductVariants,
  parseMerchantProductVariants,
} from "@/lib/sales-partner-commercial-product/merchant-product-variants";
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
import type { SupabaseClient } from "@supabase/supabase-js";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const CORE_PERSISTENCE = "sales_partner_merchant_products" as const;

function draftFromBody(body: Record<string, unknown>): Partial<ProductCommissionRegisterDraft> {
  return {
    productName: typeof body.productName === "string" ? body.productName : "",
    referencePriceMajor:
      typeof body.referencePriceMajor === "number" ? body.referencePriceMajor : null,
    currency: typeof body.currency === "string" ? body.currency : "",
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
    variants: parseMerchantProductVariants(body.variants),
  };
}

async function persistProductVariantsJson(
  supabase: SupabaseClient,
  productId: string,
  draft: ProductCommissionRegisterDraft,
  idempotencyKey: string,
): Promise<{ variantsPersisted: boolean; variantsNotice: string | null }> {
  if (!MERCHANT_PRODUCT_VARIANTS_WRITES_ACTIVATED) {
    return { variantsPersisted: false, variantsNotice: "variants_core_not_activated" };
  }
  const variants = draft.variants ?? emptyMerchantProductVariants();
  const { data, error } = await supabase.rpc("set_sales_partner_merchant_product_variants", {
    p_product_id: productId,
    p_variants_json: variants,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    return { variantsPersisted: false, variantsNotice: "variants_persist_failed" };
  }
  const payload = (data ?? {}) as { ok?: boolean; persisted?: boolean; reason?: string };
  if (payload.ok === true && payload.persisted === true) {
    return { variantsPersisted: true, variantsNotice: null };
  }
  return {
    variantsPersisted: false,
    variantsNotice: payload.reason ?? "variants_persist_failed",
  };
}

function idempotencyFrom(body: Record<string, unknown> | null, prefix: string): string {
  if (typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()) {
    return body.idempotencyKey.trim();
  }
  return `${prefix}:${crypto.randomUUID()}`;
}

/**
 * Product commission register.
 * When PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED: Core list/upsert/publish/archive.
 * Otherwise: operational session register (non-Core).
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });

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

    if (PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED) {
      const { data, error } = await supabase.rpc("list_sales_partner_merchant_products", {
        p_program_key: "tenant_commercial",
        p_published_only: publishedOnly,
      });
      if (error) {
        return NextResponse.json(
          { error: "product_commissions_unavailable", writesActivated: true, coreReady: true },
          { status: 500, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as { ok?: boolean; rows?: Record<string, unknown>[] };
      const rows = Array.isArray(payload.rows)
        ? payload.rows.map((r) => {
            const mapped = coreProductRowToApiDraft(r);
            return {
              id: mapped.id,
              draft: mapped.draft,
              mappingStatus: mapped.mappingStatus,
              sourceProviderId: mapped.sourceProviderId,
              commissionSnapshot: null,
              updatedAt: mapped.updatedAt,
            };
          })
        : [];
      return NextResponse.json(
        {
          rows,
          writesActivated: true,
          coreReady: true,
          persistence: CORE_PERSISTENCE,
          persisted: true,
          empty_verified: rows.length === 0,
        },
        { status: 200, headers: NO_STORE },
      );
    }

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
        writesActivated: false,
        coreReady: false,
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
      { error: "product_commissions_unavailable", access_state },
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
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });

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

    const coreOn = PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED;

    if (body.action === "bulk_publish" && Array.isArray(body.rows)) {
      if (coreOn) {
        return NextResponse.json(
          {
            persisted: false,
            writesActivated: true,
            error: "bulk_publish_use_single_publish",
          },
          { status: 400, headers: NO_STORE },
        );
      }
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
          writesActivated: false,
          publishedCount: published.length,
          failureCount: bulk.failures.length,
          published: published.map((r) => ({ id: r.id, draft: r.draft })),
          failures: bulk.failures,
        },
        { status: 200, headers: NO_STORE },
      );
    }

    if (body.action === "unpublish" && typeof body.id === "string") {
      if (coreOn) {
        const { data, error } = await supabase.rpc("unpublish_sales_partner_merchant_product", {
          p_product_id: body.id,
          p_confirmation: true,
          p_idempotency_key: idempotencyFrom(body, "unpublish"),
        });
        if (error) {
          return NextResponse.json(
            { persisted: false, error: "product_commissions_write_failed", writesActivated: true },
            { status: 500, headers: NO_STORE },
          );
        }
        const payload = (data ?? {}) as {
          ok?: boolean;
          persisted?: boolean;
          reason?: string;
          product?: Record<string, unknown>;
        };
        return NextResponse.json(
          {
            persisted: payload.persisted === true,
            writesActivated: true,
            persistence: CORE_PERSISTENCE,
            notice: payload.reason ?? null,
            row: payload.product ?? null,
          },
          { status: payload.ok === true ? 200 : 400, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        { persisted: false, error: "unpublish_requires_core", writesActivated: false },
        { status: 409, headers: NO_STORE },
      );
    }

    if (body.action === "archive" && typeof body.id === "string") {
      if (coreOn) {
        const { data, error } = await supabase.rpc("archive_sales_partner_merchant_product", {
          p_product_id: body.id,
          p_confirmation: true,
          p_idempotency_key: idempotencyFrom(body, "archive"),
        });
        if (error) {
          return NextResponse.json(
            { persisted: false, error: "product_commissions_write_failed", writesActivated: true },
            { status: 500, headers: NO_STORE },
          );
        }
        const payload = (data ?? {}) as {
          ok?: boolean;
          persisted?: boolean;
          reason?: string;
          product?: Record<string, unknown>;
        };
        return NextResponse.json(
          {
            persisted: payload.persisted === true,
            writesActivated: true,
            persistence: CORE_PERSISTENCE,
            notice: payload.reason ?? null,
            row: payload.product ?? null,
          },
          { status: payload.ok === true ? 200 : 400, headers: NO_STORE },
        );
      }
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

      if (coreOn) {
        const upsertArgs = draftToUpsertRpcArgs({
          draft: gate.draft,
          productId: typeof body.id === "string" ? body.id : null,
          idempotencyKey: idempotencyFrom(body, "upsert-publish"),
          sourceProviderId:
            typeof body.providerNamespace === "string" ? body.providerNamespace : null,
        });
        const upsert = await supabase.rpc("upsert_sales_partner_merchant_product", upsertArgs);
        if (upsert.error) {
          return NextResponse.json(
            { persisted: false, error: "product_commissions_write_failed", writesActivated: true },
            { status: 500, headers: NO_STORE },
          );
        }
        const upsertPayload = (upsert.data ?? {}) as {
          ok?: boolean;
          persisted?: boolean;
          reason?: string;
          product?: { id?: string };
        };
        if (!upsertPayload.ok || !upsertPayload.product?.id) {
          return NextResponse.json(
            {
              persisted: false,
              writesActivated: true,
              error: upsertPayload.reason ?? "upsert_failed",
            },
            { status: 400, headers: NO_STORE },
          );
        }
        const publish = await supabase.rpc("publish_sales_partner_merchant_product", {
          p_product_id: upsertPayload.product.id,
          p_confirmation: true,
          p_idempotency_key: idempotencyFrom(body, "publish"),
        });
        if (publish.error) {
          return NextResponse.json(
            { persisted: false, error: "product_commissions_write_failed", writesActivated: true },
            { status: 500, headers: NO_STORE },
          );
        }
        const publishPayload = (publish.data ?? {}) as {
          ok?: boolean;
          persisted?: boolean;
          reason?: string;
          issues?: unknown;
          product?: Record<string, unknown>;
        };
        if (!publishPayload.ok) {
          return NextResponse.json(
            {
              persisted: false,
              writesActivated: true,
              error: publishPayload.reason ?? "publish_gate_failed",
              issues: publishPayload.issues ?? null,
            },
            { status: 400, headers: NO_STORE },
          );
        }
        const variantsResult = await persistProductVariantsJson(
          supabase,
          upsertPayload.product.id,
          gate.draft,
          idempotencyFrom(body, "variants-publish"),
        );
        const variantsRequested =
          (gate.draft.variants?.options?.length ?? 0) > 0 ||
          (gate.draft.variants?.variants?.length ?? 0) > 0;
        if (variantsRequested && variantsResult.variantsPersisted !== true) {
          return NextResponse.json(
            {
              persisted: false,
              writesActivated: true,
              persistence: CORE_PERSISTENCE,
              variantsPersisted: false,
              variantsNotice: variantsResult.variantsNotice,
              error: variantsResult.variantsNotice ?? "variants_persist_failed",
              row: {
                id: upsertPayload.product.id,
                draft: { ...gate.draft, publicationStatus: "published" },
              },
            },
            { status: 409, headers: NO_STORE },
          );
        }
        return NextResponse.json(
          {
            persisted: true,
            writesActivated: true,
            persistence: CORE_PERSISTENCE,
            autoPublished: false,
            variantsPersisted: variantsResult.variantsPersisted,
            variantsNotice: variantsResult.variantsNotice,
            row: {
              id: upsertPayload.product.id,
              draft: { ...gate.draft, publicationStatus: "published" },
            },
            core: publishPayload.product ?? null,
          },
          { status: 200, headers: NO_STORE },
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
          writesActivated: false,
          mappingStatus: row.mappingStatus,
          row: { id: row.id, draft: row.draft },
        },
        { status: 200, headers: NO_STORE },
      );
    }

    const validated = validateProductCommissionDraft(partial);
    if (!validated.ok) {
      // Draft-friendly Core path: allow unset commission amounts for draft upsert.
      if (
        !(
          coreOn &&
          partial.productName &&
          partial.productName.trim() &&
          (partial.mode === "fixed" || partial.mode === "percent")
        )
      ) {
        return NextResponse.json(
          { persisted: false, error: "validation_failed", issues: validated.issues },
          { status: 400, headers: NO_STORE },
        );
      }
    }

    const draftValue =
      validated.ok
        ? validated.value
        : ({
            ...partial,
            productName: (partial.productName ?? "").trim(),
            currency: (partial.currency ?? "").toUpperCase().slice(0, 3),
            mode: partial.mode === "percent" ? "percent" : "fixed",
            earningTrigger: partial.earningTrigger ?? "first_confirmed_payment",
            publicationStatus: "draft",
            manualApprovalRequired: partial.manualApprovalRequired !== false,
            isSubscriptionProduct: partial.isSubscriptionProduct === true,
            excludeFromGeneralFallback: partial.excludeFromGeneralFallback === true,
            fixedAmountMajor: partial.fixedAmountMajor ?? null,
            percentRate: partial.percentRate ?? null,
            referencePriceMajor: partial.referencePriceMajor ?? null,
            providerNamespace: partial.providerNamespace ?? null,
            externalProductId: partial.externalProductId ?? null,
            externalVariantId: partial.externalVariantId ?? null,
            salesPageUrl: partial.salesPageUrl ?? null,
            shortDescription: partial.shortDescription ?? null,
            imageUrl: partial.imageUrl ?? null,
            approvalDelayDays: partial.approvalDelayDays ?? null,
            variants: partial.variants ?? emptyMerchantProductVariants(),
          } as ProductCommissionRegisterDraft);

    if (coreOn) {
      const upsertArgs = draftToUpsertRpcArgs({
        draft: { ...draftValue, publicationStatus: "draft" },
        productId: typeof body.id === "string" ? body.id : null,
        idempotencyKey: idempotencyFrom(body, "upsert-draft"),
        sourceProviderId:
          typeof body.providerNamespace === "string" ? body.providerNamespace : null,
      });
      const { data, error } = await supabase.rpc(
        "upsert_sales_partner_merchant_product",
        upsertArgs,
      );
      if (error) {
        return NextResponse.json(
          { persisted: false, error: "product_commissions_write_failed", writesActivated: true },
          { status: 500, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as {
        ok?: boolean;
        persisted?: boolean;
        auto_published?: boolean;
        reason?: string;
        product?: { id?: string; publication_status?: string };
      };
      if (!payload.ok || !payload.persisted || !payload.product?.id) {
        return NextResponse.json(
          {
            persisted: false,
            writesActivated: true,
            error: payload.reason ?? "upsert_failed",
          },
          { status: 400, headers: NO_STORE },
        );
      }
      const variantsResult = await persistProductVariantsJson(
        supabase,
        payload.product.id,
        draftValue,
        idempotencyFrom(body, "variants-draft"),
      );
      const variantsRequested =
        (draftValue.variants?.options?.length ?? 0) > 0 ||
        (draftValue.variants?.variants?.length ?? 0) > 0;
      if (variantsRequested && variantsResult.variantsPersisted !== true) {
        return NextResponse.json(
          {
            persisted: false,
            writesActivated: true,
            autoPublished: payload.auto_published === true,
            persistence: CORE_PERSISTENCE,
            variantsPersisted: false,
            variantsNotice: variantsResult.variantsNotice,
            error: variantsResult.variantsNotice ?? "variants_persist_failed",
            row: {
              id: payload.product.id,
              draft: {
                ...draftValue,
                publicationStatus:
                  payload.product.publication_status === "published" ? "published" : "draft",
              },
            },
          },
          { status: 409, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        {
          persisted: true,
          writesActivated: true,
          autoPublished: payload.auto_published === true,
          persistence: CORE_PERSISTENCE,
          variantsPersisted: variantsResult.variantsPersisted,
          variantsNotice: variantsResult.variantsNotice,
          row: {
            id: payload.product.id,
            draft: {
              ...draftValue,
              publicationStatus:
                payload.product.publication_status === "published" ? "published" : "draft",
            },
          },
        },
        { status: 200, headers: NO_STORE },
      );
    }

    const row = upsertOperationalProduct({
      organizationId,
      programId,
      id: typeof body.id === "string" ? body.id : undefined,
      draft: draftValue,
      mappingStatus: validated.ok ? validated.mappingStatus : "unmapped",
      sourceProviderId:
        typeof body.providerNamespace === "string" ? body.providerNamespace : null,
    });

    return NextResponse.json(
      {
        persisted: false,
        operationalSaved: true,
        writesActivated: false,
        persistence: OPERATIONAL_REGISTER_PERSISTENCE,
        row: { id: row.id, draft: row.draft },
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save product commissions";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "product_commissions_write_failed", access_state, persisted: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
