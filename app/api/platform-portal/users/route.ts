import { NextResponse } from "next/server";
import { loadPlatformUserRegistry } from "@/lib/platform-portal/load-user-registry";
import {
  USER_REGISTRY_PAGE_SIZE,
  filterUserRegistryRows,
  paginateUserRegistryRows,
} from "@/lib/platform-portal/user-registry";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return jsonError("Unauthorized", 401);

    const profile = await getPlatformProfile(supabase);
    if (!profile) return jsonError("Forbidden", 403);

    const url = new URL(request.url);
    const query = url.searchParams.get("q") ?? "";
    const pageRaw = Number(url.searchParams.get("page") ?? "1");
    const page = Number.isFinite(pageRaw) ? pageRaw : 1;

    const admin = createServiceRoleClient();
    const registry = await loadPlatformUserRegistry(admin);
    const filtered = filterUserRegistryRows(registry.users, query);
    const paged = paginateUserRegistryRows(filtered, page, USER_REGISTRY_PAGE_SIZE);

    return NextResponse.json(
      {
        users: paged.rows,
        page: paged.page,
        pageCount: paged.pageCount,
        pageSize: USER_REGISTRY_PAGE_SIZE,
        matched: filtered.length,
        total: registry.total,
        truncated: registry.truncated,
        generatedAt: registry.generatedAt,
      },
      { headers: NO_STORE },
    );
  } catch {
    return jsonError("Unable to load user registry.", 500);
  }
}
