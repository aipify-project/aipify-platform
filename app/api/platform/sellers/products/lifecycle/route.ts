import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { callCspRpc, failClosedJson } from "@/lib/certified-sales-partner";
import {
  PRODUCT_LIFECYCLE_CORE_RPCS,
  type ProductLifecycleStatus,
  type ProductReorderDirection,
} from "@/lib/product-catalog/product-lifecycle-core";
import { createClient } from "@/lib/supabase/server";

/**
 * Platform Admin product lifecycle — reorder / archive / safe delete.
 * Fail-closed when Core RPCs are missing. Never invent Core writes.
 * Feature owner: PLATFORM ADMIN
 */

type LifecycleAction = "reorder" | "set_lifecycle" | "delete";

function asProductKey(body: Record<string, unknown>): string | null {
  const raw =
    typeof body.product_key === "string"
      ? body.product_key
      : typeof body.productKey === "string"
        ? body.productKey
        : null;
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  return key.length > 0 ? key : null;
}

function asIdempotency(body: Record<string, unknown>): string | null {
  const raw =
    typeof body.idempotency_key === "string"
      ? body.idempotency_key
      : typeof body.idempotencyKey === "string"
        ? body.idempotencyKey
        : null;
  if (!raw) return null;
  const key = raw.trim();
  return key.length >= 8 ? key : null;
}

function asReason(body: Record<string, unknown>): string | null {
  const raw = typeof body.reason === "string" ? body.reason : null;
  if (!raw) return null;
  const reason = raw.trim();
  return reason.length >= 8 ? reason : null;
}

function asDirection(body: Record<string, unknown>): ProductReorderDirection | null {
  const raw =
    typeof body.direction === "string"
      ? body.direction
      : typeof body.reorder_direction === "string"
        ? body.reorder_direction
        : null;
  if (raw === "up" || raw === "down") return raw;
  return null;
}

function asLifecycleStatus(body: Record<string, unknown>): ProductLifecycleStatus | null {
  const raw =
    typeof body.lifecycle_status === "string"
      ? body.lifecycle_status
      : typeof body.lifecycleStatus === "string"
        ? body.lifecycleStatus
        : null;
  if (raw === "active" || raw === "paused" || raw === "archived") return raw;
  return null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "invalid_json" }, { status: 400 });
    }

    const actionRaw = typeof body.action === "string" ? body.action.trim().toLowerCase() : "";
    const action = (actionRaw === "reorder" ||
    actionRaw === "set_lifecycle" ||
    actionRaw === "delete"
      ? actionRaw
      : null) as LifecycleAction | null;

    const productKey = asProductKey(body);
    const idempotencyKey = asIdempotency(body);

    if (!action) {
      return NextResponse.json({ error: "action_required" }, { status: 400 });
    }
    if (!productKey) {
      return NextResponse.json({ error: "product_required" }, { status: 400 });
    }
    if (!idempotencyKey) {
      return NextResponse.json({ error: "idempotency_required" }, { status: 400 });
    }

    if (action === "reorder") {
      const direction = asDirection(body);
      if (!direction) {
        return NextResponse.json({ error: "direction_required" }, { status: 400 });
      }
      const result = await callCspRpc(supabase, PRODUCT_LIFECYCLE_CORE_RPCS[0], {
        p_product_key: productKey,
        p_direction: direction,
        p_idempotency_key: idempotencyKey,
      });
      if (!result.ready) {
        const closed = failClosedJson(result);
        return NextResponse.json(closed.body, { status: closed.status });
      }
      return NextResponse.json(result.data);
    }

    if (action === "set_lifecycle") {
      const lifecycleStatus = asLifecycleStatus(body);
      const reason = asReason(body);
      if (!lifecycleStatus) {
        return NextResponse.json({ error: "lifecycle_status_required" }, { status: 400 });
      }
      if (!reason) {
        return NextResponse.json({ error: "reason_required" }, { status: 400 });
      }
      const result = await callCspRpc(supabase, PRODUCT_LIFECYCLE_CORE_RPCS[1], {
        p_product_key: productKey,
        p_lifecycle_status: lifecycleStatus,
        p_reason: reason,
        p_idempotency_key: idempotencyKey,
      });
      if (!result.ready) {
        const closed = failClosedJson(result);
        return NextResponse.json(closed.body, { status: closed.status });
      }
      return NextResponse.json(result.data);
    }

    // delete
    const reason = asReason(body);
    if (!reason) {
      return NextResponse.json({ error: "reason_required" }, { status: 400 });
    }
    if (body.confirmation !== true && body.confirmed !== true) {
      return NextResponse.json({ error: "confirmation_required" }, { status: 400 });
    }
    const result = await callCspRpc(supabase, PRODUCT_LIFECYCLE_CORE_RPCS[2], {
      p_product_key: productKey,
      p_reason: reason,
      p_idempotency_key: idempotencyKey,
      p_confirmation: true,
    });
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status });
    }
    return NextResponse.json(result.data);
  } catch {
    return NextResponse.json({ error: "lifecycle_update_failed" }, { status: 500 });
  }
}
