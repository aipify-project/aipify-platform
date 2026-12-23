import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSellerAcademyHref,
  firstSellerAcademySearchParam,
  isSellerAcademyLearnerPath,
  sanitizeSellerAcademyReturnTo,
  sellerAcademyLoginHref,
} from "./seller-academy-journey";

test("pending learner Academy and certificates stay on canonical APP seller routes", () => {
  assert.equal(isSellerAcademyLearnerPath("/app/sales-partner/academy"), true);
  assert.equal(isSellerAcademyLearnerPath("/app/sales-partner/academy/course"), true);
  assert.equal(isSellerAcademyLearnerPath("/app/sales-partner/certificates"), true);
  assert.equal(isSellerAcademyLearnerPath("/app/sales-partner/tools"), true);
  assert.equal(isSellerAcademyLearnerPath("/app/sales-partner/materials"), false);
  assert.equal(isSellerAcademyLearnerPath("/app/sales-partner"), false);
  assert.equal(isSellerAcademyLearnerPath("/app/growth-partner/training"), false);
});

test("course return accepts only internal seller destinations", () => {
  assert.equal(
    sanitizeSellerAcademyReturnTo("/app/sales-partner/products?interval=year&tab=all"),
    "/app/sales-partner/products?interval=year&tab=all",
  );
  assert.equal(sanitizeSellerAcademyReturnTo("/app/sales-partner"), "/app/sales-partner");
  assert.equal(sanitizeSellerAcademyReturnTo("https://evil.example/phish"), null);
  assert.equal(sanitizeSellerAcademyReturnTo("//evil.example"), null);
  assert.equal(sanitizeSellerAcademyReturnTo("/register/workspace"), null);
  assert.equal(sanitizeSellerAcademyReturnTo("/growth-partners#apply"), null);
});

test("search params keep the first product and return target", () => {
  assert.equal(firstSellerAcademySearchParam("kompis_web"), "kompis_web");
  assert.equal(firstSellerAcademySearchParam(["kompis_web", "kompis_web"]), "kompis_web");
  assert.equal(firstSellerAcademySearchParam(undefined), null);
});

test("login continuation preserves product and safe return target", () => {
  assert.equal(
    sellerAcademyLoginHref({
      product: "kompis_web",
      returnTo: "/app/sales-partner/products?tab=all",
    }),
    `/login?next=${encodeURIComponent(
      "/app/sales-partner/academy?product=kompis_web&returnTo=%2Fapp%2Fsales-partner%2Fproducts%3Ftab%3Dall",
    )}`,
  );
  assert.equal(buildSellerAcademyHref({ product: "kompis_web" }), "/app/sales-partner/academy?product=kompis_web");
});
