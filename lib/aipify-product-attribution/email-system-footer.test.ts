import assert from "node:assert/strict";
import {
  AIPIFY_EMAIL_SALEPARTNER_DESTINATION,
  AIPIFY_EMAIL_SALEPARTNER_TRACK_PATH,
  AIPIFY_EMAIL_SALEPARTNER_TRACK_URL,
  getAipifySystemEmailFooterCopy,
  marketingEmailFooterEligibility,
  renderAipifySystemEmailFooter,
  transactionalEmailFooterEligibility,
} from "./email-system-footer";

assert.equal(AIPIFY_EMAIL_SALEPARTNER_TRACK_PATH, "/r/email-salepartner");
assert.equal(AIPIFY_EMAIL_SALEPARTNER_TRACK_URL, "https://aipify.ai/r/email-salepartner");
assert.equal(AIPIFY_EMAIL_SALEPARTNER_DESTINATION, "https://aipify.ai/growth-partners#apply");

const noCopy = getAipifySystemEmailFooterCopy("no");
assert.equal(noCopy.recruitHeading, "Bli en Aipify Sales Partner");
assert.equal(
  noCopy.recruitBody,
  "Oppdag muligheten til å tjene provisjon ved å anbefale Aipifys produkter.",
);
assert.equal(noCopy.recruitCta, "Les mer og bli selger");

const marketing = renderAipifySystemEmailFooter({
  locale: "no",
  eligibility: marketingEmailFooterEligibility(true),
  contentKey: "newsletter_v1",
});
assert.equal(marketing.marketingCtaIncluded, true);
assert.equal(marketing.recruitHref, AIPIFY_EMAIL_SALEPARTNER_TRACK_URL);
assert.match(marketing.html, /Bli en Aipify Sales Partner/);
assert.match(marketing.html, /Les mer og bli selger/);
assert.match(marketing.html, /Product of Aipify/);
assert.match(marketing.html, /© Aipify Group AS · Norway/);
assert.match(marketing.html, /aipify\.ai\/r\/email-salepartner/);
assert.doesNotMatch(marketing.html, /<script/i);
assert.match(marketing.plainText, /Bli en Aipify Sales Partner/);

const transactional = renderAipifySystemEmailFooter({
  locale: "en",
  eligibility: transactionalEmailFooterEligibility(),
  contentKey: "password_reset",
});
assert.equal(transactional.marketingCtaIncluded, false);
assert.equal(transactional.recruitHref, null);
assert.equal(transactional.exclusionReason, "transactional_required");
assert.doesNotMatch(transactional.html, /Become an Aipify Sales Partner/);
assert.match(transactional.html, /Product of Aipify/);
assert.match(transactional.html, /Works for you/);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
  const rendered = renderAipifySystemEmailFooter({
    locale,
    eligibility: marketingEmailFooterEligibility(true),
  });
  assert.equal(rendered.locale, locale);
  assert.ok(rendered.html.includes("Aipify"));
  assert.ok(rendered.plainText.includes("Aipify Group AS"));
}

assert.equal(marketingEmailFooterEligibility(false).exclusionReason, "no_marketing_permission");

console.log("email-system-footer.test.ts: ok");
