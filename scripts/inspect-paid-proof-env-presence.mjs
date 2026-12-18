import fs from "node:fs";

const raw = fs.readFileSync(".env.paid-proof.local", "utf8");
const out = { bytes: raw.length, lines: raw.split("\n").length, keys: [] };
for (const line of raw.split("\n")) {
  const eq = line.indexOf("=");
  if (eq <= 0) continue;
  const key = line.slice(0, eq).replace(/^\uFEFF/, "");
  if (!/OPENAI|AIPIFY_OPENAI|KOMPIS_AI|API_KEY/i.test(key)) continue;
  let value = line.slice(eq + 1);
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  out.keys.push({ key, len: value.length, empty: value.length === 0 });
}
console.log(JSON.stringify(out, null, 2));
