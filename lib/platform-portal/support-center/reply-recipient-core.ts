/**
 * Server-side Support reply recipient resolution from Core.
 * Used after Platform send_public_reply inbox persist — never invents addresses.
 * Prefer guest_contact email; fall back to created_by auth email for APP tickets.
 */

import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { normalizeSupportRecipientEmail } from "./guest-reply-token";

export type SupportReplyRecipientCoreResult = {
  email: string | null;
  displayName: string | null;
  ticketNumber: string | null;
  locale: string | null;
  source:
    | "guest_contact"
    | "created_by_auth"
    | "unresolved"
    | "lookup_failed";
  reason: string;
};

async function preferredLocaleForAuthUser(
  admin: ReturnType<typeof createServiceRoleClient>,
  authUserId: string,
): Promise<string | null> {
  try {
    const { data, error } = await admin
      .from("users")
      .select("preferred_locale")
      .eq("auth_user_id", authUserId)
      .maybeSingle();
    if (error || !data || typeof data.preferred_locale !== "string") return null;
    const locale = data.preferred_locale.trim();
    return locale || null;
  } catch {
    return null;
  }
}

function ticketNumberFromId(id: string): string {
  return `SUP-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

/**
 * Resolve visitor/customer email for an authorized Platform public reply.
 * Call only after platform_support_send_public_reply succeeded (access already proven).
 */
export async function resolveSupportReplyRecipientFromCore(
  ticketId: string,
): Promise<SupportReplyRecipientCoreResult> {
  const id = ticketId.trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return {
      email: null,
      displayName: null,
      ticketNumber: null,
      locale: null,
      source: "unresolved",
      reason: "invalid_ticket_id",
    };
  }

  try {
    const admin = createServiceRoleClient();
    const { data: ticket, error: ticketError } = await admin
      .from("app_portal_support_requests")
      .select("id, guest_contact_id, created_by, invoice_reference")
      .eq("id", id)
      .maybeSingle();

    if (ticketError || !ticket) {
      return {
        email: null,
        displayName: null,
        ticketNumber: null,
        locale: null,
        source: "lookup_failed",
        reason: ticketError?.message?.slice(0, 160) || "ticket_not_found",
      };
    }

    const invoiceRef =
      typeof ticket.invoice_reference === "string" && ticket.invoice_reference.trim()
        ? ticket.invoice_reference.trim().slice(0, 64)
        : null;
    const ticketNumber = invoiceRef || ticketNumberFromId(id);

    const createdBy =
      typeof ticket.created_by === "string" ? ticket.created_by : null;
    const guestContactId =
      typeof ticket.guest_contact_id === "string" ? ticket.guest_contact_id : null;
    if (guestContactId) {
      const { data: guest, error: guestError } = await admin
        .from("platform_support_guest_contacts")
        .select("email, display_name")
        .eq("id", guestContactId)
        .maybeSingle();
      if (!guestError && guest) {
        const email = normalizeSupportRecipientEmail(
          typeof guest.email === "string" ? guest.email : "",
        );
        if (email) {
          return {
            email,
            displayName:
              typeof guest.display_name === "string" && guest.display_name.trim()
                ? guest.display_name.trim().slice(0, 120)
                : null,
            ticketNumber,
            locale: createdBy ? await preferredLocaleForAuthUser(admin, createdBy) : null,
            source: "guest_contact",
            reason: "ok",
          };
        }
      }
    }

    if (createdBy) {
      const { data: authUser, error: authError } = await admin.auth.admin.getUserById(
        createdBy,
      );
      if (!authError && authUser?.user?.email) {
        const email = normalizeSupportRecipientEmail(authUser.user.email);
        if (email) {
          const meta = authUser.user.user_metadata as Record<string, unknown> | undefined;
          const name =
            typeof meta?.full_name === "string"
              ? meta.full_name
              : typeof meta?.name === "string"
                ? meta.name
                : null;
          return {
            email,
            displayName: name?.trim().slice(0, 120) || null,
            ticketNumber,
            locale: await preferredLocaleForAuthUser(admin, createdBy),
            source: "created_by_auth",
            reason: "ok",
          };
        }
      }
    }

    return {
      email: null,
      displayName: null,
      ticketNumber,
      locale: null,
      source: "unresolved",
      reason: "no_guest_contact_or_auth_email",
    };
  } catch (error) {
    return {
      email: null,
      displayName: null,
      ticketNumber: null,
      locale: null,
      source: "lookup_failed",
      reason:
        error instanceof Error
          ? error.message.slice(0, 160)
          : "service_role_lookup_failed",
    };
  }
}
