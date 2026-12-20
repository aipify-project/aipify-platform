import { NextResponse } from "next/server";
import {
  buildAdminProvisionPlan,
  buildAdminProvisionReadiness,
  mapAdminProvisionError,
  mapAdminProvisionRpcError,
  parseAdminProvisionPrepareInput,
  parseCustomerStatusFromDetail,
  parseMemberCountFromDetail,
} from "@/lib/platform-portal/admin-provisioning";
import { parsePlatformCustomerIdentityPayload } from "@/lib/platform-portal/customer-identity";
import { loadCustomerMembershipSummary } from "@/lib/platform-portal/load-customer-360-scope";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { "Cache-Control": "no-store" };
const fail = (error: string, status: number, code: string) =>
  NextResponse.json({ error, code }, { status, headers });

async function loadReadiness(customerId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { kind: "unauthorized" as const };

  const [identityResult, detailResult] = await Promise.all([
    supabase.rpc("get_platform_portal_customer_identity", {
      p_customer_id: customerId,
    }),
    supabase.rpc("get_platform_portal_customer_detail", {
      p_customer_id: customerId,
    }),
  ]);

  if (identityResult.error) {
    const mapped = mapAdminProvisionRpcError(identityResult.error.message);
    return { kind: "rpc_error" as const, mapped };
  }
  if (detailResult.error) {
    const mapped = mapAdminProvisionRpcError(detailResult.error.message);
    return { kind: "rpc_error" as const, mapped };
  }

  const identity = parsePlatformCustomerIdentityPayload(identityResult.data);
  if (!identity) {
    if (identityResult.data == null && detailResult.data == null) {
      return { kind: "not_found" as const };
    }
    return { kind: "unknown" as const };
  }

  let memberCount = parseMemberCountFromDetail(detailResult.data);
  try {
    const memberships = await loadCustomerMembershipSummary(
      createServiceRoleClient(),
      identity.customerId,
    );
    if (memberships.readState === "ready" && memberships.registeredCount != null) {
      memberCount = memberships.registeredCount;
    }
  } catch {
    // Keep the Core detail count if the membership list cannot be loaded.
  }

  const readiness = buildAdminProvisionReadiness({
    customerId: identity.customerId,
    organizationId: identity.organizationId,
    slug: identity.slug,
    companyName: identity.companyName,
    contactEmail: identity.contactEmail,
    memberCount,
    customerStatus: parseCustomerStatusFromDetail(detailResult.data),
  });

  return { kind: "ok" as const, readiness };
}

/** READ — identity + member count readiness (no auth probe, no writes). */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    if (!UUID.test(id ?? "")) {
      return fail("Invalid customer id.", 400, "invalid_customer");
    }

    const loaded = await loadReadiness(id);
    if (loaded.kind === "unauthorized") {
      return fail("Unauthorized", 401, "unauthorized");
    }
    if (loaded.kind === "not_found") {
      return fail("Customer not found.", 404, "customer_not_found");
    }
    if (loaded.kind === "rpc_error") {
      return fail(
        "Unable to load administrator provisioning readiness.",
        loaded.mapped.status,
        loaded.mapped.code,
      );
    }
    if (loaded.kind === "unknown") {
      return fail(
        "Unable to load administrator provisioning readiness.",
        500,
        "unknown",
      );
    }

    return NextResponse.json(loaded.readiness, { headers });
  } catch {
    return fail(
      "Unable to load administrator provisioning readiness.",
      500,
      "unknown",
    );
  }
}

/**
 * PREPARE (default) — dry-run plan only.
 * EXECUTE — persist a pending invitation through the Platform Core writer.
 * Never sends mail, creates auth users, or writes membership before accept.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail("Unauthorized", 401, "unauthorized");
    const profile = await getPlatformProfile(supabase);
    if (!profile) return fail("Forbidden", 403, "forbidden");

    const input = parseAdminProvisionPrepareInput(
      id ?? "",
      await request.json().catch(() => null),
    );
    if (!input.ok) {
      const mapped = mapAdminProvisionError(input.code);
      return fail(
        "Invalid administrator provisioning input.",
        mapped.status,
        mapped.code,
      );
    }

    if (input.value.mode === "execute") {
      const { data, error } = await supabase.rpc("invite_platform_portal_organization_admin", {
        p_customer_id: input.value.customerId,
        p_email: input.value.adminEmail,
        p_role: input.value.role,
        p_confirmation: true,
        p_internal_reason: input.value.internalReason,
        p_idempotency_key: input.value.idempotencyKey,
      });
      if (error) {
        const message = (error.message ?? "").toLowerCase();
        if (
          message.includes("could not find the function") ||
          (message.includes("function") && message.includes("does not exist"))
        ) {
          return fail(
            "Invitation writer is not activated yet.",
            501,
            "invite_writer_pending",
          );
        }
        if (message.includes("already_member")) {
          return fail("This email already belongs to the customer.", 409, "already_member");
        }
        if (message.includes("duplicate_pending_invite")) {
          return fail("A pending invitation already exists for this email.", 409, "duplicate_pending_invite");
        }
        const mapped = mapAdminProvisionRpcError(error.message);
        return fail("Unable to create administrator invitation.", mapped.status, mapped.code);
      }
      const row =
        data && typeof data === "object" && !Array.isArray(data)
          ? (data as Record<string, unknown>)
          : null;
      if (!row || row.ok !== true) {
        return fail("Unable to create administrator invitation.", 503, "unknown");
      }
      return NextResponse.json(
        {
          mode: "execute",
          dryRun: false,
          customerId: input.value.customerId,
          invitationId: typeof row.invitation_id === "string" ? row.invitation_id : null,
          adminEmail: input.value.adminEmail,
          role: input.value.role,
          status: "pending",
          emailSent: false,
          membershipWritten: false,
          deliveryConnected: false,
        },
        { headers },
      );
    }

    const loaded = await loadReadiness(input.value.customerId);
    if (loaded.kind === "unauthorized") {
      return fail("Unauthorized", 401, "unauthorized");
    }
    if (loaded.kind === "not_found") {
      return fail("Customer not found.", 404, "customer_not_found");
    }
    if (loaded.kind === "rpc_error") {
      return fail(
        "Unable to prepare administrator provisioning.",
        loaded.mapped.status,
        loaded.mapped.code,
      );
    }
    if (loaded.kind === "unknown") {
      return fail(
        "Unable to prepare administrator provisioning.",
        500,
        "unknown",
      );
    }

    if (!loaded.readiness.readyForAdminPrepare) {
      return fail(
        "Customer is not eligible for administrator prepare.",
        422,
        "tenant_inactive",
      );
    }

    const plan = buildAdminProvisionPlan({
      readiness: loaded.readiness,
      adminEmail: input.value.adminEmail,
      role: input.value.role,
      internalReason: input.value.internalReason,
      idempotencyKey: input.value.idempotencyKey,
    });

    return NextResponse.json(plan, { headers });
  } catch {
    return fail(
      "Unable to prepare administrator provisioning.",
      500,
      "unknown",
    );
  }
}
