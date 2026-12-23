import { NextResponse } from "next/server";
import {
  buildCertificateMeta,
  isAcademyProductId,
} from "@/lib/certified-sales-partner";
import { resolveCertificateIssuer } from "@/lib/certified-sales-partner/academy/certificate-issuer";
import { buildCertificatePdfText } from "@/lib/certified-sales-partner/academy/certificate-pdf";
import { requireCspAcademyCertificateAccess } from "@/lib/certified-sales-partner/academy/api-access";
import { resolveCertificateRecipientForUser } from "@/lib/certified-sales-partner/academy/resolve-certificate-recipient";
import {
  isAcademyCertificateProductKey,
  isCompanyAcademyProductKey,
} from "@/lib/certified-sales-partner/academy/product-key";
import { loadCallerPassedCertificate } from "@/lib/certified-sales-partner/academy/caller-certificate";
import { resolveAuthorizedCompanyIssuerIdentity } from "@/lib/certified-sales-partner/academy/company-issuer-identity";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";

function pdfResponse(bytes: Uint8Array, certificateId: string, company: boolean) {
  const filename = company
    ? `certificate-${certificateId}.pdf`
    : `aipify-certificate-${certificateId}.pdf`;
  return new NextResponse(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

/**
 * Certificate download — `GET /api/certified-sales-partner/academy/certificate[?id=&locale=&product_key=]`.
 *
 * LIVE ISSUE requires a Core certification row owned by the authenticated seller.
 * Company tracks never fall back to Aipify branding or the Kompis Web product key.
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
    const requestedId = url.searchParams.get("id");
    const localeParam = url.searchParams.get("locale");
    // Core does not yet persist exam locale on attempts or sessions. Do not invent
    // a historical locale. APP locale remains the download fallback until a snapshot exists.
    const locale =
      localeParam && (LOCALES as readonly string[]).includes(localeParam) ? localeParam : DEFAULT_LOCALE;
    const productParam = (url.searchParams.get("product_key") ?? "").trim().toLowerCase();
    const productKey = productParam || "kompis_web";
    if (!isAcademyCertificateProductKey(productKey)) {
      return NextResponse.json({ error: "invalid_product_key" }, { status: 400 });
    }
    const companyTrack = isCompanyAcademyProductKey(productKey);

    if (url.searchParams.get("preview") === "1") {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "preview_not_available" }, { status: 403 });
      }
      if (companyTrack) {
        return NextResponse.json({ error: "preview_not_available" }, { status: 403 });
      }
      const meta = buildCertificateMeta({
        fullName: url.searchParams.get("name") ?? "Preview Partner",
        passedAt: new Date(),
        locale,
        productId: isAcademyProductId(productKey) ? productKey : "kompis_web",
        derivationSeed: `preview|${user.id}|${productKey}`,
      });
      return pdfResponse(await buildCertificatePdfText(meta), meta.certificateId, false);
    }

    const passed = await loadCallerPassedCertificate({
      supabase,
      authUserId: user.id,
      productKey,
      locale,
    });
    if (!passed) {
      return NextResponse.json({ error: "certification_not_passed" }, { status: 403 });
    }

    const fullName = await resolveCertificateRecipientForUser({
      supabase,
      user,
      partnerDisplayName: passed.partnerDisplayName,
    });
    if (!fullName) {
      return NextResponse.json({ error: "recipient_name_unavailable" }, { status: 503 });
    }

    if (requestedId !== null && requestedId !== passed.certificateId) {
      return NextResponse.json({ error: "certificate_not_found" }, { status: 404 });
    }

    let issuer = resolveCertificateIssuer({ productKey });
    let productName: string | null = passed.courseTitle;
    if (!issuer) {
      if (!passed.issuerOrganizationId) {
        return NextResponse.json({ error: "issuer_unavailable" }, { status: 503 });
      }
      const identity = await resolveAuthorizedCompanyIssuerIdentity(passed.issuerOrganizationId);
      issuer = resolveCertificateIssuer({
        productKey,
        companyIssuer: identity
          ? {
              legalCompanyName: identity.legalName,
              organizationNumber: identity.organizationNumber ?? "",
              country: identity.country ?? "",
            }
          : null,
        companyLogoUrl: identity?.logoUrl ?? null,
      });
      productName = passed.courseTitle;
    }
    if (!issuer) {
      return NextResponse.json({ error: "issuer_unavailable" }, { status: 503 });
    }
    const meta = buildCertificateMeta(
      {
        fullName,
        passedAt: passed.passedAt,
        locale,
        productId: productKey,
        certificateId: passed.certificateId,
      },
      {
        company: issuer,
        issuerKind: issuer.kind,
        logoAssetName: issuer.logoAssetName,
        logoUrl: issuer.logoUrl,
        productName,
      },
    );
    return pdfResponse(await buildCertificatePdfText(meta), meta.certificateId, companyTrack);
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (message.startsWith("csp_certificate_blocked")) {
      return NextResponse.json({ error: "certificate_blocked" }, { status: 503 });
    }
    return NextResponse.json({ error: "certificate_failed" }, { status: 500 });
  }
}
