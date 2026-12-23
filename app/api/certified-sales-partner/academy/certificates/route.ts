import { NextResponse } from "next/server";
import { requireCspAcademyCertificateAccess } from "@/lib/certified-sales-partner/academy/api-access";
import { listCallerAcademyCertificates } from "@/lib/certified-sales-partner/academy/caller-certificate";
import { certifiedSellerSignaturePartnerActive } from "@/lib/certified-sales-partner/certified-seller-badge-gate";
import { isCspPublicSellingStatus } from "@/lib/certified-sales-partner/public-csp-referral-status";
import { growthPartnerProductCertificationAllowsSale } from "@/lib/growth-partner-attribution/product-certification";
import { growthPartnerSalesRightsGranted } from "@/lib/growth-partner-operations-center/certification-gate";
import { publicSellerCertificationComplete } from "@/lib/platform/public-seller-application-review";
import {
  loadPublicSellerProductSaleState,
  preparePublicSellerSalesJourney,
} from "@/lib/platform/public-seller-canonical-csp";
import { resolveAuthorizedCompanyIssuerIdentity } from "@/lib/certified-sales-partner/academy/company-issuer-identity";
import { academyCourseDisplayTitle, companyCertificateTitle, isAcademyProductId } from "@/lib/certified-sales-partner/academy/product-labels";
import { CSP_CERTIFICATE_VERIFY_PATH_PREFIX } from "@/lib/certified-sales-partner/academy/certificate";
import { loadCallerCertificatePassRequirements } from "@/lib/certified-sales-partner/academy/pass-requirement-load";
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";

/**
 * Authenticated seller certificate list. Scoped to the session user.
 * Company rows include the issuing company, never Aipify Group AS.
 */
export async function GET(request: Request) {
  try {
    const gate = await requireCspAcademyCertificateAccess();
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
      await preparePublicSellerSalesJourney({ supabase, authUserId: user.id });
    } catch {
      return NextResponse.json({ error: "certificates_unavailable", certificates: [] }, { status: 503 });
    }

    const listed = await listCallerAcademyCertificates({
      supabase,
      authUserId: user.id,
    });
    if (!listed.partner) {
      return NextResponse.json({ certificates: [] });
    }

    const sale = await loadPublicSellerProductSaleState(user.id);
    const partnerStatus = sale.profile?.partnerStatus ?? listed.partner.status;
    let certificationStatus = sale.profile?.certificationStatus ?? null;
    if (
      sale.profile &&
      !publicSellerCertificationComplete(certificationStatus) &&
      (sale.learnerCertificationPassed || sale.productCertificationPassed)
    ) {
      certificationStatus = "passed";
    }

    const passRequirements = await loadCallerCertificatePassRequirements({
      authUserId: user.id,
      partnerId: listed.partner.partnerId,
      productKeys: listed.certificates.map((row) => row.productKey),
    });

    const certificates = [];
    let anyProductSaleOpen = false;
    for (const row of listed.certificates) {
      let issuerKind: "platform" | "company" = row.issuerKind;
      let issuerName = "";
      let title = row.courseTitle ?? row.productKey;
      if (isAcademyProductId(row.productKey)) {
        issuerKind = "platform";
        issuerName = COMPANY_CONFIG.legalCompanyName;
        title = academyCourseDisplayTitle(row.productKey, locale);
      } else if (row.issuerOrganizationId) {
        const identity = await resolveAuthorizedCompanyIssuerIdentity(row.issuerOrganizationId);
        if (!identity?.complete) continue;
        issuerKind = "company";
        issuerName = identity.legalName;
        title = row.courseTitle?.trim() || row.productKey;
      } else {
        continue;
      }
      const productSalesRightsGranted =
        issuerKind !== "platform"
          ? false
          : sale.profile
            ? await growthPartnerProductCertificationAllowsSale(sale.profile.profileId, row.productKey)
            : isCspPublicSellingStatus(sale.cspStatus ?? listed.partner.status) &&
              sale.passedProductKeys.includes(row.productKey);
      if (productSalesRightsGranted) anyProductSaleOpen = true;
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
        productSalesRightsGranted,
        passRequirement: passRequirements[row.productKey] ?? null,
      });
    }

    const salesRightsGranted = sale.profile
      ? anyProductSaleOpen
      : anyProductSaleOpen ||
        growthPartnerSalesRightsGranted(listed.partner.status, certificationStatus);

    return NextResponse.json(
      {
        partnerId: listed.partner.partnerId,
        partnerStatus,
        certificationStatus,
        partnerActive: certifiedSellerSignaturePartnerActive({
          cspStatus: sale.cspStatus,
          growthStatus: partnerStatus,
        }),
        learnerCertificationPassed: sale.learnerCertificationPassed,
        productCertificationPassed: sale.productCertificationPassed,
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
