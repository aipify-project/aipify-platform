import { NextResponse } from "next/server";
import { parseAppStoreHome } from "@/lib/app-store";
import {
  appPortalRpcErrorResponse,
  appPortalStableErrorCode,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized", found: false }, { status: 401, headers: NO_STORE });
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) {
      const { data: contextRaw } = await supabase.rpc("get_app_organization_context");
      const state =
        contextRaw && typeof contextRaw === "object" && "state" in contextRaw
          ? String((contextRaw as { state?: unknown }).state ?? "")
          : "";
      if (
        state === "membership_missing" ||
        state === "user_not_provisioned" ||
        state === "organization_missing"
      ) {
        const requestedRaw = (new URL(request.url).searchParams.get("locale") ?? "").trim();
        const locale = requestedRaw
          ? matchCustomerActiveLocale(requestedRaw)
          : matchCustomerActiveLocale(await getLocale());
        if (!locale) {
          return NextResponse.json(
            { error: "missing_locale_copy", found: false },
            { status: 400, headers: NO_STORE },
          );
        }
        return NextResponse.json(
          parseAppStoreHome({
            found: true,
            catalog_pending: true,
            locale,
            categories: [],
            seat_tiers: [],
            installation_flow: [],
            sections: {
              installed: [],
              marketplace: [],
              recommended: [],
              popular: [],
              recently_added: [],
              my_licenses: [],
            },
          }),
          { headers: NO_STORE },
        );
      }
      return access.response;
    }

    const requestedRaw = (new URL(request.url).searchParams.get("locale") ?? "").trim();
    const locale = requestedRaw
      ? matchCustomerActiveLocale(requestedRaw)
      : matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json(
        { error: "missing_locale_copy", found: false },
        { status: 400, headers: NO_STORE },
      );
    }
    const { data, error } = await supabase.rpc("get_app_store_home", { p_locale: locale });
    if (error) {
      return appPortalRpcErrorResponse("[app/store]", error.message);
    }
    return NextResponse.json(parseAppStoreHome(data) ?? { found: false }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load App Store";
    const access_state = classifyAppPortalError(message);
    return NextResponse.json(
      { error: appPortalStableErrorCode(access_state), access_state, found: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE }
    );
  }
}
