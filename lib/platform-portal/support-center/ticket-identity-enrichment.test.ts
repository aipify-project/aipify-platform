import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parsePlatformSupportTicketListItem } from "../support-tickets-read-adapter";

const base = { id: "t1", company_id: "c1", title: "Hello", attachment_count: 2 };

// Never invented when Core does not send them.
const bare = parsePlatformSupportTicketListItem(base);
assert.equal(bare.customer_id, null);
assert.equal(bare.product_label, null);
assert.equal(bare.avatar_url, null);
assert.equal(bare.company_id, "c1");
assert.equal(bare.attachment_count, 2);

// Parsed when present.
const rich = parsePlatformSupportTicketListItem({
  ...base,
  customer_id: " cust-1 ",
  product_label: "Business Pack",
  avatar_url: "https://img.example.com/a.png",
});
assert.equal(rich.customer_id, "cust-1");
assert.equal(rich.product_label, "Business Pack");
assert.equal(rich.avatar_url, "https://img.example.com/a.png");

// Wrong types / blanks → null.
const bad = parsePlatformSupportTicketListItem({ ...base, customer_id: 5, product_label: "  ", avatar_url: {} });
assert.equal(bad.customer_id, null);
assert.equal(bad.product_label, null);
assert.equal(bad.avatar_url, null);
assert.equal(parsePlatformSupportTicketListItem(null).customer_id, null);

// UI: identity shown only when present. Attachments hidden until secure upload/download exists.
const detail = readFileSync("components/platform/support-center/SupportTicketDetail.tsx", "utf8");
assert.match(detail, /ticket\.product_label \?/);
assert.match(detail, /ticket\.customer_id \?/);
assert.doesNotMatch(detail, /labels\.attachments/);
assert.doesNotMatch(detail, /type="file"|upload/i);
const list = readFileSync("components/platform/support-center/SupportTicketList.tsx", "utf8");
assert.match(list, /row\.product_label \?/);
assert.doesNotMatch(list, /type="file"|upload/i);

console.log("ticket-identity-enrichment.test.ts: ok");
