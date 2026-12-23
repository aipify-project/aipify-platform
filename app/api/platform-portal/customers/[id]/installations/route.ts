import { NextResponse } from "next/server";
import { parsePlatformPortalCustomerInstallationsPayload } from "@/lib/platform-portal/domain-installation";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NO_STORE = { "Cache-Control": "no-store" } as const;

function jsonError(code: string, status: number) {
  return NextResponse.json({ error: code, code }, { status, headers: NO_STORE });
}

export async function GET(
  _request: Request,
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

    const { data, error } = await supabase.rpc(
      "get_platform_portal_customer_installations",
      { p_customer_id: customerId },
    );

    if (error) {
      const message = (error.message ?? "").toLowerCase();
      if (message.includes("access denied")) {
        return jsonError("forbidden", 403);
      }
      return jsonError("unknown", 500);
    }

    if (data == null) {
      return jsonError("customer_not_found", 404);
    }

    return NextResponse.json(parsePlatformPortalCustomerInstallationsPayload(data), {
      headers: NO_STORE,
    });
  } catch {
    return jsonError("unknown", 500);
  }
}
