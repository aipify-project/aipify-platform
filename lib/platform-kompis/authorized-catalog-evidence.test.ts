import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  authorizedCatalogToLivePack,
  buildAuthorizedCatalogNaturalDraft,
  shouldRetrieveCatalogEvidence,
  type AuthorizedCatalogEvidence,
} from "./authorized-catalog-evidence";
import { isAppEntitlementProductsQuery } from "./app-entitlement-products";
import { preferAuthorizedLiveDraft } from "./authorized-live-evidence";

const t = (key: string) => {
  const map: Record<string, string> = {
    "platform.platformKompis.assistant.appProductsOwnedUnverified":
      "Eide produkter kunne ikke bekreftes fra Core nå — dette er utilgjengelig, ikke en bekreftet tom katalog.",
    "platform.platformKompis.assistant.appProductsOwnedEmpty":
      "Ingen lisensierte produkter er listet for denne organisasjonen akkurat nå.",
    "platform.platformKompis.assistant.appProductsOwnedIntro":
      "Produkter og funksjoner du allerede har tilgang til:",
    "platform.platformKompis.assistant.appProductsUnavailable":
      "Jeg kunne ikke hente lisensierte produkter fra Core for denne økten.",
    "platform.platformKompis.assistant.appCommercialNextStep":
      "Åpne Produktbutikken for å sammenligne pakker, eller Fakturering for å se avtalen.",
  };
  return map[key] ?? key;
};

const unverified: AuthorizedCatalogEvidence = {
  facts: ["owned_products: unverified", "catalog_listing: unverified"],
  sourceId: "app-product-store-catalog",
  sourceLabel: "Produktkatalog og avtalen din",
  productCards: [],
  actionKeys: ["subscription", "appExplore"],
  accessUnavailable: true,
  billingUnavailable: true,
};

const empty: AuthorizedCatalogEvidence = {
  facts: ["owned_products: none_listed", "catalog_listing: empty"],
  sourceId: "app-product-store-catalog",
  sourceLabel: "Produktkatalog og avtalen din",
  productCards: [],
  actionKeys: ["subscription", "appExplore"],
  accessUnavailable: false,
  billingUnavailable: false,
};

const owned: AuthorizedCatalogEvidence = {
  facts: ["owned_product: Kompis Bedrift (state=active)"],
  sourceId: "app-product-store-catalog",
  sourceLabel: "Produktkatalog og avtalen din",
  productCards: [],
  actionKeys: ["subscription", "appExplore"],
  accessUnavailable: false,
  billingUnavailable: false,
};

assert.equal(
  isAppEntitlementProductsQuery("Hvilke produkter har denne kontoen lisens til?"),
  true,
);
assert.equal(isAppEntitlementProductsQuery("Hvilke produkter eier denne kontoen?"), true);
assert.equal(shouldRetrieveCatalogEvidence("Hvilke produkter har denne kontoen lisens til?"), true);

const unverifiedDraft = buildAuthorizedCatalogNaturalDraft(unverified, t);
assert.match(unverifiedDraft, /utilgjengelig/);
assert.doesNotMatch(unverifiedDraft, /Ingen lisensierte produkter/);
assert.doesNotMatch(unverifiedDraft, /ikke tilgang/);

const emptyDraft = buildAuthorizedCatalogNaturalDraft(empty, t);
assert.match(emptyDraft, /Ingen lisensierte produkter/);
assert.doesNotMatch(emptyDraft, /utilgjengelig/);

const ownedDraft = buildAuthorizedCatalogNaturalDraft(owned, t);
assert.match(ownedDraft, /Kompis Bedrift/);

const pack = authorizedCatalogToLivePack(unverified, t);
assert.equal(pack.sourceId, "app-product-store-catalog");
assert.equal(
  preferAuthorizedLiveDraft(
    "Jeg har dessverre ikke tilgang til informasjon om hvilke produkter denne kontoen har lisens til.",
    pack,
  ),
  true,
);
assert.equal(preferAuthorizedLiveDraft(unverifiedDraft, pack), false);
assert.equal(
  preferAuthorizedLiveDraft("Ingen lisensierte produkter er listet for denne organisasjonen akkurat nå.", pack),
  true,
);

const extraDraft =
  "Ekstra domener prises etter din Web-nivå med godkjent 40 % rabatt. Standard mnd: 359 kr. Pro mnd: 719 kr. Årlig: Standard 3 594 kr / Pro 7 194 kr per domene.";
assert.equal(
  preferAuthorizedLiveDraft("Tre årlige ekstra domener koster 1077 kr totalt.", {
    sourceId: "extra-domain-sealed-manifest",
    naturalDraft: extraDraft,
  }),
  true,
);
assert.equal(
  preferAuthorizedLiveDraft(extraDraft, {
    sourceId: "extra-domain-sealed-manifest",
    naturalDraft: extraDraft,
  }),
  false,
);

const askSource = readFileSync(join(process.cwd(), "lib/platform-kompis/ask.ts"), "utf8");
assert.match(askSource, /authorizedCatalogToLivePack/);
assert.match(askSource, /isAppEntitlementProductsQuery/);
assert.doesNotMatch(askSource, /buildAppEntitlementProductsAnswer\(/);

console.log("authorized-catalog-evidence.test.ts: ok");
