import { NextResponse } from "next/server";
import {
  buildCertificateMeta,
  callCspRpc,
  deriveCspCertificateId,
  failClosedJson,
  isAcademyProductId,
  parsePartnerOverview,
  type CspAcademyProductId,
} from "@/lib/certified-sales-partner";
import {
  resolveCertificateIssuer,
  resolveCertificateIssuerFromCatalog,
} from "@/lib/certified-sales-partner/academy/certificate-issuer";
import { buildCertificatePdfText } from "@/lib/certified-sales-partner/academy/certificate-pdf";
import {
  buildEligibleAcademyCatalog,
  CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC,
} from "@/lib/certified-sales-partner/academy/eligible-academy-catalog";
import { requireCspAcademyApiAccess } from "@/lib/certified-sales-partner/academy/api-access";
import { resolveCertificateRecipientForUser } from "@/lib/certified-sales-partner/academy/resolve-certificate-recipient";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";

const DEFAULT_PRODUCT_KEY: CspAcademyProductId = "kompis_web";
const PRODUCT_KEY_RE = /^[a-z0-9_]{2,32}$/;

function pdfResponse(bytes: Uint8Array, certificateId: string) {
  return new NextResponse(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="aipify-certificate-${certificateId}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

/**
 * Certificate download — `GET /api/certified-sales-partner/academy/certificate[?id=&locale=&product_key=]`.
 *
 * LIVE ISSUE requires a Core certification row: the partner's name, product and pass date come from
 * `csp_get_partner_overview` (certifications[].status = 'passed'), never from the client. The
 * optional `id` must equal the server-derived certificate id. Fails closed (503) when Core is not
 * ready, 403 when the partner has not passed, and blocks when the issuer org number is missing.
 *
 * PREVIEW (`?preview=1&name=…`) exists ONLY outside production for layout testing; it is refused
 * in production and is not a certification.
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
    const requestedId = url.searchParams.get("id");
    const localeParam = url.searchParams.get("locale");
    const locale =
      localeParam && (LOCALES as readonly string[]).includes(localeParam) ? localeParam : DEFAULT_LOCALE;
    const productParam = (url.searchParams.get("product_key") ?? "").trim().toLowerCase();
    const productKey =
      productParam && PRODUCT_KEY_RE.test(productParam) ? productParam : DEFAULT_PRODUCT_KEY;
    const platformProductId: CspAcademyProductId = isAcademyProductId(productKey)
      ? productKey
      : DEFAULT_PRODUCT_KEY;

    if (url.searchParams.get("preview") === "1") {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "preview_not_available" }, { status: 403 });
      }
      const meta = buildCertificateMeta({
        fullName: url.searchParams.get("name") ?? "Preview Partner",
        passedAt: new Date(),
        locale,
        productId: platformProductId,
        derivationSeed: `preview|${user.id}|${productKey}`,
      });
      return pdfResponse(await buildCertificatePdfText(meta), meta.certificateId);
    }

    const overview = await callCspRpc(supabase, "csp_get_partner_overview");
    if (!overview.ready) {
      const closed = failClosedJson(overview);
      return NextResponse.json(closed.body, { status: closed.status });
    }
    const parsed = parsePartnerOverview(overview.data);
    const passed = parsed.certifications.find(
      (c) => c.productKey === productKey && c.status === "passed" && c.passedAt !== null,
    );
    if (!passed || !passed.passedAt || !parsed.partnerId) {
      return NextResponse.json({ error: "certification_not_passed" }, { status: 403 });
    }

    const fullName = await resolveCertificateRecipientForUser({
      supabase,
      user,
      partnerDisplayName: parsed.displayName,
    });
    if (!fullName) {
      return NextResponse.json({ error: "recipient_name_unavailable" }, { status: 503 });
    }

    const certificateId = deriveCspCertificateId(parsed.partnerId, productKey);
    if (requestedId !== null && requestedId !== certificateId) {
      return NextResponse.json({ error: "certificate_not_found" }, { status: 404 });
    }

    let issuer = resolveCertificateIssuer({ productKey });
    if (!issuer) {
      // Company / Studio courses: resolve issuer from eligible catalog (never invent Aipify branding).
      let corePayload: unknown = null;
      try {
        const { data, error } = await supabase.rpc(CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC, {
          p_locale: locale,
        });
        if (!error && data != null) corePayload = data;
      } catch {
        corePayload = null;
      }
      const catalog = buildEligibleAcademyCatalog({
        locale,
        blurbs: { kompis_web: "", kompis_bedrift: "", sales_partner: "" },
        corePayload: corePayload ?? undefined,
      });
      const course = catalog.courses.find((c) => c.productKey === productKey);
      issuer = resolveCertificateIssuerFromCatalog({
        productKey,
        issuer: course?.issuer ?? null,
      });
    }
    if (!issuer) {
      return NextResponse.json({ error: "issuer_unavailable" }, { status: 503 });
    }
    // Throws (fail closed) when the issuer organization number is missing.
    const meta = buildCertificateMeta(
      {
        fullName,
        passedAt: passed.passedAt,
        locale,
        // Labels use platform product ids when known; company tracks keep dynamic issuer branding.
        productId: platformProductId,
        certificateId,
      },
      {
        company: issuer,
        issuerKind: issuer.kind,
        logoAssetName: issuer.logoAssetName,
      },
    );
    return pdfResponse(await buildCertificatePdfText(meta), meta.certificateId);
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (message.startsWith("csp_certificate_blocked")) {
      return NextResponse.json({ error: message }, { status: 503 });
    }
    return NextResponse.json({ error: "certificate_failed" }, { status: 500 });
  }
}
