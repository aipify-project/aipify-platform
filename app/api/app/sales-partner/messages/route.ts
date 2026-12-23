import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isTenantSellerMessagesCoreApplied } from "@/lib/tenant-seller-messages/contract";
import {
  listTenantSellerMessages,
  markTenantSellerMessageRead,
  restoreTenantSellerMessageFolder,
  sendTenantSellerMessage,
  setTenantSellerMessageFolder,
  unreadTenantSellerMessageCount,
} from "@/lib/tenant-seller-messages/core-client";
import { tenantSellerMessageErrorKey } from "@/lib/tenant-seller-messages/errors";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Tenant-commercial seller thread. Membership-gated in Core.
 * Fail-closed until TCM SQL YES. Not CSP. Agent 2 owns layout.
 */

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        {
          error: "unauthorized",
          error_code: "unauthorized",
          error_key: tenantSellerMessageErrorKey("unauthorized"),
        },
        { status: 401, headers: NO_STORE },
      );
    }

    const url = new URL(request.url);
    const programId = url.searchParams.get("program_id")?.trim() ?? "";
    if (!programId) {
      return NextResponse.json(
        {
          ok: false,
          error: "program_id_required",
          error_key: tenantSellerMessageErrorKey("program_id_required"),
        },
        { status: 400, headers: NO_STORE },
      );
    }

    if (!isTenantSellerMessagesCoreApplied()) {
      return NextResponse.json(
        {
          ok: false,
          error: "tenant_seller_messages_core_not_applied",
          error_key: tenantSellerMessageErrorKey("core_not_applied"),
          messages: null,
        },
        { status: 503, headers: NO_STORE },
      );
    }

    if (url.searchParams.get("unread") === "1") {
      const unread = await unreadTenantSellerMessageCount(supabase, programId);
      if (!unread.ok) {
        return NextResponse.json(
          {
            ok: false,
            error: unread.error,
            error_key: tenantSellerMessageErrorKey(unread.error),
            unread_count: null,
          },
          { status: 403, headers: NO_STORE },
        );
      }
      return NextResponse.json({ ok: true, unread_count: unread.unread_count }, { headers: NO_STORE });
    }

    const listed = await listTenantSellerMessages(supabase, {
      programId,
      folder: url.searchParams.get("folder") ?? "inbox",
    });
    if (!listed.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: listed.error,
          error_key: tenantSellerMessageErrorKey(listed.error),
          messages: null,
        },
        { status: 403, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      { ok: true, folder: listed.folder, messages: listed.messages },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "messages_list_failed" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        {
          error: "unauthorized",
          error_code: "unauthorized",
          error_key: tenantSellerMessageErrorKey("unauthorized"),
        },
        { status: 401, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      program_id?: string;
      message_body?: string;
      body?: string;
      subject?: string;
      idempotency_key?: string;
      action?: string;
      message_id?: string;
      email?: boolean;
      mass_send?: boolean;
      direction?: "admin_to_seller" | "seller_to_admin";
      seller_user_id?: string;
    } | null;

    if (body?.email === true || body?.mass_send === true) {
      return NextResponse.json(
        {
          ok: false,
          error: "mass_send_forbidden",
          error_key: tenantSellerMessageErrorKey("mass_send_forbidden"),
          sent: false,
        },
        { status: 403, headers: NO_STORE },
      );
    }

    if (!isTenantSellerMessagesCoreApplied()) {
      return NextResponse.json(
        {
          ok: false,
          error: "tenant_seller_messages_core_not_applied",
          error_key: tenantSellerMessageErrorKey("core_not_applied"),
          sent: false,
          email: false,
          massSend: false,
        },
        { status: 503, headers: NO_STORE },
      );
    }

    if (body?.action === "mark_read") {
      const marked = await markTenantSellerMessageRead(supabase, body.message_id ?? "");
      if (!marked.ok) {
        return NextResponse.json(
          { ok: false, error: marked.error, error_key: tenantSellerMessageErrorKey(marked.error) },
          { status: 403, headers: NO_STORE },
        );
      }
      return NextResponse.json({ ok: true, delivery_status: marked.delivery_status }, { headers: NO_STORE });
    }

    const messageBody = (body?.message_body ?? body?.body ?? "").trim();
    if (!messageBody) {
      return NextResponse.json(
        {
          ok: false,
          error: "empty_body",
          error_key: tenantSellerMessageErrorKey("empty_body"),
          sent: false,
        },
        { status: 400, headers: NO_STORE },
      );
    }

    if (!body?.program_id) {
      return NextResponse.json(
        {
          ok: false,
          error: "program_id_required",
          error_key: tenantSellerMessageErrorKey("program_id_required"),
          sent: false,
        },
        { status: 400, headers: NO_STORE },
      );
    }

    const direction =
      body?.direction === "admin_to_seller" ? "admin_to_seller" : "seller_to_admin";
    const sellerUserId =
      direction === "admin_to_seller"
        ? (body?.seller_user_id ?? "").trim()
        : // Core V9 bind: seller_to_admin uses authenticated actor, not client seller id.
          "00000000-0000-0000-0000-000000000000";
    if (direction === "admin_to_seller" && !sellerUserId) {
      return NextResponse.json(
        {
          ok: false,
          error: "seller_user_id_required",
          error_key: tenantSellerMessageErrorKey("invalid_argument"),
          sent: false,
        },
        { status: 400, headers: NO_STORE },
      );
    }

    const sent = await sendTenantSellerMessage(supabase, {
      programId: body.program_id,
      sellerUserId,
      direction,
      body: messageBody,
      subject: body?.subject ?? null,
      idempotencyKey: body?.idempotency_key ?? null,
    });
    if (!sent.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: sent.error,
          error_key: tenantSellerMessageErrorKey(sent.error),
          sent: false,
          email: false,
        },
        { status: 403, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      {
        ok: true,
        sent: false,
        recorded: true,
        id: sent.id,
        delivery_status: sent.delivery_status,
        email: false,
        massSend: false,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "messages_send_failed" }, { status: 500, headers: NO_STORE });
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        {
          error: "unauthorized",
          error_code: "unauthorized",
          error_key: tenantSellerMessageErrorKey("unauthorized"),
        },
        { status: 401, headers: NO_STORE },
      );
    }

    if (!isTenantSellerMessagesCoreApplied()) {
      return NextResponse.json(
        {
          ok: false,
          error: "tenant_seller_messages_core_not_applied",
          error_key: tenantSellerMessageErrorKey("core_not_applied"),
        },
        { status: 503, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      action?: string;
      message_id?: string;
      message_ids?: unknown;
      folder?: string;
    } | null;

    if (body?.action === "mark_read") {
      const marked = await markTenantSellerMessageRead(supabase, body.message_id ?? "");
      if (!marked.ok) {
        return NextResponse.json(
          { ok: false, error: marked.error, error_key: tenantSellerMessageErrorKey(marked.error) },
          { status: 403, headers: NO_STORE },
        );
      }
      return NextResponse.json({ ok: true, delivery_status: marked.delivery_status }, { headers: NO_STORE });
    }

    if (body?.action === "set_folder" || body?.action === "restore") {
      const ids = Array.isArray(body.message_ids)
        ? body.message_ids.filter((id): id is string => typeof id === "string")
        : [];
      const moved =
        body.action === "restore"
          ? await restoreTenantSellerMessageFolder(supabase, {
              messageIds: ids,
              folder: body.folder ?? "inbox",
            })
          : await setTenantSellerMessageFolder(supabase, {
              messageIds: ids,
              folder: body.folder ?? "",
            });
      if (!moved.ok) {
        return NextResponse.json(
          { ok: false, error: moved.error, error_key: tenantSellerMessageErrorKey(moved.error) },
          { status: 403, headers: NO_STORE },
        );
      }
      return NextResponse.json({ ok: true, updated: moved.updated }, { headers: NO_STORE });
    }

    return NextResponse.json(
      { ok: false, error: "invalid_argument", error_key: tenantSellerMessageErrorKey("invalid_argument") },
      { status: 400, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "messages_update_failed" }, { status: 500, headers: NO_STORE });
  }
}
