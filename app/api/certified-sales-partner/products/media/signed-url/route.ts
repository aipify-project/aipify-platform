import { NextResponse } from "next/server";
import { createChannelProductMediaSignedUrl } from "@/lib/product-catalog/product-media-signed-url";
import { requireApprovedCspOperationalApiAccess } from "@/lib/certified-sales-partner/seller-operational-access";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

/**
 * Partner SALE consumer short-lived signed URL for channel=sale registered media.
 * Authz via approved content RPC + partner portal access — no platform admin / no service-role client upload.
 */

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function POST(request: Request) {
  try {
    const gate = await requireApprovedCspOperationalApiAccess();
    if (!gate.ok) return gate.response;

    const supabase = await createClient();
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400, headers: NO_STORE });
    }

    const productKey =
      typeof body.product_key === "string"
        ? body.product_key.trim().toLowerCase()
        : typeof body.productKey === "string"
          ? body.productKey.trim().toLowerCase()
          : "";
    const requestedRaw = typeof body.locale === "string" ? body.locale.trim() : "";
    const locale = requestedRaw
      ? matchCustomerActiveLocale(requestedRaw)
      : matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json({ ok: false, error: "missing_locale_copy" }, { status: 400, headers: NO_STORE });
    }
    const kind =
      typeof body.kind === "string" ? body.kind.trim().toLowerCase() : "";

    if (!productKey || !/^[a-z0-9_-]{1,64}$/.test(productKey)) {
      return NextResponse.json({ ok: false, error: "product_key_invalid" }, { status: 400, headers: NO_STORE });
    }
    if (kind !== "logo" && kind !== "hero") {
      return NextResponse.json({ ok: false, error: "kind_invalid" }, { status: 400, headers: NO_STORE });
    }

    const result = await createChannelProductMediaSignedUrl({
      supabase,
      productKey,
      locale,
      channel: "sale",
      kind,
    });

    if (!result.ok) {
      const status =
        result.reason === "forbidden"
          ? 403
          : result.reason === "not_listed" ||
              result.reason === "content_missing" ||
              result.reason === "path_not_registered"
            ? 404
            : 503;
      return NextResponse.json(
        { ok: false, error: result.reason, detail: result.detail },
        { status, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        url: result.url,
        path: result.path,
        expires_in: result.expiresIn,
        channel: "sale",
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ ok: false, error: "signed_url_failed" }, { status: 500, headers: NO_STORE });
  }
}
