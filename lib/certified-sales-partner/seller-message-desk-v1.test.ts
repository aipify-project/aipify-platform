import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const desk = readFileSync(
  join(process.cwd(), "components/platform/sellers/CertifiedSellersMessageDesk.tsx"),
  "utf8",
);

assert.match(desk, /folderInbox/);
assert.match(desk, /folderTrash/);
assert.match(desk, /lg:grid-cols-\[11rem/);
assert.match(desk, /aria-modal="true"/);
assert.match(desk, /backToList/);
assert.match(desk, /bulkUnavailable/);
assert.match(desk, /moveToArchive/);
assert.match(desk, /moveToTrash/);
assert.match(desk, /restoreToInbox/);
assert.match(desk, /onMoveFolder/);
assert.match(desk, /mobileThread/);
assert.doesNotMatch(desk, /folderBlocked/);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
  const data = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/platform.json`), "utf8"),
  ) as { sellers?: { ops?: Record<string, string> } };
  const ops = data.sellers?.ops ?? {};
  for (const key of [
    "folderTrash",
    "trashBlocked",
    "foldersNav",
    "backToList",
    "bulkUnavailable",
    "moveToArchive",
    "moveToTrash",
    "restoreToInbox",
  ]) {
    assert.ok(ops[key], `${locale} missing sellers.ops.${key}`);
  }
}

console.log("seller-message-desk-v1.test.ts: ok");
