/**
 * Platform Admin — list public Aipify seller applications (growth_partner_app_profiles).
 * Uses Core list_platform_public_seller_applications(). No status writes here.
 */
import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET() {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const { data, error } = await supabase.rpc("list_platform_public_seller_applications");
    if (error) {
      return NextResponse.json(
        { ok: false, error: "public_seller_applications_unavailable" },
        { status: 503, headers: NO_STORE },
      );
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return NextResponse.json(
        { ok: false, error: "public_seller_applications_unavailable" },
        { status: 503, headers: NO_STORE },
      );
    }
    const row = data as Record<string, unknown>;
    if (row.ok !== true) {
      return NextResponse.json(
        { ok: false, error: "public_seller_applications_denied" },
        { status: 403, headers: NO_STORE },
      );
    }
    return NextResponse.json(row, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { ok: false, error: "public_seller_applications_unavailable" },
      { status: 500, headers: NO_STORE },
    );
  }
}
