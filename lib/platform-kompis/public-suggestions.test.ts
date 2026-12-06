import assert from "node:assert/strict";
import { buildPlatformKompisSuggestedQuestions } from "./suggested-questions";

const labels = {
  suggestionThisPage: "page",
  suggestionInstallations: "installations",
  suggestionRoleAccess: "roles",
  suggestionKnowledgeDrafts: "drafts",
  suggestionCustomers: "customers",
  suggestionPublicPricing: "pricing?",
  suggestionPublicStart: "start free?",
  suggestionPublicSalesPartner: "sales partner?",
  suggestionPublicInstall: "install?",
  suggestionPublicContact: "contact?",
};

const publicQs = buildPlatformKompisSuggestedQuestions(
  { pageId: "home", pathname: "/", locale: "no" } as never,
  labels,
  "public",
);
assert.equal(publicQs.length, 4);
assert.ok(publicQs.every((q) => !/installations|roles|drafts|customers/i.test(q.prompt)));
assert.ok(publicQs.some((q) => q.id === "pricing"));
assert.ok(publicQs.some((q) => q.id === "start"));

const spQs = buildPlatformKompisSuggestedQuestions(
  { pageId: "sales", pathname: "/sales-partner", locale: "no" } as never,
  labels,
  "public",
);
assert.equal(spQs[0]?.id, "sales-partner");

const platformQs = buildPlatformKompisSuggestedQuestions(
  { pageId: "dashboard", pathname: "/platform", locale: "en" } as never,
  labels,
  "platform",
);
assert.ok(platformQs.some((q) => q.id === "page"));

console.log("platform-kompis public suggestions: PASS");
