import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { CUSTOMER_ACTIVE_LOCALE_ORDER } from "../i18n/customer-active-locale-registry";

const panel = readFileSync(
  join(process.cwd(), "components/partners-portal/PartnersMessagesCenterPanel.tsx"),
  "utf8",
);

test("seller reply composer requires a selected conversation", () => {
  assert.match(panel, /Boolean\(selected\)/);
  assert.doesNotMatch(panel, /Always expose send when inbox is usable/);
  assert.doesNotMatch(panel, /phase === "empty" \|\| !selected/);
  assert.match(panel, /thread_id: threadId/);
});

test("seller message empty copy is not certified-only in active locales", () => {
  for (const locale of CUSTOMER_ACTIVE_LOCALE_ORDER) {
    const json = JSON.parse(
      readFileSync(join(process.cwd(), "locales", locale, "partnersPortal.json"), "utf8"),
    ) as {
      certifiedSalesPartner?: { messages?: { emptyBody?: string; replyTitle?: string; askKompis?: string } };
    };
    const emptyBody = json.certifiedSalesPartner?.messages?.emptyBody ?? "";
    const replyTitle = json.certifiedSalesPartner?.messages?.replyTitle ?? "";
    assert.ok(emptyBody.length > 10, `${locale} emptyBody`);
    assert.doesNotMatch(emptyBody, /sertifisert selger|Certified Sales Partner|certifierad säljare|certificeret sælger/i);
    assert.doesNotMatch(replyTitle, /Svar til Aipify|Reply to Aipify|Svara Aipify/i);
    assert.ok(json.certifiedSalesPartner?.messages?.askKompis, `${locale} askKompis`);
  }
});
