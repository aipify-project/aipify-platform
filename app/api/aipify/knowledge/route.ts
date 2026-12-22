import { NextResponse } from "next/server";
import { getCustomerKnowledgeCenter } from "@/lib/aipify/knowledge/client";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "knowledge_center.view",
      "knowledge_center.manage"
    );
    if (!permission.ok) return permission.response;

    const data = await getCustomerKnowledgeCenter(supabase);
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Knowledge request failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    const permissionDenied =
      access_state === "permission_missing" ||
      access_state === "entitlement_missing" ||
      /permission|unauthorized|forbidden/i.test(message);
    const errorCode = permissionDenied ? "permission_denied" : "read_failed";
    console.error("[aipify/knowledge]", message);
    return NextResponse.json(
      { error: errorCode, error_code: errorCode, access_state, found: false },
      { status: rpcErrorStatus(message, access_state) }
    );
  }
}
