/**
 * Reports CSV escaping + empty verified headers contract (no invented rows).
 */
import assert from "node:assert/strict";

function csvEscape(value: unknown): string {
  const raw = value == null ? "" : String(value);
  if (/[",\n\r]/.test(raw)) return `"${raw.replaceAll('"', '""')}"`;
  return raw;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(","));
  }
  return `${lines.join("\n")}\n`;
}

const headers = [
  "id",
  "occurred_at",
  "currency",
  "commission_minor",
  "seller_membership_id",
];
const empty = toCsv(headers, []);
assert.equal(empty.split("\n")[0], headers.join(","));
assert.equal(empty.trimEnd().split("\n").length, 1);

const escaped = toCsv(["name", "note"], [["Acme, AS", 'He said "ok"']]);
assert.match(escaped, /"Acme, AS"/);
assert.match(escaped, /""ok""/);

console.log("reports-csv-contract.test.ts: ok");
