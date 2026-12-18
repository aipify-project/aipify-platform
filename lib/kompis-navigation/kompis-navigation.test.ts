import assert from "node:assert/strict";
import test from "node:test";
import {
  getKompisNavigationAction,
  isSafeKompisInternalHref,
  listKompisNavigationActions,
  resolveKompisNavigationActions,
  suggestActionKeysFromCanonicalUrl,
  workspaceToNavigationSurface,
} from "./index";

test("registry exposes APP and Platform destinations without duplicates", () => {
  const actions = listKompisNavigationActions();
  assert.ok(actions.length > 20);
  const keys = new Set(actions.map((action) => action.actionKey));
  assert.equal(keys.size, actions.length);
  assert.ok(getKompisNavigationAction("teamMembers"));
  assert.ok(getKompisNavigationAction("invoices") || getKompisNavigationAction("platform.invoices"));
  assert.ok(actions.some((action) => action.actionKey.startsWith("platform.")));
});

test("unsafe hrefs and schemes are rejected", () => {
  assert.equal(isSafeKompisInternalHref("javascript:alert(1)"), false);
  assert.equal(isSafeKompisInternalHref("https://evil.example/app"), false);
  assert.equal(isSafeKompisInternalHref("//evil.example"), false);
  assert.equal(isSafeKompisInternalHref("/app/settings/team"), true);
  assert.equal(isSafeKompisInternalHref("/platform/customers"), true);
  assert.equal(isSafeKompisInternalHref("/growth-partners"), true);
  assert.equal(isSafeKompisInternalHref("/growth-partners#apply"), true);
  assert.equal(isSafeKompisInternalHref("/sales-partner"), true);
  assert.equal(isSafeKompisInternalHref("/contact/support"), true);
  assert.equal(isSafeKompisInternalHref("/kompis-web"), true);
  assert.equal(isSafeKompisInternalHref("/start"), true);
  assert.equal(isSafeKompisInternalHref("/"), true);
  assert.equal(isSafeKompisInternalHref("/not-allowlisted-public"), false);
  assert.equal(isSafeKompisInternalHref("/growth-partners#apply#again"), false);
});

test("example intents resolve to authorized destinations by surface", () => {
  const t = (key: string) => key;
  const logo = resolveKompisNavigationActions({
    query: "Where do I upload company logo?",
    surface: "app",
    audiences: ["app_customer"],
    t,
  });
  assert.ok(
    logo.actions.some(
      (action) =>
        action.actionKey === "companyProfile" || action.href.includes("company-profile"),
    ),
  );

  const invoices = resolveKompisNavigationActions({
    query: "Where are invoices?",
    surface: "app",
    audiences: ["app_customer"],
    t,
  });
  assert.ok(invoices.actions.some((action) => action.actionKey === "invoices"));

  const invite = resolveKompisNavigationActions({
    query: "Where do I invite a colleague?",
    surface: "app",
    audiences: ["app_customer"],
    t,
  });
  assert.ok(invite.actions.some((action) => action.actionKey === "teamMembers"));

  const shopify = resolveKompisNavigationActions({
    query: "Where do I connect Shopify?",
    surface: "app",
    audiences: ["app_customer"],
    t,
  });
  assert.ok(shopify.actions.some((action) => action.actionKey === "connectIntegration"));
});

test("cross-surface attempts fail closed", () => {
  const t = (key: string) => key;
  const denied = resolveKompisNavigationActions({
    actionKeys: ["platform.customers"],
    surface: "app",
    audiences: ["app_customer"],
    t,
  });
  assert.equal(denied.actions.length, 0);
  assert.ok(denied.rejectedKeys.includes("platform.customers"));

  const platformOk = resolveKompisNavigationActions({
    actionKeys: ["platform.customers"],
    surface: "platform",
    audiences: ["platform_admin"],
    t,
  });
  assert.equal(platformOk.actions.length, 1);
  assert.equal(platformOk.actions[0]?.href.startsWith("/platform"), true);
});

test("merchant commission does not resolve Growth Partner settlement for APP", () => {
  const t = (key: string) => key;
  const app = resolveKompisNavigationActions({
    query: "Where is my commission?",
    surface: "app",
    audiences: ["app_customer"],
    t,
  });
  assert.ok(
    app.actions.every((action) => !action.href.startsWith("/partners")),
  );
});

test("Platform Norwegian provisjon resolves commission-rates destination", () => {
  const t = (key: string) => key;
  const platform = resolveKompisNavigationActions({
    query: "Hvor legger jeg inn provisjon?",
    surface: "platform",
    audiences: ["platform_admin"],
    t,
    limit: 3,
  });
  assert.ok(
    platform.actions.some(
      (action) => action.href === "/platform/sellers/commission-rates",
    ),
    "expected /platform/sellers/commission-rates action",
  );
  const rates = platform.actions.find(
    (action) => action.href === "/platform/sellers/commission-rates",
  );
  assert.equal(rates?.iconId, "sales.commission");
});

test("canonical_url enrichment is read-only and distinguishes source vs action", () => {
  const external = suggestActionKeysFromCanonicalUrl("https://docs.example/guide");
  assert.equal(external.suggestedActionKeys.length, 0);
  assert.match(external.reason, /source_not_action|external/);

  const team = getKompisNavigationAction("teamMembers");
  assert.ok(team);
  const mapped = suggestActionKeysFromCanonicalUrl(team!.href);
  assert.ok(mapped.suggestedActionKeys.includes("teamMembers"));
  assert.equal(mapped.confidence, "high");
});

test("workspace surface mapping", () => {
  assert.equal(workspaceToNavigationSurface("platform"), "platform");
  assert.equal(workspaceToNavigationSurface("merchant_sales_partner"), "merchant_sales_partner");
  assert.equal(workspaceToNavigationSurface("app"), "app");
});
