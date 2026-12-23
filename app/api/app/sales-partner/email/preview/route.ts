import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";
import {
  defaultSalesPartnerWhiteLabel,
  listSalesPartnerEmailLibrary,
  prepareSalesPartnerEmailDispatch,
  salesPartnerEmailSendGates,
} from "@/lib/sales-partner-commercial-product";

export const dynamic = "force-dynamic";

/**
 * Preview Sales Partner system email — never sends.
 * Uses default branding until Core branding writers YES.
 */
export async function POST(request: Request) {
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
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const body = (await request.json().catch(() => ({}))) as {
      templateKey?: string;
      locale?: string;
      variables?: Record<string, string>;
      ctaHref?: string | null;
    };

    const templateKey = typeof body.templateKey === "string" ? body.templateKey.trim() : "";
    if (!templateKey) {
      return NextResponse.json({ ok: false, reason: "unknown_template" }, { status: 400 });
    }

    const evidence =
      templateKey === "commission_paid"
        ? {
            kind: "settlement" as const,
            settlementId: "preview-settlement",
            confirmedPaidAt: new Date(0).toISOString(),
          }
        : templateKey === "invoice_receipt"
          ? { kind: "billing" as const, invoiceId: "preview-invoice", source: "agent1_sor" as const }
          : templateKey === "sales_partner_subscription_welcome"
            ? {
                kind: "license" as const,
                entitlementActiveAt: new Date(0).toISOString(),
              }
            : ({ kind: "preview" as const });

    const requestedRaw = typeof body.locale === "string" ? body.locale.trim() : "";
    const locale = requestedRaw
      ? matchCustomerActiveLocale(requestedRaw)
      : matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json({ ok: false, reason: "missing_locale_copy" }, { status: 400 });
    }

    const prepared = prepareSalesPartnerEmailDispatch({
      templateKey,
      locale,
      branding: defaultSalesPartnerWhiteLabel(),
      recipientHash: "preview",
      organizationIdHash: (access.context.organization_id ?? "unknown").slice(0, 32),
      programKey: "tenant_commercial",
      eventId: "preview",
      entityId: "preview",
      variables: body.variables,
      ctaHref: body.ctaHref ?? "/app/sales-partner",
      evidence,
    });

    if (!prepared.ok) {
      return NextResponse.json({ ok: false, reason: prepared.reason }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      mode: prepared.mode,
      deliveryStatus: prepared.deliveryStatus,
      idempotencyKey: prepared.idempotencyKey,
      subject: prepared.rendered.subject,
      html: prepared.rendered.html,
      plainText: prepared.rendered.plainText,
      template: {
        key: prepared.template.key,
        category: prepared.template.category,
        audience: prepared.template.audience,
        required: prepared.template.required,
        status: prepared.template.status,
      },
      librarySize: listSalesPartnerEmailLibrary().length,
      gates: salesPartnerEmailSendGates(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to preview email";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    console.error("[sales-partner/email/preview]", message);
    return NextResponse.json(
      { error: "email_preview_failed", access_state },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
