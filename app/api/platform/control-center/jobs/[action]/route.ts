/**
 * Privileged job controls — always disabled until owner YES.
 * Feature owner: PLATFORM ADMIN · Agent 3
 */

import { NextResponse } from "next/server";
import {
  PRIVILEGED_CONTROL_ACTIONS,
  attemptPrivilegedControl,
  type PrivilegedControlAction,
} from "@/lib/platform/control-center";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

type Ctx = { params: Promise<{ action: string }> };

export async function POST(_request: Request, context: Ctx) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }
  const { data: isAdmin } = await supabase.rpc("is_platform_admin");
  if (!isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  }

  const { action: raw } = await context.params;
  if (!(PRIVILEGED_CONTROL_ACTIONS as readonly string[]).includes(raw)) {
    return NextResponse.json({ error: "Unknown action" }, { status: 404, headers: NO_STORE });
  }

  const result = attemptPrivilegedControl(raw as PrivilegedControlAction);
  return NextResponse.json(result, { status: 403, headers: NO_STORE });
}
