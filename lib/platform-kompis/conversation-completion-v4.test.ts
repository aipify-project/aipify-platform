import assert from "node:assert/strict";
import {
  buildPublicKompisWebPricingAnswer,
  buildPublicSellerProgramAnswer,
  isPublicSellerProgramQuery,
} from "./public-catalog-answers";
import { buildAppDesignPackActivationAnswer } from "./app-entitlement-products";
import {
  buildPublicSellerFollowUpAnswer,
  inferConversationTopic,
  resolveConversationIntent,
} from "./conversation-context";
import {
  detectPlatformAdminGuidanceIntent,
  buildPlatformAdminGuidanceAnswer,
} from "./platform-admin-answer-policy";
import {
  resolveKompisNavigationActions,
  workspaceToNavigationSurface,
} from "@/lib/kompis-navigation";
import { getKompisNavigationAction } from "@/lib/kompis-navigation/registry";
import { isSafeKompisInternalHref } from "@/lib/kompis-navigation/unsafe";
import { defaultAudiencesForWorkspace } from "./audiences";

const t = (key: string) => {
  const map: Record<string, string> = {
    "platform.platformKompis.assistant.appDesignPackActivation":
      "Design Pack is activated per website: you need an active Kompis Web site and a site-level grant.",
    "platform.platformKompis.assistant.actionPublicAipifySeller": "Apply to Aipify Seller",
    "platform.platformKompis.assistant.actionPublicStart": "Start free registration",
    "platform.platformKompis.assistant.actionPublicKompisWeb": "Buddy Web product page",
    "platform.nav.subscriptions": "Customer agreements",
    "platform.nav.licenses": "License registry",
    "platform.navGroups.billing": "Sales & finance",
    "platform.navGroups.modules": "Modules",
  };
  return map[key] ?? key;
};

assert.equal(isPublicSellerProgramQuery("Hvor søker jeg for å bli selger?"), true);

const seller = buildPublicSellerProgramAnswer("no");
assert.ok(seller.actionKeys.includes("public.aipifySeller"));
assert.doesNotMatch(seller.answer, /\/aipify-seller/);
assert.doesNotMatch(seller.answer, /Growth Partners/);

const sellerHistory = [
  { role: "user" as const, content: "Hvor søker jeg for å bli selger?" },
  { role: "assistant" as const, content: seller.answer },
];
assert.equal(inferConversationTopic(sellerHistory), "public_seller");
assert.deepEqual(
  resolveConversationIntent({
    message: "Hvor søker jeg?",
    history: sellerHistory,
    workspace: "public",
  }),
  { kind: "public_seller" },
);

const sellerFollow = buildPublicSellerFollowUpAnswer("no");
assert.match(sellerFollow.answer.toLowerCase(), /selger|seller/);
assert.doesNotMatch(sellerFollow.answer, /Growth Partners/);
assert.ok(sellerFollow.actionKeys.includes("public.aipifySeller"));

const publicActions = resolveKompisNavigationActions({
  actionKeys: seller.actionKeys,
  surface: workspaceToNavigationSurface("public"),
  audiences: defaultAudiencesForWorkspace("public"),
  t,
  limit: 3,
});
assert.ok(publicActions.actions.some((a) => a.actionKey === "public.aipifySeller"));
assert.equal(
  publicActions.actions.find((a) => a.actionKey === "public.aipifySeller")?.href,
  "/growth-partners#apply",
);
assert.ok(publicActions.actions.every((a) => isSafeKompisInternalHref(a.href)));
assert.ok(publicActions.actions.every((a) => a.iconId !== "nav.help"));

const pricing = buildPublicKompisWebPricingAnswer("en");
assert.ok(pricing);
assert.ok(pricing.actionKeys.includes("public.kompisWeb"));
assert.ok(pricing.actionKeys.includes("public.start"));
assert.doesNotMatch(pricing.answer, /\/kompis-web/);

const pricingHistory = [
  { role: "user" as const, content: "Hva koster Kompis Web?" },
  { role: "assistant" as const, content: pricing.answer },
];
assert.equal(inferConversationTopic(pricingHistory), "public_pricing");
assert.deepEqual(
  resolveConversationIntent({
    message: "Hva inngår i gratisplanen?",
    history: pricingHistory,
    workspace: "public",
  }),
  { kind: "public_pricing" },
);

assert.equal(
  detectPlatformAdminGuidanceIntent("Hvilke avtaler har vi med kundene våre?"),
  "customer_agreements_licenses",
);
const agreements = buildPlatformAdminGuidanceAnswer({
  intent: "customer_agreements_licenses",
  answerLocale: "no",
  menuLabels: {
    salesFinance: "Salg og økonomi",
    agreements: "Kundeavtaler",
    modules: "Moduler",
    licenses: "Lisensregister",
  },
});
const agreementsHistory = [
  { role: "user" as const, content: "Hvilke avtaler har vi med kundene våre?" },
  { role: "assistant" as const, content: agreements.answer },
];
assert.deepEqual(
  resolveConversationIntent({
    message: "Hvor finner jeg dem?",
    history: agreementsHistory,
    workspace: "platform",
  }),
  { kind: "platform_agreements" },
);

const platformActions = resolveKompisNavigationActions({
  actionKeys: agreements.actionKeys,
  surface: "platform",
  audiences: defaultAudiencesForWorkspace("platform"),
  t,
  limit: 3,
});
assert.ok(platformActions.actions.some((a) => a.actionKey === "platform.subscriptions"));
assert.ok(platformActions.actions.every((a) => a.iconId !== "nav.help"));

const design = buildAppDesignPackActivationAnswer({ t });
assert.equal(design.answer.includes("\n\n"), false);
assert.doesNotMatch(design.answer, /Core evidence|commercial checkout/i);
const designHistory = [
  { role: "user" as const, content: "Hvordan aktiverer jeg Design Pack?" },
  { role: "assistant" as const, content: design.answer },
];
assert.deepEqual(
  resolveConversationIntent({
    message: "Hvor finner jeg det?",
    history: designHistory,
    workspace: "app",
  }),
  { kind: "app_design_pack" },
);

assert.equal(getKompisNavigationAction("public.aipifySeller")?.href, "/growth-partners#apply");
assert.ok(isSafeKompisInternalHref("/growth-partners"));
assert.ok(isSafeKompisInternalHref("/growth-partners#apply"));
assert.ok(isSafeKompisInternalHref("/sales-partner"));
assert.ok(isSafeKompisInternalHref("/contact/support"));
assert.ok(isSafeKompisInternalHref("/start"));
assert.ok(isSafeKompisInternalHref("/"));
assert.equal(isSafeKompisInternalHref("/evil"), false);
assert.equal(getKompisNavigationAction("public.kompisWeb")?.href, "/");
assert.ok(getKompisNavigationAction("public.contact"));
assert.ok(getKompisNavigationAction("public.salesPartner"));

console.log("conversation-completion-v4.test.ts: ok");
