import { NextResponse } from "next/server";
import {
  CSP_SELLER_EXISTS_CODE,
  detectOwnCspPartnerPresence,
  guardGrowthPartnerSignupAgainstCsp,
  isCspSellerExistsPayload,
  PARTNERS_PORTAL_REDIRECT,
} from "@/lib/growth-partner-bridge";
import {
  deliverGpSellerConfirmationEmail,
  notifyGpAdminsOfNewApplication,
  resolveGpSellerEmailLocale,
} from "@/lib/growth-partner-signup/confirmation-email";
import { recordSellerEmailDeliveryEvent } from "@/lib/growth-partner-signup/delivery-history";
import {
  buildSellerApplicationAdminHref,
  recordPlatformSellerApplicationNotification,
} from "@/lib/growth-partner-signup/platform-notification";
import { resolvePublicSellerApplicationReference } from "@/lib/growth-partner-signup/application-reference";
import { sanitizePublicSellerSignupError } from "@/lib/growth-partner-signup/public-signup-errors";
import { resolveGrowthPartnerSignupUser } from "@/lib/growth-partner-signup/resolve-signup-user";
import {
  assertPublicFormSubmission,
  logSuspiciousSubmission,
  recordPublicFormDuplicate,
} from "@/lib/public-forms/bot-protection";
import { createClient } from "@/lib/supabase/server";
import { ensureCanonicalCspPartnerForPublicSeller } from "@/lib/platform/public-seller-canonical-csp";
import { canonicalizeSellerJourneyPath } from "@/lib/growth-partner-signup/canonical-seller-destination";
import { parseSharedSellerOptionalFields } from "@/lib/growth-partner-signup/shared-application-fields";
import { persistOwnPublicSellerOptionalFields } from "@/lib/growth-partner-signup/optional-application-persist";

const GENERIC_SIGNUP_ERROR = "Something went wrong. Please try again.";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitize(value: unknown, max = 500): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

