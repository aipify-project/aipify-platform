import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Explicit sign-out for browser handoff between APP and Platform Admin sessions.
 * Never returns secrets.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const url = new URL(request.url);
  const next = url.searchParams.get("next") || "/login";
  const safeNext =
    next.startsWith("/") && !next.startsWith("//") ? next : "/login";
  return NextResponse.redirect(new URL(safeNext, url.origin), { status: 303 });
}

export async function GET(request: Request) {
  return POST(request);
}
