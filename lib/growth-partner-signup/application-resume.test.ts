import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSellerApplicationLoginUrl,
  buildSellerApplyReturnPath,
  isPublicSellerApplyReturnPath,
  resolveSellerApplyPostAuthDestination,
  sanitizeSellerApplyDraft,
  serializeSellerApplyDraft,
} from "./application-resume";
import { sanitizeNextPath } from "../auth/safe-next-path";

test("seller apply return path includes locale, resume flag, and apply hash", () => {
  assert.equal(buildSellerApplyReturnPath("en"), "/growth-partners?lang=en&resume=1#apply");
});

test("seller login url encodes a safe continue path", () => {
  const url = buildSellerApplicationLoginUrl("en");
  const parsed = new URL(url, "https://aipify.ai");
  assert.equal(parsed.pathname, "/login");
  assert.equal(parsed.searchParams.get("portal"), "customer");
  assert.equal(parsed.searchParams.get("lang"), "en");
  const next = parsed.searchParams.get("next");
  assert.equal(next, "/seller-application/continue?lang=en");
  assert.equal(sanitizeNextPath(next), next);
});

test("public seller apply return detector", () => {
  assert.ok(isPublicSellerApplyReturnPath("/growth-partners?lang=en&resume=1#apply"));
  assert.ok(!isPublicSellerApplyReturnPath("/app"));
  assert.ok(!isPublicSellerApplyReturnPath("/growth-partners"));
  assert.ok(!isPublicSellerApplyReturnPath("https://evil.example/growth-partners?resume=1#apply"));
});

test("post-auth destination resumes through the continue route", () => {
  const next = buildSellerApplyReturnPath("en");
  assert.equal(
    resolveSellerApplyPostAuthDestination(next, "app.aipify.ai", true),
    "/seller-application/continue?lang=en",
  );
  assert.equal(
    resolveSellerApplyPostAuthDestination(next, "aipify.ai", true),
    "https://app.aipify.ai/seller-application/continue?lang=en",
  );
  assert.equal(
    resolveSellerApplyPostAuthDestination("/seller-application/continue?lang=no", "app.aipify.ai", true),
    "/seller-application/continue?lang=no",
  );
  assert.equal(resolveSellerApplyPostAuthDestination("/app", "app.aipify.ai", true), "/app");
});

test("draft serializer never includes password fields", () => {
  const raw = serializeSellerApplyDraft({
    step: 3,
    email: "applicant@example.com",
    password: "secret",
    password_confirm: "secret",
  });
  assert.ok(raw);
  assert.match(raw, /applicant@example.com/);
  assert.doesNotMatch(raw, /secret/);
});

test("resume draft keeps optional sales background and gender", () => {
  const draft = sanitizeSellerApplyDraft({
    step: 2,
    email: "a@example.com",
    sales_background: "Sold software in the Nordics.",
    gender: "prefer_not_to_say",
  });
  assert.ok(draft);
  assert.equal(draft.sales_background, "Sold software in the Nordics.");
  assert.equal(draft.gender, "prefer_not_to_say");
});

test("sanitizeSellerApplyDraft drops secrets and unknown keys", () => {
  const draft = sanitizeSellerApplyDraft({
    step: 2,
    email: "a@example.com",
    password: "nope",
    token: "abc",
    extra: "ignore-me",
  });
  assert.ok(draft);
  assert.equal(draft.email, "a@example.com");
  assert.equal(draft.password, undefined);
  assert.equal(draft.token, undefined);
  assert.equal(draft.extra, undefined);
});
