import { NextResponse } from "next/server";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";

/**
 * Organization context for APP chrome.
 * Transient Core failures return a parseable context body (not UNLICENSED).
 * Callers must treat database_execution_error as temporarily unavailable.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        parseAppOrganizationContext({ authenticated: false, state: "unauthenticated" }),
      );
    }

    const { data, error } = await supabase.rpc("get_app_organization_context");
    if (error) {
      return NextResponse.json(
        parseAppOrganizationContext({
          authenticated: true,
          state: "database_execution_error",
        }),
        {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }

    return NextResponse.json(parseAppOrganizationContext(data), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      parseAppOrganizationContext({
        authenticated: true,
        state: "database_execution_error",
      }),
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
