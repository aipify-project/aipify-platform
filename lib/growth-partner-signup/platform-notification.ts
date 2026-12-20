/**
 * Internal Platform notification for new public seller applications.
 * Reuses record_presence_notification — no parallel notification store.
 * Deep-links to Sellers administration with the application reference.
 */

import { publicSellerApplicationDetailHref } from "@/lib/platform/public-seller-application-review";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export type PlatformSellerApplicationNotifyResult =
  | { ok: true; notificationId: string; href: string; dedupeKey: string }
  | { ok: false; reason: string; href: string };

export function buildSellerApplicationAdminHref(
  applicationReference: string,
  profileId?: string | null,
): string {
  const id = profileId?.trim() ?? "";
  if (id) return publicSellerApplicationDetailHref(id);
  const ref = applicationReference.trim();
  if (!ref) return "/platform/sellers";
  return `/platform/sellers?application=${encodeURIComponent(ref)}`;
}

async function resolvePlatformTenantId(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: { from: (table: string) => any },
): Promise<string | null> {
  const { data: company, error: companyError } = await admin
    .from("companies")
    .select("id")
    .eq("is_platform", true)
    .limit(1)
    .maybeSingle();
  if (companyError || !company?.id) return null;

  const { data: customer, error: customerError } = await admin
    .from("customers")
    .select("id")
    .eq("company_id", company.id)
    .limit(1)
    .maybeSingle();
  if (customerError || !customer?.id) return null;
  return String(customer.id);
}

/**
 * Create one idempotent Platform in-app notification for a new seller application.
 * Does not send email. Does not invent recipients.
 */
export async function recordPlatformSellerApplicationNotification(input: {
  applicationReference: string;
  profileId?: string | null;
  displayName?: string | null;
  country?: string | null;
}): Promise<PlatformSellerApplicationNotifyResult> {
  const href = buildSellerApplicationAdminHref(input.applicationReference, input.profileId);
  const ref = input.applicationReference.trim();
  if (!ref) {
    return { ok: false, reason: "missing_application_reference", href };
  }

  const dedupeKey = `gp_seller_application:${ref}`;
  try {
    const admin = createServiceRoleClient();
    const tenantId = await resolvePlatformTenantId(admin);
    if (!tenantId) {
      return { ok: false, reason: "platform_tenant_unavailable", href };
    }

    const { data: existing } = await admin
      .from("presence_notifications")
      .select("id")
      .eq("tenant_id", tenantId)
      .contains("metadata", { dedupe_key: dedupeKey })
      .is("archived_at", null)
      .limit(1)
      .maybeSingle();
    if (existing?.id) {
      return { ok: true, notificationId: String(existing.id), href, dedupeKey };
    }

    const applicant = (input.displayName ?? "").trim().slice(0, 120);
    const country = (input.country ?? "").trim().toUpperCase().slice(0, 2);
    const detailParts = [
      applicant ? `Applicant: ${applicant}` : null,
      country ? `Country: ${country}` : null,
      `Reference: ${ref}`,
    ].filter(Boolean);

    const { data, error } = await admin.rpc("record_presence_notification", {
      p_tenant_id: tenantId,
      p_event_type: "seller_application_received",
      p_level: "important",
      p_title: "New seller application",
      p_body: detailParts.join(" · ") || `New seller application ${ref}`,
      p_channels: ["in_app", "desktop"],
      p_actions: [
        {
          id: "view_application",
          type: "open_url",
          label: "Open application",
          href,
        },
      ],
      p_action_href: href,
      p_metadata: {
        dedupe_key: dedupeKey,
        source: "growth_partner_public_signup",
        application_reference: ref,
        email: false,
        push: false,
      },
    });

    if (error) {
      return { ok: false, reason: error.message ?? "rpc_failed", href };
    }
    if (!data) {
      return { ok: false, reason: "empty_notification_id", href };
    }
    return { ok: true, notificationId: String(data), href, dedupeKey };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "write_failed",
      href,
    };
  }
}
