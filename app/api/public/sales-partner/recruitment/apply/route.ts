import { NextResponse } from "next/server";
import { createPublicAnonSupabaseClient } from "@/lib/supabase/public-anon";
import {
  loadPublishedRecruitmentPageFromCore,
  PUBLIC_RECRUITMENT_APPLY_ACTIVATED,
  PUBLIC_RECRUITMENT_CORE_RPCS,
} from "@/lib/sales-partner-commercial-product/public-recruitment-core";
import { deliverGpSellerConfirmationEmail } from "@/lib/growth-partner-signup/confirmation-email";
import { normalizeRecruitmentSlug } from "@/lib/sales-partner-commercial-product/public-recruitment-page";
import { parseSharedSellerOptionalFields } from "@/lib/growth-partner-signup/shared-application-fields";

/**
 * Public merchant recruitment application — fail-closed until Staging/Production YES.
 * Feature owner: CUSTOMER APP (Agent 2 apply UX + Agent 1 terms gate).
 * Consent checkbox must never be preselected; Core rejects missing/stale terms.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      slug?: unknown;
      email?: unknown;
      fullName?: unknown;
      companyName?: unknown;
      phone?: unknown;
      country?: unknown;
      address?: unknown;
      website?: unknown;
      salesBackground?: unknown;
      gender?: unknown;
      honeypot?: unknown;
      idempotencyKey?: unknown;
      termsAccepted?: unknown;
      acceptedTermsVersionId?: unknown;
      acceptedTermsVersionNumber?: unknown;
      acceptedTermsLocale?: unknown;
    } | null;

    const slug = normalizeRecruitmentSlug(
      typeof body?.slug === "string" ? body.slug : "",
    );
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
    const companyName =
      typeof body?.companyName === "string" ? body.companyName.trim() : "";
    const honeypot = typeof body?.honeypot === "string" ? body.honeypot : "";
    const idempotencyKey =
      typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : crypto.randomUUID();
    const termsAccepted = body?.termsAccepted === true;
    const acceptedTermsVersionId =
      typeof body?.acceptedTermsVersionId === "string"
        ? body.acceptedTermsVersionId.trim()
        : "";
    const acceptedTermsVersionNumber =
      typeof body?.acceptedTermsVersionNumber === "number" &&
      Number.isInteger(body.acceptedTermsVersionNumber)
        ? body.acceptedTermsVersionNumber
        : null;
    const acceptedTermsLocale =
      typeof body?.acceptedTermsLocale === "string"
        ? body.acceptedTermsLocale.trim().toLowerCase()
        : "";

    if (!slug) {
      return NextResponse.json({ ok: false, error: "invalid_slug" }, { status: 400 });
    }
    if (!email || !email.includes("@")) {
      return NextResponse.json({ ok: false, error: "invalid_email" }, { status: 400 });
    }
    if (!fullName) {
      return NextResponse.json({ ok: false, error: "invalid_name" }, { status: 400 });
    }
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const country = typeof body?.country === "string" ? body.country.trim() : "";
    const address = typeof body?.address === "string" ? body.address.trim() : "";
    if (!phone || !country || !address) {
      return NextResponse.json({ ok: false, persisted: false, error: "invalid_contact" }, { status: 400 });
    }
    const optionalFields = parseSharedSellerOptionalFields({
      sales_background: body?.salesBackground,
      gender: body?.gender,
    });
    if (!optionalFields.ok) {
      return NextResponse.json({ ok: false, persisted: false, error: optionalFields.error }, { status: 400 });
    }
    if (!termsAccepted) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "consent_required" },
        { status: 400 },
      );
    }
    // Content hash is Core-authoritative — never trust client hash for persistence.
    if (
      !acceptedTermsVersionId ||
      acceptedTermsVersionNumber == null ||
      !acceptedTermsLocale
    ) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "stale_or_invalid_version" },
        { status: 400 },
      );
    }

    if (!PUBLIC_RECRUITMENT_APPLY_ACTIVATED) {
      return NextResponse.json({
        ok: false,
        persisted: false,
        notice: "public_recruitment_apply_not_activated",
      });
    }

    const supabase = createPublicAnonSupabaseClient();
    const { data, error } = await supabase.rpc(
      PUBLIC_RECRUITMENT_CORE_RPCS.submitApplication,
      {
        p_slug: slug,
        p_applicant_email: email,
        p_full_name: fullName,
        p_company_name: companyName || null,
        p_honeypot: honeypot,
        p_idempotency_key: idempotencyKey,
        p_terms_accepted: true,
        p_accepted_terms_version_id: acceptedTermsVersionId,
        p_accepted_terms_version_number: acceptedTermsVersionNumber,
        p_accepted_terms_locale: acceptedTermsLocale,
      },
    );

    if (error) {
      return NextResponse.json({
        ok: false,
        persisted: false,
        notice: "public_recruitment_apply_core_pending",
      });
    }

    const payload = data as {
      ok?: boolean;
      persisted?: boolean;
      reason?: string;
      status?: string;
      application_id?: string;
    } | null;

    let optionalFieldsPersisted = false;
    if (payload?.ok && payload.persisted && payload.application_id) {
      const website = typeof body?.website === "string" ? body.website.trim().slice(0, 300) : "";
      const persistedOptional = await supabase.rpc(
        "persist_public_merchant_seller_optional_application_fields",
        {
          p_application_id: payload.application_id,
          p_idempotency_key: idempotencyKey,
          p_applicant_email: email,
          p_phone_number: phone.slice(0, 40) || null,
          p_country: country.slice(0, 8) || null,
          p_address: address.slice(0, 500) || null,
          p_website: website || null,
          p_sales_background: optionalFields.fields.sales_background,
          p_gender: optionalFields.fields.gender,
          p_slug: slug,
        },
      );
      optionalFieldsPersisted = Boolean(
        persistedOptional.data &&
          typeof persistedOptional.data === "object" &&
          (persistedOptional.data as { persisted?: boolean }).persisted === true,
      );
    }

    let receiptOutcome = "not_attempted";
    if (payload?.ok && payload.persisted) {
      const landing = await loadPublishedRecruitmentPageFromCore(slug);
      const recruitingCompany =
        landing.ok && landing.page.companyDisplayName
          ? landing.page.companyDisplayName
          : landing.ok && landing.page.programDisplayName
            ? landing.page.programDisplayName
            : "Sales Partner program";
      const receipt = await deliverGpSellerConfirmationEmail({
        kind: "application_received",
        to: email,
        locale: acceptedTermsLocale,
        vars: {
          name: fullName,
          recruitingCompany,
          applicationReference: null,
          status: "pending",
        },
        idempotencyKey: `merchant-application-received-${idempotencyKey}`,
      });
      receiptOutcome = receipt.outcome;
    }

    return NextResponse.json({
      ok: Boolean(payload?.ok),
      persisted: Boolean(payload?.persisted),
      reason: payload?.reason ?? null,
      status: payload?.status ?? null,
      // Never return private applicant payload beyond opaque id.
      applicationId: payload?.application_id ?? null,
      optional_fields_persisted: optionalFieldsPersisted,
      email_delivery: { receipt: receiptOutcome },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "apply_failed";
    return NextResponse.json({ ok: false, error: message, persisted: false }, { status: 500 });
  }
}
