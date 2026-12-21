import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { CUSTOMER_ACTIVE_LOCALE_ORDER } from "../i18n/customer-active-locale-registry";
import { listPublishedSalesCopyForLocale } from "../certified-sales-partner/sales-materials-catalog";

const center = readFileSync(
  join(process.cwd(), "components/partners-portal/CertifiedSalesPartnerMarketingCenter.tsx"),
  "utf8",
);

test("seller tools open contextual Kompis and show the three sales products", () => {
  assert.match(center, /dispatchOpenKompis\(labels\.askKompis\)/);
  assert.match(center, /"sales_partner"/);
  assert.doesNotMatch(center, /aipify_voice/);
  assert.match(center, /\/api\/global-language-center\/active-locales/);
  assert.doesNotMatch(center, /LOCALES\.filter\(\(l\) => isCspShareLocale\(l\)\)/);
});

test("approved seller sales copy uses Kompis product brands in every active locale", () => {
  for (const locale of CUSTOMER_ACTIVE_LOCALE_ORDER) {
    const web = listPublishedSalesCopyForLocale({ productKey: "kompis_web", locale });
    const bedrift = listPublishedSalesCopyForLocale({ productKey: "kompis_bedrift", locale });
    const sales = listPublishedSalesCopyForLocale({ productKey: "sales_partner", locale });
    assert.ok(web.length > 0, `${locale} web copy`);
    assert.ok(bedrift.length > 0, `${locale} bedrift copy`);
    assert.ok(sales.length > 0, `${locale} sales partner copy`);
    for (const row of [...web, ...bedrift, ...sales]) {
      assert.doesNotMatch(row.text, /Buddy Web|Buddy Business|Growth Partners/);
    }
    assert.match(web[0]!.text, /Kompis Web/);
    assert.match(bedrift[0]!.text, /Kompis Bedrift/);
  }
});

test("seller portal product labels use Kompis brands in every active locale", () => {
  for (const locale of CUSTOMER_ACTIVE_LOCALE_ORDER) {
    const json = JSON.parse(
      readFileSync(join(process.cwd(), "locales", locale, "partnersPortal.json"), "utf8"),
    ) as {
      certifiedSalesPartner?: {
        marketing?: { filterKompisWeb?: string; filterKompisBedrift?: string };
        academyHub?: { kompisWeb?: string; kompisBedrift?: string };
      };
    };
    assert.equal(json.certifiedSalesPartner?.marketing?.filterKompisWeb, "Kompis Web", locale);
    assert.equal(json.certifiedSalesPartner?.marketing?.filterKompisBedrift, "Kompis Bedrift", locale);
    assert.equal(json.certifiedSalesPartner?.academyHub?.kompisWeb, "Kompis Web", locale);
    assert.equal(json.certifiedSalesPartner?.academyHub?.kompisBedrift, "Kompis Bedrift", locale);
  }
});
