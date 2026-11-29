import { NextResponse } from "next/server";
import {
  isSalesPartnerBrandingWritesActivated,
  salesPartnerBrandingCoreStatus,
  validateSalesPartnerWhiteLabel,
} from "@/lib/sales-partner-commercial-product";

export const dynamic = "force-dynamic";

/**
 * Branding read/write for tenant Sales Partner programs.
 * Persistence stays fail-closed until Core YES apply — never claim saved.
 */
export async function GET() {
  const gate = salesPartnerBrandingCoreStatus();
  return NextResponse.json(
    {
      ok: true,
      found: false,
      branding: null,
      ...gate,
    },
    { status: 200 },
  );
}

export async function POST(request: Request) {
  if (!isSalesPartnerBrandingWritesActivated()) {
    const gate = salesPartnerBrandingCoreStatus();
    return NextResponse.json(
      {
        ok: false,
        saved: false,
        error: gate.reason,
        ...gate,
      },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, saved: false, error: "invalid_json" }, { status: 400 });
  }

  const input = (body ?? {}) as Record<string, unknown>;
  const validated = validateSalesPartnerWhiteLabel({
    companyName: String(input.companyName ?? ""),
    programName: String(input.programName ?? ""),
    primaryColor: String(input.primaryColor ?? ""),
    secondaryColor: String(input.secondaryColor ?? ""),
    websiteUrl: input.websiteUrl ? String(input.websiteUrl) : null,
    supportContact: input.supportContact ? String(input.supportContact) : null,
    replyToEmail: input.replyToEmail ? String(input.replyToEmail) : null,
    termsUrl: input.termsUrl ? String(input.termsUrl) : null,
    privacyUrl: input.privacyUrl ? String(input.privacyUrl) : null,
    customFromAllowed: false,
    domainVerified: false,
    programLocales: Array.isArray(input.programLocales)
      ? input.programLocales.map(String)
      : ["en"],
    defaultLocale: String(input.defaultLocale ?? "en"),
    allowRemoveVendorAttribution: false,
    logoMime: input.logoMime ? String(input.logoMime) : null,
    logoByteLength: typeof input.logoByteLength === "number" ? input.logoByteLength : undefined,
  });

  if (!validated.ok) {
    return NextResponse.json(
      { ok: false, saved: false, error: "validation_failed", issues: validated.issues },
      { status: 400 },
    );
  }

  // Writer flag true path is reserved for post-YES Core RPC — still refuse silent invent.
  return NextResponse.json(
    {
      ok: false,
      saved: false,
      error: "branding_writer_not_wired",
      environment: "fail_closed",
    },
    { status: 503 },
  );
}
