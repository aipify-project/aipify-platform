import { NextResponse } from "next/server";
import { buildSupportEligibleProducts } from "@/lib/app-portal/support-requests/eligible-products";
import { loadSubscriptionProductReads } from "@/lib/commercial-packages/load-kompis-product-access";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Eligible support products from the shared entitlement contract (Mine produkter).
 * Never returns the global catalog.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "unauthorized", error_code: "unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }

    const locale = matchCustomerActiveLocale(await getLocale());
    if (!locale) {
      return NextResponse.json(
        { error: "missing_locale_copy", error_code: "missing_locale_copy" },
        { status: 400, headers: NO_STORE },
      );
    }
    const dict = await getCustomerAppDictionaryForSplits(locale, [
      "portalStructure",
      "customerCatalog",
    ]);
    const t = createTranslator(dict);
    const reads = await loadSubscriptionProductReads();
    const products = buildSupportEligibleProducts(reads.access, {
      kompisWeb: t("customerApp.customerCatalog.kompisWebTitle"),
      kompisBedrift: t("customerApp.customerCatalog.kompisBedriftTitle"),
      salesPartner: t("customerApp.portalStructure.navGroups.salesPartner"),
    });

    return NextResponse.json({ products }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { error: "read_failed", error_code: "read_failed" },
      { status: 500, headers: NO_STORE },
    );
  }
}
