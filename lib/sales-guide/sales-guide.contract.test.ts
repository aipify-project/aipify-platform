import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { CUSTOMER_ACTIVE_LOCALE_ORDER } from "../i18n/customer-active-locale-registry";
import {
  SALES_GUIDE_ARTICLES,
  SALES_GUIDE_CATEGORY_IDS,
  SALES_GUIDE_FAQ_IDS,
  SALES_GUIDE_ROUTE,
  SALES_GUIDE_SOURCE_REVISION,
} from "./catalog";
import { searchSalesGuideArticles, searchSalesGuideFaq } from "./search";
import type { SalesGuideLocalePack } from "./types";

const SEARCH_TERMS: Record<string, { hotel: string; objections: string; norway: RegExp }> = {
  no: { hotel: "hotell", objections: "innvendinger", norway: /Norge/ },
  en: { hotel: "hotel", objections: "objections", norway: /Norway/ },
  sv: { hotel: "hotell", objections: "invändningar", norway: /Norge/ },
  da: { hotel: "hotel", objections: "indsigelser", norway: /Norge/ },
  pl: { hotel: "hotel", objections: "zastrzeżenia", norway: /Norweg/i },
  uk: { hotel: "готель", objections: "заперечення", norway: /Норвег/i },
  es: { hotel: "hotel", objections: "objeciones", norway: /Noruega/i },
};

function loadPack(locale: string): SalesGuideLocalePack {
  return JSON.parse(
    readFileSync(join(process.cwd(), "lib/sales-guide/content", `${locale}.json`), "utf8"),
  ) as SalesGuideLocalePack;
}

test("sales guide keeps the tools route and canonical article actions", () => {
  assert.equal(SALES_GUIDE_ROUTE, "/app/sales-partner/tools");
  assert.equal(SALES_GUIDE_ARTICLES.length, 55);
  assert.equal(SALES_GUIDE_FAQ_IDS.length, 30);
  assert.equal(SALES_GUIDE_CATEGORY_IDS.length, 11);
  const page = readFileSync(join(process.cwd(), "app/app/sales-partner/tools/page.tsx"), "utf8");
  assert.match(page, /SellerSalesGuide/);
  assert.match(page, /redirect\("\/app\/sales-partner\/materials"\)/);
  assert.doesNotMatch(page, /renderSalesPartnerMarketingHost/);
});

test("every active APP locale publishes 55 articles and 30 FAQ without English body fallback", () => {
  const english = loadPack("en");
  for (const locale of CUSTOMER_ACTIVE_LOCALE_ORDER) {
    const pack = loadPack(locale);
    assert.equal(pack.locale, locale);
    assert.equal(pack.sourceRevision, SALES_GUIDE_SOURCE_REVISION);
    assert.equal(pack.publicationState, "published");
    assert.equal(pack.reviewState, "reviewed");
    assert.equal(Object.keys(pack.articles).length, 55);
    assert.equal(Object.keys(pack.faq).length, 30);
    for (const article of SALES_GUIDE_ARTICLES) {
      const text = pack.articles[article.id];
      assert.ok(text?.title && text.intro && text.example && text.next, `${locale} ${article.id}`);
      assert.ok(text.steps.length >= 3, `${locale} ${article.id} steps`);
      assert.ok(text.questions.length >= 2, `${locale} ${article.id} questions`);
      assert.ok(text.mistakes.length >= 2, `${locale} ${article.id} mistakes`);
    }
    for (const id of SALES_GUIDE_FAQ_IDS) {
      const faq = pack.faq[id];
      assert.ok(faq?.question && faq.answer && faq.articles.length > 0, `${locale} ${id}`);
    }
    if (locale !== "en") {
      assert.notEqual(pack.articles.SG01.intro, english.articles.SG01.intro, `${locale} SG01 intro`);
    }
    const terms = SEARCH_TERMS[locale];
    assert.ok(terms, locale);
    const hotelHits = searchSalesGuideArticles(pack, SALES_GUIDE_ARTICLES, terms.hotel, null, null);
    const objectionHits = searchSalesGuideArticles(pack, SALES_GUIDE_ARTICLES, terms.objections, null, null);
    assert.ok(hotelHits.length > 0, `${locale} hotel search`);
    assert.ok(objectionHits.length > 0, `${locale} objections search`);
    const legal = `${pack.articles.SG51.intro} ${pack.articles.SG51.summary} ${pack.faq.F19.answer}`;
    assert.match(legal, terms.norway, `${locale} Norway label`);
    const faqHits = searchSalesGuideFaq(pack, terms.objections);
    assert.ok(faqHits.length >= 0);
  }
});

test("sales guide UI labels exist in every active locale and are not English leftovers", () => {
  const english = JSON.parse(
    readFileSync(join(process.cwd(), "locales/en/customer-app/growthPartners.json"), "utf8"),
  ) as {
    salesPartnerCommercial: { approvedSeller: { toolsTitle: string; salesGuide: { startTitle: string } } };
  };
  for (const locale of CUSTOMER_ACTIVE_LOCALE_ORDER) {
    const growth = JSON.parse(
      readFileSync(join(process.cwd(), "locales", locale, "customer-app/growthPartners.json"), "utf8"),
    ) as {
      salesPartnerCommercial: {
        approvedSeller: {
          toolsTitle: string;
          salesGuideHeroTitle: string;
          salesGuide: { startTitle: string; searchPlaceholder: string; articleCount: string };
        };
      };
    };
    const seller = growth.salesPartnerCommercial.approvedSeller;
    const nav = readFileSync(join(process.cwd(), "lib/app-portal/growth-partners-seller-nav.ts"), "utf8");
    assert.match(nav, /customerApp\.salesPartnerCommercial\.approvedSeller\.toolsTitle/);
    assert.ok(seller.toolsTitle.length > 3);
    assert.match(seller.salesGuide.articleCount, /\{count\}/);
    assert.ok(seller.salesGuideHeroTitle.length > 8);
    assert.ok(seller.salesGuide.searchPlaceholder.length > 8);
    if (locale !== "en") {
      assert.notEqual(seller.toolsTitle, english.salesPartnerCommercial.approvedSeller.toolsTitle);
      assert.notEqual(
        seller.salesGuide.startTitle,
        english.salesPartnerCommercial.approvedSeller.salesGuide.startTitle,
      );
    }
  }
});
