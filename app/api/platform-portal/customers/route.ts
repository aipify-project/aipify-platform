import { NextResponse } from "next/server";
import {
  mapCreateCustomerRpcError,
  parseCustomerCreationInput,
  parsePlatformPortalCustomerCreationResult,
} from "@/lib/platform-portal/create-customer";
import { selectCustomerCreateEnvironmentTypeForRpc } from "@/lib/platform-portal/internal-customer-create-path";
import { readOfficialCustomerNumber } from "@/lib/platform-portal/official-customer-number";
import { parsePlatformPortalCustomersPayload } from "@/lib/platform-portal/parse";
import {
  loadCustomerProductScopesForCustomers,
  loadCustomerRegistryCounts,
} from "@/lib/platform-portal/load-customer-360-scope";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function jsonError(
  message: string,
  status: number,
  code?: string,
) {
  return NextResponse.json(
    code ? { error: message, code } : { error: message },
    { status, headers: NO_STORE },
  );
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return jsonError("Unauthorized", 401, "unauthorized");
    }

    const profile = await getPlatformProfile(supabase);
    if (!profile) {
      return jsonError("Forbidden", 403, "forbidden");
    }

    const { data, error } = await supabase.rpc("get_platform_portal_customers");

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 403, headers: NO_STORE },
      );
    }

    const payload = parsePlatformPortalCustomersPayload(data);
    try {
      const ids = payload.customers.map((customer) => customer.customerId);
      if (ids.length > 0) {
        const admin = createServiceRoleClient();
        const { data: numbers } = await admin
          .from("customers")
          .select("id, customer_number")
          .in("id", ids);
        const byId = new Map<string, string>();
        for (const row of numbers ?? []) {
          const id = typeof row.id === "string" ? row.id : "";
          const number = readOfficialCustomerNumber(row.customer_number);
          if (id && number) byId.set(id, number);
        }
        payload.customers = payload.customers.map((customer) => ({
          ...customer,
          customerNumber: byId.get(customer.customerId) ?? customer.customerNumber,
        }));
        const productScopes = await loadCustomerProductScopesForCustomers(
          admin,
          payload.customers.map((customer) => ({
            customerId: customer.customerId,
            companyId: customer.companyId,
          })),
        );
        payload.customers = payload.customers.map((customer) => ({
          ...customer,
          productKeys: productScopes.get(customer.customerId) ?? customer.productKeys ?? [],
        }));
        const registryCounts = await loadCustomerRegistryCounts(
          admin,
          payload.customers.map((customer) => ({
            customerId: customer.customerId,
            companyId: customer.companyId,
          })),
        );
        payload.customers = payload.customers.map((customer) => {
          const counts = registryCounts.get(customer.customerId);
          if (!counts) return customer;
          return {
            ...customer,
            memberCount: Number.isFinite(counts.memberCount) ? counts.memberCount : customer.memberCount,
            openSupportCount: Number.isFinite(counts.openSupportCount)
              ? counts.openSupportCount
              : customer.openSupportCount,
          };
        });
      }
    } catch {
      // The registry stays available. Missing numbers render as not available.
    }

    return NextResponse.json(payload, {
      headers: NO_STORE,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load platform customers." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return jsonError("Unauthorized", 401, "unauthorized");
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body.", 400, "unknown");
    }

    const parsedInput = parseCustomerCreationInput(body);
    if (!parsedInput.ok) {
      return jsonError("Invalid customer creation input.", 400, parsedInput.code);
    }

    const profile = await getPlatformProfile(supabase);
    if (!profile) {
      return jsonError("Forbidden", 403, "forbidden");
    }

    const bodyRecord =
      body && typeof body === "object" && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : {};
    // D2S: ordinary create never authorizes internal intent. Client
    // environment_type is forgery-detected only — never trusted as authority.
    const envSelection = selectCustomerCreateEnvironmentTypeForRpc({
      actorRole:
        profile.role === "super_admin" || profile.role === "platform_support"
          ? profile.role
          : null,
      actorAuthUserId: user.id,
      authorizedInternalCreateIntent: false,
      clientEnvironmentType:
        bodyRecord.environmentType ?? bodyRecord.environment_type,
    });
    if (envSelection.path === "denied") {
      return jsonError(
        "Internal customer create is not authorized.",
        403,
        envSelection.denialCode ?? "internal_environment_not_authorized",
      );
    }

    const { value } = parsedInput;
    // verificationSource is validated in parseCustomerCreationInput (brreg only for NO).
    // Post-D2L Core is 6-arg with p_environment_type. Ordinary Platform create
    // resolves to production while internal path gates remain closed.
    const { data, error } = await supabase.rpc("create_platform_portal_customer", {
      p_organization_number: value.organizationNumber,
      p_legal_name: value.legalName,
      p_display_name: value.displayName,
      p_slug: value.slug,
      p_country: value.country,
      p_environment_type: envSelection.p_environment_type,
    });

    if (error) {
      const mapped = mapCreateCustomerRpcError(error.message);
      return jsonError("Unable to create customer.", mapped.status, mapped.code);
    }

    const parsed = parsePlatformPortalCustomerCreationResult(data);
    if (!parsed) {
      return jsonError("Unable to create customer.", 500, "unknown");
    }

    return NextResponse.json(parsed, { status: 201, headers: NO_STORE });
  } catch {
    return jsonError("Unable to create customer.", 500, "unknown");
  }
}
