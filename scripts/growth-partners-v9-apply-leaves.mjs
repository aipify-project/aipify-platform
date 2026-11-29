/**
 * Merge Growth Partners V9 leaf-map overlays into locales/{locale}/marketing.json
 * (growthPartnersPageRedesign), starting from the EN baseline.
 *
 * Run: node scripts/growth-partners-v9-apply-leaves.mjs
 * Input: docs/sales-partner/gp-v9-leaves/{no,sv,da,pl,uk,es}.json (same keys as docs/sales-partner/gp-v9-leaves/en.json)
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const locales = ["no", "sv", "da", "pl", "uk", "es"];

const enMarketing = JSON.parse(fs.readFileSync(path.join(root, "locales/en/marketing.json"), "utf8"));
const base = enMarketing.growthPartnersPageRedesign;
const enLeaves = JSON.parse(fs.readFileSync(path.join(root, "docs/sales-partner/gp-v9-leaves/en.json"), "utf8"));

/** Parse `a.b[0].c` into ["a","b",0,"c"]. */
function parsePath(leafPath) {
  const out = [];
  for (const part of leafPath.split(".")) {
    const m = part.match(/^([^[\]]+)((?:\[\d+\])*)$/);
    if (!m) throw new Error(`Invalid leaf path: ${leafPath}`);
    out.push(m[1]);
    for (const idx of m[2].matchAll(/\[(\d+)\]/g)) out.push(Number(idx[1]));
  }
  return out;
}

function setPath(target, segments, value) {
  let cur = target;
  for (let i = 0; i < segments.length - 1; i++) {
    const seg = segments[i];
    const nextIsIndex = typeof segments[i + 1] === "number";
    if (cur[seg] === undefined || cur[seg] === null || typeof cur[seg] !== "object") {
      cur[seg] = nextIsIndex ? [] : {};
    }
    cur = cur[seg];
  }
  cur[segments[segments.length - 1]] = value;
}

let totalMissing = 0;
for (const locale of locales) {
  const leavesFile = path.join(root, `docs/sales-partner/gp-v9-leaves/${locale}.json`);
  const leaves = JSON.parse(fs.readFileSync(leavesFile, "utf8"));
  const missing = Object.keys(enLeaves).filter((k) => !(k in leaves));
  const extra = Object.keys(leaves).filter((k) => !(k in enLeaves));
  totalMissing += missing.length;

  const merged = JSON.parse(JSON.stringify(base));
  for (const [leafPath, value] of Object.entries(leaves)) {
    if (!(leafPath in enLeaves)) continue;
    if (typeof value !== "string" || value.length === 0) continue;
    setPath(merged, parsePath(leafPath), value);
  }

  const file = path.join(root, `locales/${locale}/marketing.json`);
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  data.growthPartnersPageRedesign = merged;
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  console.log(`updated ${locale} (leaves ${Object.keys(leaves).length}, missing ${missing.length}, extra ${extra.length})`);
}
console.log(totalMissing === 0 ? "done — all locales complete" : `done — ${totalMissing} missing leaves fell back to EN`);
