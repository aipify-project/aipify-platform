import { NextResponse } from "next/server";
import { createPublicAnonSupabaseClient } from "@/lib/supabase/public-anon";
import {
  PUBLIC_RECRUITMENT_APPLY_ACTIVATED,
  PUBLIC_RECRUITMENT_CORE_RPCS,
} from "@/lib/sales-partner-commercial-product/public-recruitment-core";
import { normalizeRecruitmentSlug } from "@/lib/sales-partner-commercial-product/public-recruitment-page";
import {
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  validateTermsAcceptancePayload,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

/**
 * Public merchant recruitment application — fail-closed until Staging/Production YES.
 * Feature owner: CUSTOMER APP (Agent 2 apply UX + Agent 1 terms gate + Agent 7 consent form).
 * Consent checkbox must never be preselected; Core rejects missing/stale terms.
 * Agent 7 form sends termsVersion + termsLanguage; APP resolves version_id from Core.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      slug?: unknown;
      email?: unknown;
      fullName?: unknown;
      companyName?: unknown;
      honeypot?: unknown;
      idempotencyKey?: unknown;
      termsAccepted?: unknown;
      /** Agent 1 explicit ids (optional). */
      acceptedTermsVersionId?: unknown;
      acceptedTermsVersionNumber?: unknown;
      acceptedTermsLocale?: unknown;
      /** Agent 7 PublicRecruitmentApplyForm fields. */
      termsVersion?: unknown;
      termsLanguage?: unknown;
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

    if (!slug) {
      return NextResponse.json({ ok: false, error: "invalid_slug" }, { status: 400 });
    }
    if (!email || !email.includes("@")) {
      return NextResponse.json({ ok: false, error: "invalid_email" }, { status: 400 });
    }
    if (!fullName) {
      return NextResponse.json({ ok: false, error: "invalid_name" }, { status: 400 });
    }
    if (!termsAccepted) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "consent_required", reason: "consent_required" },
        { status: 400 },
      );
    }

    const consentVersion =
      typeof body?.acceptedTermsVersionNumber === "number" &&
      Number.isInteger(body.acceptedTermsVersionNumber)
        ? body.acceptedTermsVersionNumber
        : typeof body?.termsVersion === "number" && Number.isInteger(body.termsVersion)
          ? body.termsVersion
          : null;
    const consentLocale =
      typeof body?.acceptedTermsLocale === "string" && body.acceptedTermsLocale.trim()
        ? body.acceptedTermsLocale.trim().toLowerCase()
        : typeof body?.termsLanguage === "string" && body.termsLanguage.trim()
          ? body.termsLanguage.trim().toLowerCase()
          : "";

    const consent = validateTermsAcceptancePayload({
      accepted: true,
      termsVersion: consentVersion,
      language: consentLocale || undefined,
    });
    if (!consent.ok) {
      return NextResponse.json(
        { ok: false, persisted: false, reason: consent.reason },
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

    // Resolve authoritative published terms (version_id + hash) from Core — never trust client ids alone.
    const { data: termsData, error: termsError } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getPublishedPublic,
      {
        p_slug: slug,
        p_locale: consent.language,
      },
    );

    if (termsError) {
      return NextResponse.json({
        ok: false,
        persisted: false,
        notice: "seller_commission_terms_public_core_pending",
        error: termsError.message,
      });
    }

    const termsPayload = (termsData ?? {}) as Record<string, unknown>;
    if (termsPayload.ok !== true || typeof termsPayload.version_id !== "string") {
      return NextResponse.json(
        {
          ok: false,
          persisted: false,
          reason: "missing_published_terms",
        },
        { status: 400 },
      );
    }

    const publishedVersionNumber =
      typeof termsPayload.version_number === "number" ? termsPayload.version_number : null;
    if (publishedVersionNumber !== consent.termsVersion) {
      return NextResponse.json(
        { ok: false, persisted: false, reason: "stale_terms_version" },
        { status: 400 },
      );
    }

    const publishedLocale =
      typeof termsPayload.locale === "string"
        ? termsPayload.locale.trim().toLowerCase()
        : consent.language;
    const versionId =
      typeof body?.acceptedTermsVersionId === "string" && body.acceptedTermsVersionId.trim()
        ? body.acceptedTermsVersionId.trim()
        : (termsPayload.version_id as string);

    if (versionId !== termsPayload.version_id) {
      return NextResponse.json(
        { ok: false, persisted: false, reason: "stale_or_invalid_version" },
        { status: 400 },
      );
    }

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
        p_accepted_terms_version_id: versionId,
        p_accepted_terms_version_number: publishedVersionNumber,
        p_accepted_terms_locale: publishedLocale,
      },
    );

    if (error) {
      return NextResponse.json({
        ok: false,
        persisted: false,
        notice: "public_recruitment_apply_core_pending",
        error: error.message,
      });
    }

    const payload = data as {
      ok?: boolean;
      persisted?: boolean;
      reason?: string;
      status?: string;
      application_id?: string;
    } | null;

    return NextResponse.json({
      ok: Boolean(payload?.ok),
      persisted: Boolean(payload?.persisted),
      reason: payload?.reason ?? null,
      status: payload?.status ?? null,
      // Never return private applicant payload beyond opaque id.
      applicationId: payload?.application_id ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "apply_failed";
    return NextResponse.json({ ok: false, error: message, persisted: false }, { status: 500 });
  }
}
