import { NextResponse } from "next/server";
import {
  mapDomainInstallationRpcError,
  parseCreateDomainInstallationInput,
  parsePlatformPortalCustomerDomainInstallationResult,
} from "@/lib/platform-portal/domain-installation";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NO_STORE = { "Cache-Control": "no-store" } as const;

function jsonError(code: string, status: number) {
  return NextResponse.json({ error: code, code }, { status, headers: NO_STORE });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const customerId = (id ?? "").trim();
    if (!UUID_REGEX.test(customerId)) {
      return jsonError("invalid_customer", 400);
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return jsonError("unauthorized", 401);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("unknown", 400);
    }

    const parsedInput = parseCreateDomainInstallationInput(customerId, body);
    if (!parsedInput.ok) {
      return jsonError(parsedInput.code, 400);
    }

    const { value } = parsedInput;
    const { data, error } = await supabase.rpc(
      "create_platform_portal_customer_domain_installation",
      {
        p_customer_id: value.customerId,
        p_license_id: value.licenseId,
        p_hostname: value.hostname,
        p_internal_reason: value.internalReason,
        p_idempotency_key: value.idempotencyKey,
      },
    );

    if (error) {
      const mapped = mapDomainInstallationRpcError(error.message);
      return jsonError(mapped.code, mapped.status);
    }

    const parsed = parsePlatformPortalCustomerDomainInstallationResult(data);
    if (!parsed) {
      return jsonError("unknown", 500);
    }

    const created = parsed.created.domain || parsed.created.installation;
    const status = parsed.idempotentReplay || !created ? 200 : 201;
    return NextResponse.json(parsed, { status, headers: NO_STORE });
  } catch {
    return jsonError("unknown", 500);
  }
}