async function resolveApplicationReference(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string | null,
): Promise<string | null> {
  if (!organizationId) return null;
  const { data } = await supabase
    .from("customers")
    .select("customer_number")
    .eq("id", organizationId)
    .maybeSingle();
  const number = data && typeof (data as { customer_number?: unknown }).customer_number === "string"
    ? (data as { customer_number: string }).customer_number.trim()
    : "";
  return number || null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await resolveGrowthPartnerSignupUser(supabase);
    if (!user) {
      console.info("[gp-signup]", { reason: "auth_required", at: new Date().toISOString() });
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = (await request.json()) as Record<string, unknown>;

    const guard = assertPublicFormSubmission(request, body, "growth-partner-signup", {
      deferDuplicate: true,
    });
    if (!guard.ok) {
      if (guard.log) {
        logSuspiciousSubmission(
          "growth-partner-signup",
          guard.log,
          request.headers.get("x-forwarded-for") ?? "unknown",
        );
      }
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }

    // Dual-registration guard (app-layer): CSP identity is authoritative.
    const cspPresence = await detectOwnCspPartnerPresence(supabase);
    if (cspPresence.known) {
      const blocked = guardGrowthPartnerSignupAgainstCsp({ cspPartnerId: cspPresence.partnerId });
      if (blocked.blocked) {
        return NextResponse.json(
          {
            ok: false,
            error: blocked.code,
            code: blocked.code,
            redirect_path: blocked.redirectPath,
            csp_partner_id: cspPresence.partnerId,
          },
          { status: 409 },
        );
      }
    }

    const email = sanitize(body.email, 254)?.toLowerCase();
    if (!email || !EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
    }

    const preferredLocale = resolveGpSellerEmailLocale(
      sanitize(body.preferred_locale, 16) ?? sanitize(body.locale, 16) ?? request.headers.get("accept-language"),
    );

    const payload = {
      full_name: sanitize(body.full_name, 120),
      company_name: sanitize(body.company_name, 200),
      business_registration_number: sanitize(body.business_registration_number, 80) ?? "",
      country: sanitize(body.country, 8),
      address: sanitize(body.address, 500),
      phone_country_code: sanitize(body.phone_country_code, 8) ?? "+47",
      phone_number: sanitize(body.phone_number, 40),
      email,
      registered_business_confirmed: body.registered_business_confirmed === true,
      certification_understood: body.certification_understood === true,
      info_accurate_confirmed: body.info_accurate_confirmed === true,
      terms_accepted: body.terms_accepted === true,
      website: sanitize(body.website, 300),
      market: sanitize(body.market, 120),
      professional_role: sanitize(body.professional_role, 120),
    };

    const optionalFields = parseSharedSellerOptionalFields({
      sales_background: body.sales_background,
      experience: body.experience,
      gender: body.gender,
    });
    if (!optionalFields.ok) {
      return NextResponse.json({ error: optionalFields.error }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("complete_growth_partner_public_signup", {
      p_payload: payload,
    });

    if (error) {
      return NextResponse.json(
        { ok: false, error: sanitizePublicSellerSignupError(error.message, GENERIC_SIGNUP_ERROR) },
        { status: 400 },
      );
    }
    if (isCspSellerExistsPayload(data)) {
      return NextResponse.json(
        {
          ok: false,
          error: CSP_SELLER_EXISTS_CODE,
          code: CSP_SELLER_EXISTS_CODE,
          redirect_path: PARTNERS_PORTAL_REDIRECT,
          ...(data && typeof data === "object" ? (data as Record<string, unknown>) : {}),
        },
        { status: 409 },
      );
    }

    const result = asRecord(data);
    const ok = result.ok === true;
    let optionalFieldsPersisted = false;
    if (ok) {
      recordPublicFormDuplicate("growth-partner-signup", email);
      try {
        await ensureCanonicalCspPartnerForPublicSeller({ supabase, authUserId: user.id });
      } catch {
        // Application persist already succeeded. CSP row ensure stays fail-closed.
      }
      const persistedOptional = await persistOwnPublicSellerOptionalFields(supabase, {
        ...optionalFields.fields,
        website: payload.website,
        market: payload.market,
        professional_role: payload.professional_role,
        preferred_locale: preferredLocale,
      });
      optionalFieldsPersisted = persistedOptional.persisted;
    }
    const organizationId = typeof result.organization_id === "string" ? result.organization_id : null;
    const profileId = typeof result.profile_id === "string" ? result.profile_id : null;
    const customerNumber = await resolveApplicationReference(supabase, organizationId);
    const applicationReference = resolvePublicSellerApplicationReference({
      customerNumber,
      applicationReference:
        typeof result.application_reference === "string" ? result.application_reference : null,
      profileId,
    });

    // Application is already stored — email/notification problems are reported, never failures.
    const sellerAdminHref = buildSellerApplicationAdminHref(applicationReference ?? "");
    const emailDelivery: {
      receipt: string;
      admin: string;
      admin_recipient_count: number;
      admin_source: string;
      provider_id?: string;
      admin_ok: boolean;
      receipt_ok: boolean;
      platform_notification_ok: boolean;
      platform_notification_id?: string;
      history: unknown[];
    } = {
      receipt: "no_email",
      admin: "not_attempted",
      admin_recipient_count: 0,
      admin_source: "none",
      admin_ok: false,
      receipt_ok: false,
      platform_notification_ok: false,
      history: [],
    };

    if (ok && applicationReference) {
      const platformNotify = await recordPlatformSellerApplicationNotification({
        applicationReference,
        profileId,
        displayName: payload.full_name,
        country: payload.country,
      });
      emailDelivery.platform_notification_ok = platformNotify.ok;
      if (platformNotify.ok) {
        emailDelivery.platform_notification_id = platformNotify.notificationId;
        emailDelivery.history.push(
          recordSellerEmailDeliveryEvent({
            kind: "platform_notification",
            status: "recorded",
            idempotencyKey: platformNotify.dedupeKey,
            recipientCount: 1,
          }),
        );
      } else {
        emailDelivery.history.push(
          recordSellerEmailDeliveryEvent({
            kind: "platform_notification",
            status: "failed",
            idempotencyKey: `gp-platform-notif-${applicationReference}`,
            recipientCount: 0,
          }),
        );
      }
    }

    if (ok && user.email) {
      const receiptKey = `gp-application_received-${user.id}-${profileId ?? organizationId ?? "unknown"}`;
      const receipt = await deliverGpSellerConfirmationEmail({
        kind: "application_received",
        to: user.email,
        locale: preferredLocale,
        vars: {
          name: payload.full_name,
          recruitingCompany: "Aipify Group AS",
          applicationReference,
          status: "pending",
        },
        idempotencyKey: receiptKey,
      });
      emailDelivery.receipt = receipt.outcome;
      emailDelivery.receipt_ok = receipt.outcome === "accepted";
      if (receipt.providerId) emailDelivery.provider_id = receipt.providerId;
      emailDelivery.history.push(
        recordSellerEmailDeliveryEvent({
          kind: "application_received",
          status: receipt.outcome,
          idempotencyKey: receiptKey,
          recipientCount: 1,
          providerId: receipt.providerId,
        }),
      );

      if (applicationReference) {
        const adminNotify = await notifyGpAdminsOfNewApplication({
          applicationReference,
          displayName: payload.full_name,
          country: payload.country,
          locale: preferredLocale,
          programKind: "aipify_public",
        });
        // no_recipients / not_configured are NOT successful administrator notification.
        emailDelivery.admin = adminNotify.outcome;
        emailDelivery.admin_recipient_count = adminNotify.recipientCount;
        emailDelivery.admin_source = adminNotify.source;
        emailDelivery.admin_ok = adminNotify.adminOk;
        emailDelivery.history.push(...adminNotify.history);
      }
    }

    const payloadOut: Record<string, unknown> =
      data && typeof data === "object" ? { ...(data as Record<string, unknown>) } : { data };
    if (ok) {
      payloadOut.redirect_path = canonicalizeSellerJourneyPath(
        typeof payloadOut.redirect_path === "string" ? payloadOut.redirect_path : null,
      );
    }

    return NextResponse.json({
      ...payloadOut,
      application_reference: applicationReference,
      customer_number: customerNumber,
      optional_fields_persisted: optionalFieldsPersisted,
      email_delivery: emailDelivery,
      seller_admin_href: sellerAdminHref,
    });
  } catch {
    return NextResponse.json({ ok: false, error: GENERIC_SIGNUP_ERROR }, { status: 500 });
  }
}
