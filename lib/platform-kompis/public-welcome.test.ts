import assert from "node:assert/strict";
import {
  resolvePublicKompisPageKind,
  resolvePublicKompisWelcomeBody,
} from "./public-welcome";

assert.equal(resolvePublicKompisPageKind("/"), "home");
assert.equal(resolvePublicKompisPageKind("/kompis-web"), "home");
assert.equal(resolvePublicKompisPageKind("/sales-partner"), "sales_partner");
assert.equal(resolvePublicKompisPageKind("/growth-partners"), "seller");
assert.equal(resolvePublicKompisPageKind("/sell"), "seller");
assert.equal(resolvePublicKompisPageKind("/privacy"), "generic");
assert.equal(resolvePublicKompisPageKind("/contact/support"), "generic");

const labels = {
  welcomeBodyPublic: "generic",
  welcomeBodyPublicKompisWeb: "web",
  welcomeBodyPublicSalesPartner: "sp",
  welcomeBodyPublicSeller: "seller",
};

assert.equal(resolvePublicKompisWelcomeBody("/", labels), "web");
assert.equal(resolvePublicKompisWelcomeBody("/sales-partner", labels), "sp");
assert.equal(resolvePublicKompisWelcomeBody("/growth-partners", labels), "seller");
assert.equal(resolvePublicKompisWelcomeBody("/privacy", labels), "generic");

console.log("public-welcome.test.ts: PASS");
