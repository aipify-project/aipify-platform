import { NextResponse } from "next/server";
import {
  parsePlatformLegalIdentityWriteInput,
  writePlatformCustomerLegalIdentity,
} from "@/lib/platform-portal/customer-legal-identity-write";
import { createClient } from "@/lib/supabase/server";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function fail(error: string, status: number, code: string) {
  return NextResponse.json({ error, code }, { status, headers: NO_STORE });
}

export async function PATCH(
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail("Invalid JSON body.", 400, "unknown");
    }

    const parsed = parsePlatformLegalIdentityWriteInput(id ?? "", body);
    if (!parsed.ok) {
      return fail("Invalid legal identity input.", 400, parsed.code);
    }

    const result = await writePlatformCustomerLegalIdentity(
      { userClient: supabase },
      parsed.value,
    );
    if (!result.ok) {
      const status =
        result.code === "forbidden"
          ? 403
          : result.code === "unauthorized"
            ? 401
            : result.code === "customer_not_found"
              ? 404
              : result.code === "core_gate_pending"
                ? 501
                : result.code === "legal_identity_conflict" ||
                    result.code === "duplicate_organization_number"
                  ? 409
                  : result.code === "update_failed"
                    ? 503
                    : 400;
      return fail("Unable to update legal identity.", status, result.code);
    }

    return NextResponse.json(result, { headers: NO_STORE });
  } catch {
    return fail("Unable to update legal identity.", 500, "unknown");
  }
}
