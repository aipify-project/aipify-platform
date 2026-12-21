import { NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { LOCALES } from "@/lib/i18n/config";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import { readTenantCommercialMembershipSummary } from "@/lib/sales-partner-commercial-product/tenant-membership-summary";
import { assertSalesPartnerEmailTransportClosed } from "@/lib/sales-partner-commercial-product/email-outbox-contract";
import {
  isSalesPartnerInviteStagingTransportArmed,
  sendSalesPartnerSellerInviteStagingEmail,
} from "@/lib/sales-partner-commercial-product/seller-invite-staging-transport";
import {
  isSalesPartnerInviteProductionTransportArmed,
  sendSalesPartnerSellerInviteProductionEmail,
} from "@/lib/sales-partner-commercial-product/seller-invite-production-transport";
import {
  nextInviteDeliveryStatusAfterSend,
  persistSalesPartnerInviteDelivery,
} from "@/lib/sales-partner-commercial-product/seller-invite-delivery-persist";
import { defaultSalesPartnerWhiteLabel } from "@/lib/sales-partner-commercial-product/white-label";
import { collectInviteRecipients } from "@/lib/sales-partner-commercial-product/invite-recipient-batch";
import { resolveInviteCapacityWarning } from "@/lib/sales-partner-commercial-product/invite-capacity-warning";

function isMissingRpc(message: string | undefined): boolean {
  const m = (message ?? "").toLowerCase();
  return (
    m.includes("could not find the function") ||
    m.includes("function public.create_sales_partner_seller_invitation") ||
    m.includes("schema cache") ||
    m.includes("does not exist")
  );
}

type InviteRowResult = {
  email: string;
  persisted: boolean;
  delivered: boolean;
  invitation_id: string | null;
  delivery_status: string;
  delivery_persisted: boolean;
  error: string | null;
  notice: string | null;
};

function inviteTransportArmed(): boolean {
  return (
    isSalesPartnerInviteStagingTransportArmed() ||
    isSalesPartnerInviteProductionTransportArmed()
  );
}

/**
 * Seller invitation — one or many recipients.
 * Recipient count is not license capacity. Email delivery stays closed
 * until transport is armed. Never invents membership or claims delivery without evidence.
 */
export async function POST(request: Request) {
  try {
    if (!inviteTransportArmed()) {
      assertSalesPartnerEmailTransportClosed();
    }

    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const organizationId = access.context.organization_id;
    if (!organizationId) {
      return NextResponse.json({ error: "organization_required", persisted: false }, { status: 403 });
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { error: "commercial_license_required", persisted: false, delivered: false },
        { status: 403 },
      );
    }

    const programId = commercial.snapshot.program.programId;
    const membership = await readTenantCommercialMembershipSummary({
      organizationId,
      programId,
      maxActiveSellers: commercial.snapshot.maxActiveSellers,
    });

    const body = (await request.json().catch(() => null)) as {
      email?: unknown;
      full_name?: unknown;
      personal_message?: unknown;
      idempotency_key?: unknown;
      recipients?: unknown;
      pasted?: unknown;
    } | null;

    const parsed = collectInviteRecipients({
      recipients: body?.recipients,
      email: body?.email,
      full_name: body?.full_name,
      pasted: body?.pasted,
    });

    if (parsed.recipients.length === 0) {
      return NextResponse.json(
        {
          error: "invalid_email",
          persisted: false,
          delivered: false,
          invalid: parsed.invalid,
          duplicates: parsed.duplicates,
        },
        { status: 400 },
      );
    }

    const personalMessage =
      typeof body?.personal_message === "string"
        ? body.personal_message.trim().slice(0, 500)
        : "";
    const batchKey =
      typeof body?.idempotency_key === "string" && body.idempotency_key.trim()
        ? body.idempotency_key.trim().slice(0, 96)
        : `invite:${organizationId}:${Date.now()}`;

    const max = commercial.snapshot.maxActiveSellers;
    const active =
      typeof membership?.activeSellerCount === "number" ? membership.activeSellerCount : null;
    const capacity = resolveInviteCapacityWarning({
      activeSellerCount: active,
      maxActiveSellers: max,
      recipientCount: parsed.recipients.length,
    });

    let brandingReady = false;
    let branding = defaultSalesPartnerWhiteLabel("", "Sales Partner");
    if (inviteTransportArmed()) {
      const { data: brandingRpc } = await supabase.rpc("get_sales_partner_program_branding", {
        p_program_key: "tenant_commercial",
      });
      const brandingRow =
        brandingRpc && typeof brandingRpc === "object"
          ? ((brandingRpc as { branding?: Record<string, unknown> }).branding ??
            (brandingRpc as Record<string, unknown>))
          : null;
      branding = defaultSalesPartnerWhiteLabel(
        String(
          (brandingRow?.company_name as string | undefined) ||
            (brandingRow?.companyName as string | undefined) ||
            "",
        ),
        String(
          (brandingRow?.program_name as string | undefined) ||
            (brandingRow?.programName as string | undefined) ||
            "Sales Partner",
        ),
      );
      if (typeof brandingRow?.reply_to_email === "string") {
        branding.replyToEmail = brandingRow.reply_to_email;
      }
      if (typeof brandingRow?.sender_display_name === "string") {
        branding.senderDisplayName = brandingRow.sender_display_name;
      }
      if (typeof brandingRow?.default_locale === "string") {
        branding.defaultLocale = brandingRow.default_locale;
      }
      brandingReady = true;
    }

    const origin = new URL(request.url).origin;
    const results: InviteRowResult[] = [];
    const stagingArmed = isSalesPartnerInviteStagingTransportArmed();
    const productionArmed = isSalesPartnerInviteProductionTransportArmed();

    for (const recipient of parsed.recipients) {
      const rawToken = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");
      const idempotencyKey = `${batchKey}:${recipient.email}`.slice(0, 128);

      const { data, error } = await supabase.rpc("create_sales_partner_seller_invitation", {
        p_email: recipient.email,
        p_full_name: recipient.fullName || null,
        p_personal_message: personalMessage || null,
        p_token_hash: tokenHash,
        p_idempotency_key: idempotencyKey,
      });

      if (error) {
        if (isMissingRpc(error.message)) {
          return NextResponse.json(
            {
              ok: false,
              persisted: false,
              delivered: false,
              notice: "seller_invite_writer_not_activated",
              program_id: programId,
              active_seller_count: active,
              max_active_sellers: max,
            },
            { status: 423 },
          );
        }
        console.error("[sales-partner/sellers/invite]", error.message);
        results.push({
          email: recipient.email,
          persisted: false,
          delivered: false,
          invitation_id: null,
          delivery_status: "not_sent",
          delivery_persisted: false,
          error: "seller_invite_core_writer_pending",
          notice: null,
        });
        continue;
      }

      const payload = data as {
        ok?: boolean;
        persisted?: boolean;
        reason?: string;
        invitation_id?: string;
        expires_at?: string;
        duplicate?: boolean;
        delivery_status?: string;
      } | null;

      if (!payload?.ok || !payload?.persisted) {
        results.push({
          email: recipient.email,
          persisted: false,
          delivered: false,
          invitation_id: null,
          delivery_status: "not_sent",
          delivery_persisted: false,
          error: payload?.reason ?? "invite_not_persisted",
          notice: null,
        });
        continue;
      }

      const invitationId = payload.invitation_id ?? null;
      const requestedInviteLocale = branding.defaultLocale?.trim() || "";
      const inviteLocale = requestedInviteLocale
        ? (matchCustomerActiveLocale(requestedInviteLocale) ??
          ((LOCALES as readonly string[]).includes(requestedInviteLocale)
            ? requestedInviteLocale
            : null))
        : matchCustomerActiveLocale(await getLocale());
      if ((stagingArmed || productionArmed) && invitationId && brandingReady && inviteLocale) {
        const send = stagingArmed
          ? await sendSalesPartnerSellerInviteStagingEmail({
              to: recipient.email,
              locale: inviteLocale,
              branding,
              rawToken,
              invitationId,
              appOrigin: origin,
              personalMessage: personalMessage || undefined,
              recipientName: recipient.fullName || undefined,
            })
          : await sendSalesPartnerSellerInviteProductionEmail({
              to: recipient.email,
              locale: inviteLocale,
              branding,
              rawToken,
              invitationId,
              appOrigin: origin,
              personalMessage: personalMessage || undefined,
              recipientName: recipient.fullName || undefined,
            });
        const persist = await persistSalesPartnerInviteDelivery(
          supabase as never,
          invitationId,
          nextInviteDeliveryStatusAfterSend(send.ok),
        );
        results.push({
          email: recipient.email,
          persisted: true,
          delivered: send.ok,
          invitation_id: invitationId,
          delivery_status: persist.persisted ? persist.deliveryStatus : "not_sent",
          delivery_persisted: persist.persisted,
          error: send.ok ? persist.reason : send.reason,
          notice: send.ok
            ? persist.persisted
              ? stagingArmed
                ? "invitation_recorded_and_sent_staging"
                : "invitation_recorded_and_sent_production"
              : "invitation_recorded_provider_accepted_delivery_status_pending"
            : persist.persisted
              ? "invitation_recorded_transport_send_failed"
              : "invitation_recorded_transport_send_failed_status_pending",
        });
        continue;
      }

      results.push({
        email: recipient.email,
        persisted: true,
        delivered: false,
        invitation_id: invitationId,
        delivery_status:
          typeof payload.delivery_status === "string" ? payload.delivery_status : "not_sent",
        delivery_persisted: false,
        error: null,
        notice: "invitation_recorded_transport_closed",
      });
    }

    const persistedCount = results.filter((r) => r.persisted).length;
    const deliveredCount = results.filter((r) => r.delivered).length;
    const first = results[0];

    return NextResponse.json({
      ok: persistedCount > 0,
      persisted: persistedCount > 0,
      delivered: deliveredCount > 0 && deliveredCount === persistedCount,
      persisted_count: persistedCount,
      delivered_count: deliveredCount,
      failed_count: results.length - persistedCount,
      invitation_id: first?.invitation_id ?? null,
      results,
      invalid: parsed.invalid,
      duplicates: parsed.duplicates,
      notice:
        persistedCount === 0
          ? first?.error ?? "invite_not_persisted"
          : deliveredCount === persistedCount
            ? first?.notice ?? "invitation_recorded_and_sent_staging"
            : persistedCount < results.length
              ? "invitation_batch_partial"
              : "invitation_recorded_transport_closed",
      program_id: programId,
      active_seller_count: active,
      max_active_sellers: max,
      capacity_band: capacity.band,
      invitations_exceed_remaining: capacity.invitationsExceedRemaining,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "invite_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "seller_invite_failed", access_state, persisted: false, delivered: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
