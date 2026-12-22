import assert from "node:assert/strict";
import test from "node:test";
import {
  publicCspChannelFromStoredLink,
  resolvePublicCspProductKey,
} from "./public-link-identity";

test("stored product wins over a rewritten URL product", () => {
  assert.equal(
    resolvePublicCspProductKey({
      urlProductKey: "sales_partner",
      storedProductKey: "kompis_web",
      certifiedProductKeys: ["kompis_web", "sales_partner"],
    }),
    "kompis_web",
  );
});

test("legacy links without stored product keep a certified URL product", () => {
  assert.equal(
    resolvePublicCspProductKey({
      urlProductKey: "kompis-web",
      storedProductKey: null,
      certifiedProductKeys: ["kompis_web"],
    }),
    "kompis_web",
  );
});

test("uncertified or unknown products fail closed", () => {
  assert.equal(
    resolvePublicCspProductKey({
      urlProductKey: "kompis_bedrift",
      storedProductKey: null,
      certifiedProductKeys: ["kompis_web"],
    }),
    null,
  );
  assert.equal(
    resolvePublicCspProductKey({
      urlProductKey: "kompis_web",
      storedProductKey: "kompis_bedrift",
      certifiedProductKeys: ["kompis_web"],
    }),
    null,
  );
});

test("channel comes from the stored link, not a caller default of facebook", () => {
  assert.equal(publicCspChannelFromStoredLink("other"), "other");
  assert.equal(publicCspChannelFromStoredLink(" Facebook "), "facebook");
  assert.equal(publicCspChannelFromStoredLink(""), "other");
});
