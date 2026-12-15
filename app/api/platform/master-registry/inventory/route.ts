/**
 * Platform Control Center — Master Engine Inventory (read-only).
 * Feature owner: PLATFORM ADMIN
 * No secrets, no cross-tenant data, no robot activation.
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildMasterEngineInventoryViewModel } from "@/lib/platform/master-engine-inventory";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

async function requirePlatformAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE }) };
  }
  const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
  if (error || !isAdmin) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE }) };
  }
  return { supabase, user };
}

export async function GET() {
  try {
    const access = await requirePlatformAdmin();
    if ("error" in access && access.error) return access.error;

    const inventory = buildMasterEngineInventoryViewModel();
    return NextResponse.json(inventory, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { error: "Inventory unavailable" },
      { status: 500, headers: NO_STORE },
    );
  }
}
