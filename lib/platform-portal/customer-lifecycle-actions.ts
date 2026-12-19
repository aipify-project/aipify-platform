import type { SupabaseClient } from "@supabase/supabase-js";

export const PLATFORM_CUSTOMER_LIFECYCLE_ACTIONS = [
  "suspend",
  "reactivate",
  "close",
  "archive",
  "restore",
] as const;

export type PlatformCustomerLifecycleAction =
  (typeof PLATFORM_CUSTOMER_LIFECYCLE_ACTIONS)[number];

export type PlatformCustomerLifecycleWriteInput = {
  customerId: string;
  action: PlatformCustomerLifecycleAction;
  reason: string;
  confirmation: boolean;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parsePlatformCustomerLifecycleWriteInput(
  customerId: string,
  body: unknown,
): { ok: true; value: PlatformCustomerLifecycleWriteInput } | { ok: false; code: string } {
  if (!UUID_REGEX.test(customerId.trim())) {
    return { ok: false, code: "invalid_customer" };
  }
  if (!body || typeof body !== "object") {
    return { ok: false, code: "invalid_body" };
  }
  const record = body as Record<string, unknown>;
  const action = String(record.action ?? "").trim().toLowerCase();
  if (!(PLATFORM_CUSTOMER_LIFECYCLE_ACTIONS as readonly string[]).includes(action)) {
    return { ok: false, code: "invalid_action" };
  }
  const reason = String(record.reason ?? "").trim();
  if (reason.length < 8 || reason.length > 500) {
    return { ok: false, code: "invalid_reason" };
  }
  if (record.confirmation !== true) {
    return { ok: false, code: "confirmation_required" };
  }
  return {
    ok: true,
    value: {
      customerId: customerId.trim(),
      action: action as PlatformCustomerLifecycleAction,
      reason,
      confirmation: true,
    },
  };
}

export async function writePlatformCustomerLifecycle(
  supabase: SupabaseClient,
  input: PlatformCustomerLifecycleWriteInput,
): Promise<{ ok: true; status: string } | { ok: false; status: number; code: string }> {
  const { data, error } = await supabase.rpc("apply_platform_portal_customer_lifecycle", {
    p_customer_id: input.customerId,
    p_action: input.action,
    p_reason: input.reason,
    p_confirmation: input.confirmation,
  });

  if (error) {
    const message = (error.message ?? "").toLowerCase();
    if (message.includes("access denied") || message.includes("not authorized") || message.includes("forbidden")) {
      return { ok: false, status: 403, code: "forbidden" };
    }
    if (message.includes("could not find the function") || message.includes("pgrst202")) {
      return { ok: false, status: 503, code: "core_gate_pending" };
    }
    if (message.includes("not found")) {
      return { ok: false, status: 404, code: "not_found" };
    }
    if (message.includes("protected") || message.includes("platform company")) {
      return { ok: false, status: 409, code: "protected_customer" };
    }
    return { ok: false, status: 500, code: "unknown" };
  }

  const status =
    data && typeof data === "object" && "status" in data
      ? String((data as { status?: unknown }).status ?? "")
      : "";
  return { ok: true, status };
}

export function allowedLifecycleActions(status: string | null | undefined): PlatformCustomerLifecycleAction[] {
  const value = (status ?? "").trim().toLowerCase();
  if (value === "suspended") return ["reactivate", "close", "archive"];
  if (value === "paused") return ["suspend", "close", "archive"];
  if (value === "archived") return ["restore"];
  if (value === "cancelled" || value === "canceled" || value === "closed") return ["archive", "restore"];
  return ["suspend", "close", "archive"];
}
