import { NextResponse } from "next/server";
import { requireCspAcademyApiAccess } from "@/lib/certified-sales-partner/academy/api-access";
import { listCallerAcademyCertificates } from "@/lib/certified-sales-partner/academy/caller-certificate";
import { growthPartnerSalesRightsGranted } from "@/lib/growth-partner-operations-center/certification-gate";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { resolveAuthorizedCompanyIssuerIdentity } from "@/lib/certified-sales-partner/academy/company-issuer-identity";
import { academyProductDisplayName, companyCertificateTitle, isAcademyProductId } from "@/lib/certified-sales-partner/academy/product-labels";
import { CSP_CERTIFICATE_VERIFY_PATH_PREFIX } from "@/lib/certified-sales-partner/academy/certificate";
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";

/**
 * Authenticated seller certificate list. Scoped to the session user.
 * Company rows include the issuing company, never Aipify Group AS.
 */
export async function GET(request: Request) {
  try {
    const gate = await requireCspAcademyApiAccess();
    if (!gate.ok) return gate.response;
    const supabase = gate.access.supabase;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const url = new URL(request.url);
    const localeParam = url.searchParams.get("locale");
    const locale =
      localeParam && (LOCALES as readonly string[]).includes(localeParam) ? localeParam : DEFAULT_LOCALE;

    try {
      await supabase.rpc("csp_sync_academy_learner_certification");
    } catch {
      // Sync RPC is absent until the dual-gate pack is applied.
    }

    const listed = await listCallerAcademyCertificates({
      supabase,
      authUserId: user.id,
    });
    if (!listed.partner) {
      return NextResponse.json({ certificates: [] });
    }

    let certificationStatus: string | null = null;
    try {
      const admin = createServiceRoleClient();
      const { data: profile } = await admin
        .from("growth_partner_app_profiles")
        .select("partner_status, certification_status")
        .eq("auth_user_id", user.id)
        .maybeSingle();
      if (typeof profile?.certification_status === "string") {
        certificationStatus = profile.certification_status;
      }
    } catch {
      certificationStatus = null;
    }
    const salesRightsGranted = growthPartnerSalesRightsGranted(
      listed.partner.status,
      certificationStatus,
    );

    const certificates = [];
    for (const row of listed.certificates) {
      let issuerKind: "platform" | "company" = row.issuerKind;
      let issuerName = "";
      let title = row.courseTitle ?? row.productKey;
      if (isAcademyProductId(row.productKey)) {
        issuerKind = "platform";
        issuerName = COMPANY_CONFIG.legalCompanyName;
        title = academyProductDisplayName(row.productKey, locale);
      } else if (row.issuerOrganizationId) {
        const identity = await resolveAuthorizedCompanyIssuerIdentity(row.issuerOrganizationId);
        if (!identity?.complete) continue;
        issuerKind = "company";
        issuerName = identity.legalName;
        title = row.courseTitle?.trim() || row.productKey;
      } else {
        continue;
      }
      certificates.push({
        productKey: row.productKey,
        status: "passed",
        score: row.score,
        passedAt: row.passedAt,
        title,
        productLabel:
          issuerKind === "company"
            ? companyCertificateTitle(title, issuerName, locale)
            : title,
        issuerKind,
        issuerName,
        certificateId: row.certificateId,
        verifyPath: `${CSP_CERTIFICATE_VERIFY_PATH_PREFIX}${row.certificateId}`,
        downloadPath: `/api/certified-sales-partner/academy/certificate?locale=${encodeURIComponent(locale)}&product_key=${encodeURIComponent(row.productKey)}`,
      });
    }

    return NextResponse.json(
      {
        partnerId: listed.partner.partnerId,
        partnerStatus: listed.partner.status,
        certificationStatus,
        partnerActive: ["approved", "active", "certified"].includes(listed.partner.status),
        salesRightsGranted,
        displayName: listed.partner.displayName,
        certificates,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "certificates_unavailable" }, { status: 503 });
  }
}
