/**
 * GLC dynamic product locales — activation / deactivation without editing
 * PRODUCT_CONTENT_LOCALES constant.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  coerceProductContentLocale,
  isActiveProductContentLocale,
  listProductContentLocaleIds,
  PRODUCT_CONTENT_LOCALES,
} from "./locale-media-core";

test("listProductContentLocaleIds includes bootstrap customer-active locales", () => {
  const ids = listProductContentLocaleIds();
  for (const locale of PRODUCT_CONTENT_LOCALES) {
    assert.ok(ids.includes(locale), `missing bootstrap ${locale}`);
  }
});

test("activating a new published customerActive metadata locale adds it dynamically", () => {
  const before = listProductContentLocaleIds();
  assert.equal(before.includes("fi"), false);

  const after = listProductContentLocaleIds({
    metadataLocales: [
      {
        id: "fi",
        displayName: "Suomi",
        status: "published",
        customerActive: true,
      },
    ],
  });
  assert.ok(after.includes("fi"));
  assert.ok(isActiveProductContentLocale("fi", {
    metadataLocales: [
      { id: "fi", displayName: "Suomi", status: "published", customerActive: true },
    ],
  }));
});

test("draft or non-customerActive metadata locale does not enter product editors", () => {
  const draftOnly = listProductContentLocaleIds({
    metadataLocales: [
      { id: "fi", displayName: "Suomi", status: "draft", customerActive: true },
    ],
  });
  assert.equal(draftOnly.includes("fi"), false);

  const notCustomer = listProductContentLocaleIds({
    metadataLocales: [
      { id: "fi", displayName: "Suomi", status: "published", customerActive: false },
    ],
  });
  assert.equal(notCustomer.includes("fi"), false);
});

test("deactivating a bootstrap locale via statusOverrides removes it from product set", () => {
  const withoutEs = listProductContentLocaleIds({
    statusOverrides: { es: "draft" },
  });
  assert.equal(withoutEs.includes("es"), false);
  assert.ok(withoutEs.includes("en"));
});

test("coerceProductContentLocale prefers GLC-active ids", () => {
  assert.equal(coerceProductContentLocale("nb"), "no");
  assert.equal(
    coerceProductContentLocale("fi", {
      metadataLocales: [
        { id: "fi", displayName: "Suomi", status: "published", customerActive: true },
      ],
    }),
    "fi",
  );
  assert.equal(coerceProductContentLocale("zz"), "en");
});
