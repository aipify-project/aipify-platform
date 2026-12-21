import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  listActiveLocaleIds,
  mergeLocaleRegistryOptions,
  metadataLocalesFromActiveLocaleRpc,
} from "./active-locale-catalog";
import { assertLocaleAllowedForFaq, listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";

test("activated metadata language appears in the GLC catalog without a hardcoded seven-language list", () => {
  const options = mergeLocaleRegistryOptions(
    metadataLocalesFromActiveLocaleRpc({
      languages: [
        {
          locale_id: "de",
          bcp47: "de-DE",
          display_name: "German",
          native_name: "Deutsch",
          status: "published",
          customer_active: true,
          public_enabled: false,
        },
      ],
    }),
  );
  const ids = listActiveLocaleIds(options);
  assert.ok(ids.includes("de"));
  assert.ok(ids.includes("no"));
  assert.ok(ids.includes("en"));
  assert.ok(listAuthoritativeEnabledLocalesForFaq(options).includes("de"));
  assert.equal(assertLocaleAllowedForFaq("de", options), true);
  assert.equal(assertLocaleAllowedForFaq("de"), false);
});

test("inactive metadata language stays out of course and marketing selectors", () => {
  const options = mergeLocaleRegistryOptions(
    metadataLocalesFromActiveLocaleRpc({
      languages: [
        {
          locale_id: "de",
          display_name: "German",
          native_name: "Deutsch",
          status: "draft",
          customer_active: false,
        },
      ],
    }),
  );
  assert.equal(listActiveLocaleIds(options).includes("de"), false);
});

test("Studio, marketing, and Knowledge Center language routes load Global Language Center metadata", () => {
  const files = [
    "app/api/academy-studio/languages/route.ts",
    "app/api/academy-studio/overview/route.ts",
    "app/api/academy-studio/actions/route.ts",
    "app/api/global-language-center/active-locales/route.ts",
    "app/api/platform-knowledge-evolution/actions/route.ts",
    "app/api/platform-knowledge-evolution/locales/route.ts",
    "components/partners-portal/CertifiedSalesPartnerEmailTemplatesPanel.tsx",
    "components/partners-portal/CertifiedSalesPartnerMarketingCenter.tsx",
  ];
  for (const file of files) {
    const source = readFileSync(join(process.cwd(), file), "utf8");
    assert.match(source, /loadAuthoritativeActiveLocales|\/api\/global-language-center\/active-locales/, file);
  }
});
