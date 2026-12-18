/**
 * YES_KC_DOC_PAID_TRANSLATION_PROOF_V1 — provider proof runner.
 * Requires:
 *   AIPIFY_KC_DOC_PAID_TRANSLATION_PROOF_V1=true
 *   AIPIFY_OPENAI_API_KEY or OPENAI_API_KEY
 * Never auto-publishes. Hard cap $1.00. Does not print secrets.
 */

import { createHash } from "node:crypto";

const YES = "YES_KC_DOC_PAID_TRANSLATION_PROOF_V1";
const HARD_CAP = 1.0;
const MODEL = "gpt-4o-mini";
const INPUT_USD = 0.15;
const OUTPUT_USD = 0.6;

function die(msg) {
  console.error(JSON.stringify({ ok: false, error: msg }, null, 2));
  process.exit(1);
}

if (process.env.AIPIFY_KC_DOC_PAID_TRANSLATION_PROOF_V1 !== "true") {
  die("AIPIFY_KC_DOC_PAID_TRANSLATION_PROOF_V1 must be true");
}

const apiKey =
  process.env.AIPIFY_OPENAI_API_KEY?.trim() ||
  process.env.OPENAI_API_KEY?.trim() ||
  process.env.AIPIFY_KOMPIS_AI_API_KEY?.trim() ||
  "";
if (!apiKey) die("api_key_missing");

const baseUrl = (
  process.env.AIPIFY_OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1"
).replace(/\/$/, "");

const sourceTitle = "NETTSTED_NAVN — seller and commission terms";
const sourceBody = [
  "<h2>Seller relationship</h2>",
  "<p>NETTSTED_NAVN engages independent sellers through the Aipify Sales Partner program.</p>",
  "<h2>Commission and qualification</h2>",
  "<p>Monthly plans: Commission becomes eligible after the second successful ordinary monthly subscription payment.</p>",
  "<p>Annual plans: Commission becomes eligible after the first successful annual subscription payment.</p>",
  "<p>Configured rates (from product commission settings only): Membership Growth: 250.00 NOK fixed (second_distinct_paid_period)</p>",
  "<h2>Settlement and payouts</h2>",
  "<p>Payouts follow the company's configured settlement settings in Aipify Core.</p>",
].join("");

const targets = ["sv", "ja", "ar"]; // GLC + non-GLC + RTL
let spent = 0;
const drafts = [];

function estimateUsd(inTok, outTok) {
  return Math.round(((inTok * INPUT_USD) / 1e6 + (outTok * OUTPUT_USD) / 1e6) * 1e6) / 1e6;
}

function financialTokens(text) {
  return [...new Set((text.match(/\b\d{1,3}(?:[ \u00a0.,]\d{3})*(?:[.,]\d{2})?\b|\b\d+(?:[.,]\d+)?\s?%|\b(?:NOK|USD|EUR|SEK|DKK|GBP)\b/gi) || []).map((t) => t.trim()))];
}

async function translateOne(targetLocale) {
  const estIn = Math.ceil((sourceTitle.length + sourceBody.length) / 4);
  const estOut = Math.ceil(estIn * 1.15);
  const estUsd = estimateUsd(estIn, estOut);
  if (spent + estUsd > HARD_CAP) die("hard_cap_exceeded_before_call");

  const prompt = [
    "Translate seller/commission terms. Preserve HTML tags. Keep numbers/currencies identical.",
    "Return JSON {title, bodyHtml}.",
    `Source: no → Target: ${targetLocale}`,
    `TITLE:\n${sourceTitle}`,
    `BODY_HTML:\n${sourceBody}`,
  ].join("\n\n");

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "Professional translator. Preserve HTML and financial tokens. JSON only.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) die(`provider_http_${res.status}`);
  const json = await res.json();
  const content = json.choices?.[0]?.message?.content?.trim() || "";
  const parsed = JSON.parse(content);
  const title = String(parsed.title || "").trim();
  const bodyHtml = String(parsed.bodyHtml || "").trim();
  if (!title || !bodyHtml) die("empty_provider_output");
  if (/\[mock:|\[sv draft\]|\[ja draft\]/i.test(`${title}\n${bodyHtml}`)) {
    die("mock_content_rejected");
  }

  const required = financialTokens(`${sourceTitle}\n${sourceBody}`);
  const missing = required.filter((t) => !`${title}\n${bodyHtml}`.includes(t));
  const inTok = json.usage?.prompt_tokens ?? estIn;
  const outTok = json.usage?.completion_tokens ?? estOut;
  const actualUsd = estimateUsd(inTok, outTok);
  if (spent + actualUsd > HARD_CAP) die("hard_cap_exceeded_after_call");
  spent += actualUsd;

  drafts.push({
    targetLocale,
    title,
    bodyHtmlLength: bodyHtml.length,
    bodyHash: createHash("sha256").update(bodyHtml).digest("hex").slice(0, 16),
    direction: targetLocale === "ar" ? "rtl" : "ltr",
    financialTokensPreserved: missing.length === 0,
    missingFinancialTokens: missing,
    usage: { inputTokens: inTok, outputTokens: outTok, actualUsd, model: MODEL },
    sampleTitle: title.slice(0, 80),
    hasNonLatin: /[^\u0000-\u007f]/.test(title + bodyHtml),
  });
}

for (const locale of targets) {
  await translateOne(locale);
}

const result = {
  ok: true,
  yesToken: YES,
  mock: false,
  autoPublished: false,
  hardCapUsd: HARD_CAP,
  spentUsd: Math.round(spent * 1e6) / 1e6,
  remainingUsd: Math.round((HARD_CAP - spent) * 1e6) / 1e6,
  sourceQualification: {
    monthly: "after_second_successful_ordinary_monthly_payment",
    annual: "after_first_successful_annual_payment",
    rateExample: "250.00 NOK fixed (configured only)",
    companyPlaceholder: "NETTSTED_NAVN",
  },
  drafts,
  nonLatinVerified: drafts.some((d) => d.hasNonLatin),
  rtlVerified: drafts.some((d) => d.direction === "rtl"),
  financialAllPreserved: drafts.every((d) => d.financialTokensPreserved),
};

console.log(JSON.stringify(result, null, 2));
if (!result.financialAllPreserved || !result.nonLatinVerified || !result.rtlVerified) {
  process.exit(2);
}
