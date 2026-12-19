import { NextResponse } from "next/server";
import {
  parsePlatformCustomerLifecycleWriteInput,
  writePlatformCustomerLifecycle,
} from "@/lib/platform-portal/customer-lifecycle-actions";
import { createClient } from "@/lib/supabase/server";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function fail(error: string, status: number, code: string) {
  return NextResponse.json({ error, code }, { status, headers: NO_STORE });
}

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
    if (profile.role !== "super_admin") return fail("Forbidden", 403, "forbidden");

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail("Invalid JSON body.", 400, "invalid_body");
    }

    const parsed = parsePlatformCustomerLifecycleWriteInput(id ?? "", body);
    if (!parsed.ok) {
      return fail("Invalid lifecycle input.", 400, parsed.code);
    }

    const result = await writePlatformCustomerLifecycle(supabase, parsed.value);
    if (!result.ok) {
      return fail("Unable to update customer lifecycle.", result.status, result.code);
    }

    return NextResponse.json(
      { ok: true, status: result.status },
      { headers: NO_STORE },
    );
  } catch {
    return fail("Unable to update customer lifecycle.", 500, "unknown");
  }
}
