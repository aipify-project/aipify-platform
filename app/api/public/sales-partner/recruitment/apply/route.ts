import { NextResponse } from "next/server";
import { createPublicAnonSupabaseClient } from "@/lib/supabase/public-anon";
import {
  PUBLIC_RECRUITMENT_APPLY_ACTIVATED,
  PUBLIC_RECRUITMENT_CORE_RPCS,
} from "@/lib/sales-partner-commercial-product/public-recruitment-core";
import { normalizeRecruitmentSlug } from "@/lib/sales-partner-commercial-product/public-recruitment-page";
import { normalizeTermsLocale } from "@/lib/sales-partner-commercial-product/seller-commission-terms";

/**
 * Public merchant recruitment application — fail-closed until Staging/Production YES.
 * Feature owner: CUSTOMER APP (Agent 2 apply UX + Agent 1 terms gate + Agent 7 consent UX).
 * Consent checkbox must never be preselected; Core rejects missing/stale terms.
 * Content hash is Core-authoritative — never trust a client hash for persistence.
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
    const acceptedTermsLocale = normalizeTermsLocale(
      typeof body?.acceptedTermsLocale === "string" ? body.acceptedTermsLocale : null,
    );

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
        { ok: false, persisted: false, reason: "consent_required" },
        { status: 400 },
      );
    }
    if (
      !acceptedTermsVersionId ||
      acceptedTermsVersionNumber == null ||
      !acceptedTermsLocale
    ) {
      return NextResponse.json(
        { ok: false, persisted: false, reason: "stale_or_invalid_version" },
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
      applicationId: payload?.application_id ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "apply_failed";
    return NextResponse.json({ ok: false, error: message, persisted: false }, { status: 500 });
  }
}
