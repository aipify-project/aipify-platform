import { NextResponse } from "next/server";
import {
  buildAdminCommercialProvisionPlan,
  adminCommercialProvisionExecute,
} from "@/lib/app-commerce/admin-commercial-provisioning";
import { parsePlatformCustomerIdentityPayload } from "@/lib/platform-portal/customer-identity";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import { createClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function provisionLooksLicensed(result: Record<string, unknown>): boolean {
  if (result.ok === false) return false;
  if (result.licensed === true) return true;
  if (result.module_key || result.moduleKey || result.entitlement_id || result.entitlementId) {
    return true;
  }
  // Legacy module_access may return ok without licensed — treat as incomplete.
  if (result.ok === true && result.creates_revenue === false && !("licensed" in result)) {
    return false;
  }
  return result.ok === true;
}

/**
 * Buddy Business: project licensed=true via the applied Core activate RPC when the
 * commercial dispatcher is absent or does not yet project licensed entitlement.
 * Confirm Assign license is the authorization — no allowlist / second click.
 */
async function ensureKompisBedriftLicensed(input: {
  supabase: SupabaseServer;
  customerId: string;
  reason: string;
  planKey: string;
  capacity: number | null;
  expiresAtIso: string | null;
  lifetime: boolean;
  idempotencyKey: string;
}): Promise<{ ok: true; core: Record<string, unknown> } | { ok: false; error: string; code: string }> {
  if (!UUID.test(input.customerId)) {
    return { ok: false, error: "customer_required_for_bedrift", code: "customer_required" };
  }
  const detail = [
    `plan=${input.planKey}`,
    input.capacity != null ? `capacity=${input.capacity}` : null,
    input.lifetime ? "lifetime=true" : input.expiresAtIso ? `expires=${input.expiresAtIso}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const internalReason = `Admin Assign license ${detail}: ${input.reason}`.slice(0, 500);
  const bpkKey = input.idempotencyKey.startsWith("bpk-")
    ? input.idempotencyKey.slice(0, 128)
    : `bpk-${input.idempotencyKey}`.slice(0, 128);

  const { data, error } = await input.supabase.rpc(
    "activate_platform_portal_customer_kompis_bedrift",
    {
      p_customer_id: input.customerId,
      p_internal_reason: internalReason,
      p_confirmation: true,
      p_idempotency_key: bpkKey,
    },
  );
  if (error) {
    const message = error.message || "bedrift_activate_failed";
    return { ok: false, error: message, code: "bedrift_activate_failed" };
  }
  const core = asRecord(data);
  return { ok: true, core };
}

/**
 * PLATFORM ADMIN — execute administrative commercial entitlement grant (0 NOK).
 * Requires authenticated Super Admin. Confirm Assign license is the only
 * authorization for this scoped grant. Never creates Stripe artifacts or revenue.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401, headers });
    }

    const profile = await getPlatformProfile(supabase);
    if (!profile || profile.role !== "super_admin") {
      return NextResponse.json(
        { error: "Forbidden — Super Admin required.", code: "super_admin_required" },
        { status: 403, headers },
      );
    }

    const body = (await request.json()) as {
      customerId?: string;
      organizationId?: string;
      productKey?: string;
      planKey?: string;
      licenseType?: string;
      capacity?: number | null;
      expiresAtIso?: string | null;
      lifetime?: boolean;
      reason?: string;
      idempotencyKey?: string;
      confirmation?: boolean;
      installationId?: string | null;
    };

    if (body.confirmation !== true) {
      return NextResponse.json(
        { error: "confirmation_required", code: "confirmation_required" },
        { status: 400, headers },
      );
    }

    let organizationId = (body.organizationId ?? "").trim();
    const customerId = (body.customerId ?? "").trim();
    if (!organizationId && customerId && UUID.test(customerId)) {
      const { data: identityData, error: identityError } = await supabase.rpc(
        "get_platform_portal_customer_identity",
        { p_customer_id: customerId },
      );
      if (identityError) {
        return NextResponse.json(
          { error: "Unable to resolve customer organization.", code: "identity_unavailable" },
          { status: 502, headers },
        );
      }
      const identity = parsePlatformCustomerIdentityPayload(identityData);
      organizationId = identity?.organizationId?.trim() ?? "";
    }
    if (!organizationId || !UUID.test(organizationId)) {
      return NextResponse.json(
        { error: "organization_required", code: "organization_required" },
        { status: 400, headers },
      );
    }

    const productKey = (body.productKey ?? "").trim();
    const planKey = (body.planKey ?? "").trim() || "default";
    const reasonWithPlan = `${(body.reason ?? "").trim()} [plan:${planKey}]`.slice(0, 2000);

    const installationId =
      typeof body.installationId === "string" ? body.installationId.trim() : "";

    const plan = buildAdminCommercialProvisionPlan({
      organizationId,
      productKey,
      planKey,
      licenseType: (body.licenseType ?? "admin_manual").trim(),
      capacity: body.capacity ?? null,
      expiresAtIso: body.expiresAtIso ?? null,
      lifetime: body.lifetime === true,
      reason: reasonWithPlan,
      idempotencyKey: body.idempotencyKey ?? "",
      confirmation: true,
      installationId: installationId || null,
    });

    if ("ok" in plan && plan.ok === false) {
      return NextResponse.json({ error: plan.error, code: plan.error }, { status: 400, headers });
    }

    const execute = adminCommercialProvisionExecute(plan as Exclude<typeof plan, { ok: false }>);
    if (!execute.ok) {
      return NextResponse.json({ error: execute.error, code: execute.error }, { status: 403, headers });
    }

    let coreResult: Record<string, unknown> = {};
    let provisionPath:
      | "admin_provision_commercial_entitlement"
      | "admin_provision_design_pack_site_entitlement"
      | "kompis_bedrift_activate" = "admin_provision_commercial_entitlement";

    const rpcName = execute.rpc;
    const rpcArgs =
      rpcName === "admin_provision_design_pack_site_entitlement"
        ? {
            p_organization_id: execute.coreArgs.p_organization_id,
            p_installation_id: execute.coreArgs.p_installation_id,
            p_license_type: execute.coreArgs.p_license_type,
            p_source: execute.coreArgs.p_source ?? "admin_manual",
            p_reason: execute.coreArgs.p_reason,
            p_idempotency_key: execute.coreArgs.p_idempotency_key,
            p_confirmation: true,
          }
        : {
            p_organization_id: execute.coreArgs.p_organization_id,
            p_product_key: execute.coreArgs.p_product_key,
            p_license_type: execute.coreArgs.p_license_type,
            p_capacity: execute.coreArgs.p_capacity,
            p_expires_at: execute.coreArgs.p_expires_at,
            p_lifetime: execute.coreArgs.p_lifetime,
            p_reason: execute.coreArgs.p_reason,
            p_idempotency_key: execute.coreArgs.p_idempotency_key,
          };

    if (rpcName === "admin_provision_design_pack_site_entitlement") {
      provisionPath = "admin_provision_design_pack_site_entitlement";
    }

    const { data, error } = await supabase.rpc(rpcName, rpcArgs);

    if (error) {
      const message = error.message || "provision_failed";
      const missing =
        /function .* does not exist|could not find|PGRST202|404/i.test(message) ||
        message.includes("product_unsupported");

      if (productKey === "kompis_bedrift" && UUID.test(customerId)) {
        const fallback = await ensureKompisBedriftLicensed({
          supabase,
          customerId,
          reason: execute.reason,
          planKey: execute.planKey,
          capacity: execute.capacity,
          expiresAtIso: execute.expiresAtIso,
          lifetime: execute.lifetime,
          idempotencyKey: execute.idempotencyKey,
        });
        if (!fallback.ok) {
          return NextResponse.json(
            {
              error: fallback.error,
              code: fallback.code,
              message: missing
                ? "Commercial entitlement RPC unavailable; Bedrift activate also failed."
                : message,
              createsRevenue: false,
            },
            { status: 400, headers },
          );
        }
        coreResult = fallback.core;
        provisionPath = "kompis_bedrift_activate";
      } else {
        const code = message.includes("forbidden")
          ? "forbidden"
          : message.includes("design_pack")
            ? "design_pack_site_scope_required"
            : message.includes("product_unsupported")
              ? "product_unsupported"
              : "provision_failed";
        return NextResponse.json({ error: message, code }, { status: 400, headers });
      }
    } else {
      coreResult = asRecord(data);
      if (coreResult.ok === false) {
        // Dispatcher refused — for Bedrift try activate projection when refusal is schema/write.
        const refuseCode = String(coreResult.error ?? "provision_refused");
        const mayFallback =
          productKey === "kompis_bedrift" &&
          UUID.test(customerId) &&
          /tenant_modules|product_unsupported|module_access|unavailable/i.test(refuseCode);

        if (mayFallback) {
          const fallback = await ensureKompisBedriftLicensed({
            supabase,
            customerId,
            reason: execute.reason,
            planKey: execute.planKey,
            capacity: execute.capacity,
            expiresAtIso: execute.expiresAtIso,
            lifetime: execute.lifetime,
            idempotencyKey: execute.idempotencyKey,
          });
          if (!fallback.ok) {
            return NextResponse.json(
              {
                error: String(coreResult.error ?? "provision_refused"),
                code: refuseCode,
                message: coreResult.message ?? fallback.error,
                createsRevenue: false,
              },
              { status: 409, headers },
            );
          }
          coreResult = { ...fallback.core, commercial_refused: refuseCode };
          provisionPath = "kompis_bedrift_activate";
        } else {
          return NextResponse.json(
            {
              error: refuseCode,
              code: refuseCode,
              message: coreResult.message ?? null,
              createsRevenue: false,
            },
            { status: 409, headers },
          );
        }
      } else if (
        productKey === "kompis_bedrift" &&
        UUID.test(customerId) &&
        !provisionLooksLicensed(coreResult)
      ) {
        // Incomplete projection (e.g. status-only write without licensed=true).
        const fallback = await ensureKompisBedriftLicensed({
          supabase,
          customerId,
          reason: execute.reason,
          planKey: execute.planKey,
          capacity: execute.capacity,
          expiresAtIso: execute.expiresAtIso,
          lifetime: execute.lifetime,
          idempotencyKey: execute.idempotencyKey,
        });
        if (!fallback.ok) {
          return NextResponse.json(
            {
              error: "licensed_projection_incomplete",
              code: "licensed_projection_incomplete",
              message: fallback.error,
              createsRevenue: false,
              core: coreResult,
            },
            { status: 409, headers },
          );
        }
        coreResult = { commercial: coreResult, activation: fallback.core, licensed: true };
        provisionPath = "kompis_bedrift_activate";
      }
    }

    return NextResponse.json(
      {
        ok: true,
        createsRevenue: false,
        createsStripeArtifacts: false,
        organizationId,
        customerId: customerId || null,
        productKey: execute.productKey,
        planKey: execute.planKey,
        capacity: execute.capacity,
        lifetime: execute.lifetime,
        expiresAtIso: execute.expiresAtIso,
        idempotencyKey: execute.idempotencyKey,
        provisionPath,
        refreshRequired: true,
        core: coreResult,
      },
      { headers },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to execute commercial entitlement grant.", code: "unknown" },
      { status: 500, headers },
    );
  }
}
