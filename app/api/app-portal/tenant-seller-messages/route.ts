import { NextResponse } from "next/server";
import { assertTenantSellerBroadcastScope } from "@/lib/global-announcements/tenant-seller-broadcast";
import { createClient } from "@/lib/supabase/server";
import { requireReadyAppPortalContext } from "@/lib/tenant/app-portal-route-access";
import { assertTenantAdminMayMessageSellers } from "@/lib/tenant-seller-messages/access";
import { isTenantSellerMessagesCoreApplied } from "@/lib/tenant-seller-messages/contract";
import { tenantSellerMessageErrorKey } from "@/lib/tenant-seller-messages/errors";
import {
  listTenantSellerMessages,
  markTenantSellerMessageRead,
  sendTenantSellerMessage,
  restoreTenantSellerMessageFolder,
  setTenantSellerMessageFolder,
  unreadTenantSellerMessageCount,
} from "@/lib/tenant-seller-messages/core-client";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Tenant-admin messages to own authorized sellers (tenant_commercial plane only).
 * Fail-closed until TCM SQL YES applies Core RPCs.
 * Agent 2 owns APP layout; Agent 4 owns panel chrome — this route is Core contract only.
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

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const url = new URL(request.url);
    const programId = url.searchParams.get("program_id")?.trim() ?? "";
    const folder = url.searchParams.get("folder") ?? "inbox";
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
          { status: unread.error === "unauthorized" ? 401 : 403, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        { ok: true, unread_count: unread.unread_count },
        { status: 200, headers: NO_STORE },
      );
    }

    const listed = await listTenantSellerMessages(supabase, { programId, folder });
    if (!listed.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: listed.error,
          error_key: tenantSellerMessageErrorKey(listed.error),
          messages: null,
        },
        { status: listed.error === "unauthorized" ? 401 : 403, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      { ok: true, folder: listed.folder, messages: listed.messages },
      { status: 200, headers: NO_STORE },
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

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const body = (await request.json().catch(() => null)) as {
      program_id?: string;
      seller_ids?: unknown;
      seller_user_id?: string;
      authorized_seller_ids?: unknown;
      audience?: string;
      ledger_plane?: string;
      mass_send?: boolean;
      email?: boolean;
      subject?: string;
      message_body?: string;
      body?: string;
      idempotency_key?: string;
      direction?: string;
    } | null;

    const organizationId = access.context.organization_id;
    const sellerIds = Array.isArray(body?.seller_ids)
      ? body.seller_ids.filter((id): id is string => typeof id === "string")
      : body?.seller_user_id
        ? [body.seller_user_id]
        : [];
    const authorizedSellerIds = Array.isArray(body?.authorized_seller_ids)
      ? body.authorized_seller_ids.filter((id): id is string => typeof id === "string")
      : [];

    const scoped = assertTenantSellerBroadcastScope({
      operatorTenantId: organizationId,
      targetTenantId: organizationId,
      programId: body?.program_id,
      audience: body?.audience ?? "own_authorized_sellers",
      ledgerPlane: body?.ledger_plane ?? "tenant_commercial",
      sellerIds,
      authorizedSellerIds,
      massSend: body?.mass_send === true,
      email: body?.email === true,
    });
    if (!scoped.ok) {
      return NextResponse.json(
        { ok: false, error: scoped.error, error_key: tenantSellerMessageErrorKey(scoped.error), sent: false },
        { status: 403, headers: NO_STORE },
      );
    }

    const membershipGate = assertTenantAdminMayMessageSellers({
      operatorTenantId: organizationId,
      programOwnerTenantId: organizationId,
      programId: body?.program_id,
      programKind: "tenant_commercial",
      sellerUserIds: sellerIds,
      activeMembershipSellerIds:
        authorizedSellerIds.length > 0 ? authorizedSellerIds : sellerIds,
      massSend: body?.mass_send === true,
    });
    if (!membershipGate.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: membershipGate.error,
          error_key: tenantSellerMessageErrorKey(membershipGate.error),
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

    if (sellerIds.length !== 1) {
      return NextResponse.json(
        {
          ok: false,
          error: "single_seller_required",
          error_key: tenantSellerMessageErrorKey("single_seller_required"),
          sent: false,
          massSend: false,
        },
        { status: 400, headers: NO_STORE },
      );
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

    const sent = await sendTenantSellerMessage(supabase, {
      programId: body!.program_id!,
      sellerUserId: sellerIds[0]!,
      direction: "admin_to_seller",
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
          massSend: false,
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
        idempotent: sent.idempotent === true,
        email: false,
        massSend: false,
      },
      { status: 200, headers: NO_STORE },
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

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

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
      const id = body.message_id?.trim() ?? "";
      if (!id) {
        return NextResponse.json(
          { ok: false, error: "invalid_argument", error_key: tenantSellerMessageErrorKey("invalid_argument") },
          { status: 400, headers: NO_STORE },
        );
      }
      const marked = await markTenantSellerMessageRead(supabase, id);
      if (!marked.ok) {
        return NextResponse.json(
          { ok: false, error: marked.error, error_key: tenantSellerMessageErrorKey(marked.error) },
          { status: 403, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        { ok: true, delivery_status: marked.delivery_status },
        { status: 200, headers: NO_STORE },
      );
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
      return NextResponse.json({ ok: true, updated: moved.updated }, { status: 200, headers: NO_STORE });
    }

    return NextResponse.json(
      { ok: false, error: "invalid_argument", error_key: tenantSellerMessageErrorKey("invalid_argument") },
      { status: 400, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "messages_update_failed" }, { status: 500, headers: NO_STORE });
  }
}
