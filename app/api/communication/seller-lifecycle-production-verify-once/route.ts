/**
 * Production one-shot: public seller lifecycle emails via deliverGpSellerConfirmationEmail
 * (shared CSP/Resend onboarding transport). Window:
 * SELLER_LIFECYCLE_PRODUCTION_VERIFY_HTTP=true (delete after one successful run).
 * Does not create organizations, auth users, or mutate seller status.
 */
import { NextResponse } from "next/server";
import {
  deliverGpSellerConfirmationEmail,
  notifyGpAdminsOfNewApplication,
  type GpSellerEmailKind,
} from "@/lib/growth-partner-signup/confirmation-email";
import { isCspOnboardingEmailConfigured } from "@/lib/certified-sales-partner/onboarding-email";

export const runtime = "nodejs";
export const maxDuration = 60;

const TO = "svein@bedriftsystem.no";
const OWNER_TOKEN = `YES_SELLER_LIFECYCLE_PRODUCTION_VERIFY:${TO}`;
const REF = "SEL-PROD-VERIFY-1";

function httpWindowOpen(): boolean {
  return (
    process.env.SELLER_LIFECYCLE_PRODUCTION_VERIFY_HTTP?.trim().toLowerCase() ===
    "true"
  );
}

function isProductionRuntime(): boolean {
  return process.env.VERCEL_ENV === "production";
}

const APPLICANT_KINDS: readonly GpSellerEmailKind[] = [
  "application_received",
  "application_approved",
  "application_rejected",
  "welcome_seller",
  "academy_onboarding",
];

export async function POST(request: Request) {
  if (!httpWindowOpen()) {
    return NextResponse.json({ ok: false, reason: "http_window_closed" }, { status: 403 });
  }
  if (!isProductionRuntime()) {
    return NextResponse.json({ ok: false, reason: "production_only" }, { status: 403 });
  }
  if (!isCspOnboardingEmailConfigured()) {
    return NextResponse.json({ ok: false, reason: "resend_not_configured" }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (
    body?.confirm !== true ||
    body?.ownerToken !== OWNER_TOKEN ||
    (typeof body?.to === "string" && body.to.trim().toLowerCase() !== TO)
  ) {
    return NextResponse.json({ ok: false, reason: "owner_confirm_required" }, { status: 403 });
  }

  const locale = typeof body?.locale === "string" ? body.locale : "en";
  const results: Array<{
    kind: string;
    outcome: string;
    providerId?: string;
    recipientCount?: number;
    adminOk?: boolean;
  }> = [];

  for (const kind of APPLICANT_KINDS) {
    const { outcome, providerId } = await deliverGpSellerConfirmationEmail({
      kind,
      to: TO,
      locale,
      vars: {
        name: "Production Seller Verify",
        recruitingCompany: "Aipify Group AS",
        applicationReference: REF,
        status:
          kind === "application_approved"
            ? "approved"
            : kind === "application_rejected"
              ? "rejected"
              : "pending",
        reason: kind === "application_rejected" ? "Production verify rejection template only." : null,
      },
      // Unique keys per run window so retries after rate-limit fixes are not blocked by Resend idempotency.
      idempotencyKey: `gp-prod-verify-${kind}-${Date.now().toString(36)}`,
    });
    results.push({ kind, outcome, ...(providerId ? { providerId } : {}) });
  }

  const admin = await notifyGpAdminsOfNewApplication({
    applicationReference: REF,
    displayName: "Production Seller Verify",
    country: "NO",
    locale,
    programKind: "aipify_public",
  });
  results.push({
    kind: "admin_new_application",
    outcome: admin.outcome,
    recipientCount: admin.recipientCount,
    adminOk: admin.adminOk,
  });

  const allAccepted = results.every((r) => {
    if (r.kind === "admin_new_application") return r.adminOk === true;
    return r.outcome === "accepted";
  });

  return NextResponse.json(
    {
      ok: allAccepted,
      to: TO,
      applicationReference: REF,
      results,
      note: "Provider accepted ≠ inbox receipt. Close SELLER_LIFECYCLE_PRODUCTION_VERIFY_HTTP after this run.",
    },
    { status: allAccepted ? 200 : 502, headers: { "Cache-Control": "no-store" } },
  );
}
