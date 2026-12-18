import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

const heroSource = readFileSync(
  join(ROOT, "components/marketing/growth-partners/GrowthPartnerHeroWithForm.tsx"),
  "utf8",
);
assert.match(heroSource, /id="apply"/);
assert.match(heroSource, /id="seller-application-form"/);
assert.doesNotMatch(heroSource, /id=\{?["']apply["']\}?[\s\S]*id=\{?["']apply["']/);

const formSource = readFileSync(
  join(ROOT, "components/marketing/growth-partners/GrowthPartnerApplicationForm.tsx"),
  "utf8",
);
assert.match(formSource, /DRAFT_KEY/);
assert.match(formSource, /signInWithPassword/);
assert.match(formSource, /labels\.intro/);

const sellPage = readFileSync(join(ROOT, "app/(kompis-sales)/sell/page.tsx"), "utf8");
assert.match(sellPage, /canonical:\s*"https:\/\/aipify\.ai\/growth-partners"/);
assert.match(sellPage, /index:\s*false/);

const sellRedirect = readFileSync(
  join(ROOT, "components/marketing/growth-partners/SellAliasRedirect.tsx"),
  "utf8",
);
assert.match(sellRedirect, /\/growth-partners/);
assert.match(sellRedirect, /#apply/);
assert.match(sellRedirect, /hash\.includes\("#apply"\)/);

const calculator = readFileSync(
  join(ROOT, "components/marketing/growth-partners/GrowthPartnerCommissionCalculator.tsx"),
  "utf8",
);
assert.match(calculator, /useState\(""\)/);
assert.match(calculator, /currency/);
assert.doesNotMatch(calculator, /currency:\s*"NOK"/);
assert.doesNotMatch(calculator, /useState\("500"\)/);

const normalizeHash = readFileSync(
  join(ROOT, "components/marketing/growth-partners/NormalizeApplyHash.tsx"),
  "utf8",
);
assert.match(normalizeHash, /#apply/);
assert.match(normalizeHash, /replaceState/);

const finalCta = readFileSync(
  join(ROOT, "components/marketing/growth-partners/GrowthPartnerFinalCta.tsx"),
  "utf8",
);
assert.match(finalCta, /KompisWebSalesFinalPromo/);
assert.match(finalCta, /#seller-application-form/);
assert.match(finalCta, /\/contact\/support/);
assert.match(finalCta, /Aipify works for you\./);
assert.doesNotMatch(finalCta, /bg-\[#7C3AED\]/);

const gpPage = readFileSync(join(ROOT, "app/(kompis-sales)/growth-partners/page.tsx"), "utf8");
assert.match(gpPage, /showFinalPromo=\{false\}/);

const faq = readFileSync(
  join(ROOT, "components/marketing/growth-partners/GrowthPartnerFaqAccordion.tsx"),
  "utf8",
);
assert.match(faq, /max-w-3xl/);
assert.match(faq, /text-center/);
assert.doesNotMatch(faq, /bg-gray|bg-slate-100|bg-neutral-100/);

for (const locale of LOCALES) {
  const raw = JSON.parse(
    readFileSync(join(ROOT, "locales", locale, "marketing.json"), "utf8"),
  ) as { growthPartnersPageRedesign: Record<string, unknown> };
  const section = raw.growthPartnersPageRedesign;
  const hero = section.hero as { freeBadge?: string; primaryCta?: string };
  const form = section.form as { title?: string; intro?: string };
  const faq = section.faq as { items?: unknown[] };
  assert.ok(
    hero.freeBadge &&
      /free|gratis|gratuita|bezpłat|bezpłatne|безкоштов|безоплат|Gratis|darmow/i.test(hero.freeBadge),
  );
  assert.ok(form.title && form.intro);
  assert.ok(Array.isArray(faq.items) && faq.items.length === 12);
  assert.ok(typeof hero.primaryCta === "string" && hero.primaryCta.length > 0);
}

console.log("lib/marketing/seller-recruitment-conversion.contract.test.ts: ok");
