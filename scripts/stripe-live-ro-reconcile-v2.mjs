#!/usr/bin/env node
/**
 * Stripe LIVE read-only reconcile V2 —
 * commercial (27) + Booking/Rental (24) + Storage (12) + Space Packs (4).
 * Loads STRIPE_SECRET_KEY from process env or gitignored .env.stripe.ro.local.
 * Never prints the secret. Never writes to Stripe.
 *
 * Usage (owner shell):
 *   set -a; source .env.stripe.ro.local; set +a
 *   node scripts/stripe-live-ro-reconcile-v2.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ENV_FILE = join(root, ".env.stripe.ro.local");
const OUT = join(root, "docs/platform/AIPIFY_STRIPE_LIVE_RO_RECONCILE_V2_RESULT.json");
const OUT_TEXT = join(root, "docs/platform/AIPIFY_STRIPE_LIVE_RO_RECONCILE_V2_RESULT.text");

function loadSecret() {
  let secret = process.env.STRIPE_SECRET_KEY?.trim() || "";
  if (!secret && existsSync(ENV_FILE)) {
    const raw = readFileSync(ENV_FILE, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*STRIPE_SECRET_KEY\s*=\s*(.*)\s*$/);
      if (m) {
        secret = m[1].replace(/^['"]|['"]$/g, "").trim();
        break;
      }
    }
  }
  return secret;
}

function redactSecret(msg) {
  return String(msg || "")
    .replace(/sk_live_[A-Za-z0-9]+/g, "sk_live_***")
    .replace(/rk_live_[A-Za-z0-9]+/g, "rk_live_***")
    .replace(/sk_test_[A-Za-z0-9]+/g, "sk_test_***")
    .replace(/rk_test_[A-Za-z0-9]+/g, "rk_test_***");
}

function hint(id) {
  if (!id) return null;
  if (id.length < 16) return `${id.slice(0, 6)}…`;
  return `${id.slice(0, 10)}…${id.slice(-4)}`;
}

function parseCommercialManifest() {
  const src = readFileSync(join(root, "lib/app-commerce/stripe-live-owner-price-manifest-v1.ts"), "utf8");
  const blocks = [...src.matchAll(/\{\s*manifestKey:\s*"([^"]+)"[\s\S]*?stripePriceId:\s*(null|"[^"]+")[\s\S]*?\}/g)];
  const rows = [];
  for (const b of blocks) {
    const body = b[0];
    const manifestKey = b[1];
    const priceRaw = b[2];
    const stripePriceId = priceRaw === "null" ? null : priceRaw.slice(1, -1);
    const displayProduct = (body.match(/displayProduct:\s*"([^"]+)"/) || [])[1] || manifestKey;
    const interval = (body.match(/interval:\s*"([^"]+)"/) || [])[1] || null;
    const unitAmountMinor = Number((body.match(/unitAmountMinor:\s*(\d+)/) || [])[1] || NaN);
    const capacityLabel = (body.match(/capacityLabel:\s*"([^"]+)"/) || [])[1] || "";
    rows.push({
      family: "commercial",
      manifestKey,
      displayProduct,
      capacityLabel,
      interval,
      currency: "NOK",
      unitAmountMinor,
      stripeProductId: null,
      stripePriceId,
    });
  }
  return rows;
}

function parseBookingRental() {
  const src = readFileSync(
    join(root, "lib/app-commerce/stripe-live-booking-rental-manifest-v1.ts"),
    "utf8",
  );
  const blocks = [...src.matchAll(/\{\s*family:\s*"(booking|rental)"[\s\S]*?stripePriceId:\s*"[^"]+"[\s\S]*?\}/g)];
  const rows = [];
  for (const b of blocks) {
    const body = b[0];
    const manifestKey = (body.match(/manifestKey:\s*"([^"]+)"/) || [])[1];
    const stripePriceId = (body.match(/stripePriceId:\s*"([^"]+)"/) || [])[1];
    if (!manifestKey || !stripePriceId) continue;
    rows.push({
      family: b[1],
      manifestKey,
      displayProduct: (body.match(/displayProduct:\s*"([^"]+)"/) || [])[1],
      capacityLabel: (body.match(/capacityLabel:\s*"([^"]+)"/) || [])[1] || "",
      interval: (body.match(/interval:\s*"([^"]+)"/) || [])[1],
      currency: "NOK",
      unitAmountMinor: Number((body.match(/unitAmountMinor:\s*(\d+)/) || [])[1] || NaN),
      stripeProductId: (() => {
        const m = body.match(/stripeProductId:\s*(null|"[^"]+")/);
        if (!m) return null;
        return m[1] === "null" ? null : m[1].slice(1, -1);
      })(),
      stripePriceId,
    });
  }
  return rows;
}

function parseStorage() {
  const src = readFileSync(join(root, "lib/app-commerce/stripe-live-storage-manifest-v2.ts"), "utf8");
  const blocks = [...src.matchAll(/\{\s*manifestKey:\s*"([^"]+)"[\s\S]*?stripePriceId:\s*(null|"[^"]+")[\s\S]*?\}/g)];
  const rows = [];
  for (const b of blocks) {
    const body = b[0];
    const stripePriceId = b[2] === "null" ? null : b[2].slice(1, -1);
    rows.push({
      family: "storage",
      manifestKey: b[1],
      displayProduct: (body.match(/displayProduct:\s*"([^"]+)"/) || [])[1] || b[1],
      capacityLabel: (body.match(/capacityLabel:\s*"([^"]+)"/) || [])[1] || "",
      interval: (body.match(/interval:\s*"([^"]+)"/) || [])[1],
      currency: "NOK",
      unitAmountMinor: Number((body.match(/unitAmountMinor:\s*(\d+)/) || [])[1] || NaN),
      stripeProductId: null,
      stripePriceId,
    });
  }
  return rows;
}

function parseSpacePacks() {
  const src = readFileSync(join(root, "lib/app-commerce/stripe-live-space-pack-manifest-v2.ts"), "utf8");
  const blocks = [...src.matchAll(/\{\s*manifestKey:\s*"([^"]+)"[\s\S]*?stripePriceId:\s*"([^"]+)"[\s\S]*?\}/g)];
  const rows = [];
  for (const b of blocks) {
    const body = b[0];
    rows.push({
      family: "space_pack",
      manifestKey: b[1],
      displayProduct: (body.match(/displayProduct:\s*"([^"]+)"/) || [])[1] || b[1],
      capacityLabel: (body.match(/capacityLabel:\s*"([^"]+)"/) || [])[1] || "",
      interval: (body.match(/interval:\s*"([^"]+)"/) || [])[1],
      currency: "NOK",
      unitAmountMinor: Number((body.match(/unitAmountMinor:\s*(\d+)/) || [])[1] || NaN),
      stripeProductId: (() => {
        const m = body.match(/stripeProductId:\s*"([^"]+)"/);
        return m ? m[1] : null;
      })(),
      stripePriceId: b[2],
    });
  }
  return rows;
}

async function retrievePrice(secret, priceId) {
  const res = await fetch(`https://api.stripe.com/v1/prices/${encodeURIComponent(priceId)}`, {
    headers: {
      Authorization: `Bearer ${secret}`,
    },
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: "invalid_json", message: redactSecret(text).slice(0, 200) };
  }
  if (!res.ok) {
    return {
      ok: false,
      reason: json.error?.code || `http_${res.status}`,
      message: redactSecret(json.error?.message || text).slice(0, 200),
      missingPermission: json.error?.code === "api_key_expired" ? "key" : null,
    };
  }
  return {
    ok: true,
    price: {
      id: json.id,
      livemode: json.livemode === true,
      active: json.active === true,
      currency: String(json.currency || "").toUpperCase(),
      unitAmount: typeof json.unit_amount === "number" ? json.unit_amount : null,
      type: json.type ?? null,
      recurringInterval: json.recurring?.interval ?? null,
      recurringIntervalCount:
        typeof json.recurring?.interval_count === "number" ? json.recurring.interval_count : null,
      taxBehavior: json.tax_behavior ?? null,
      productId: typeof json.product === "string" ? json.product : null,
      lookupKey: json.lookup_key ?? null,
    },
  };
}

function evaluate(row, price) {
  const failures = [];
  if (!price.livemode) failures.push("price_livemode_false");
  if (!price.active) failures.push("price_inactive");
  if (row.stripePriceId && price.id !== row.stripePriceId) failures.push("price_id_mismatch");
  if (price.currency !== "NOK") failures.push("currency_mismatch");
  if (price.unitAmount !== row.unitAmountMinor) failures.push("unit_amount_mismatch");
  if (row.interval === "one_time") {
    if (price.type !== "one_time") failures.push("type_not_one_time");
    if (price.recurringInterval != null) failures.push("recurring_present_on_one_time");
  } else if (row.interval === "month" || row.interval === "year") {
    if (price.recurringInterval !== row.interval) failures.push("interval_mismatch");
    if (price.recurringIntervalCount !== 1) failures.push("interval_count_mismatch");
  }
  if (row.stripeProductId && price.productId && price.productId !== row.stripeProductId) {
    failures.push("product_id_mismatch");
  }
  if (price.taxBehavior && price.taxBehavior !== "exclusive") {
    failures.push("tax_behavior_not_exclusive");
  }
  return failures;
}

function findOverlaps(rows) {
  const byPrice = new Map();
  for (const r of rows) {
    if (!r.stripePriceId) continue;
    if (!byPrice.has(r.stripePriceId)) byPrice.set(r.stripePriceId, []);
    byPrice.get(r.stripePriceId).push(r.manifestKey);
  }
  return [...byPrice.entries()]
    .filter(([, keys]) => keys.length > 1)
    .map(([priceId, keys]) => ({ priceIdHint: hint(priceId), keys }));
}

async function main() {
  const secret = loadSecret();
  const prefix = secret ? secret.slice(0, 8) : null;
  const modeOk = Boolean(secret && (secret.startsWith("rk_live_") || secret.startsWith("sk_live_")));

  const commercial = parseCommercialManifest();
  const bookingRental = parseBookingRental();
  const storage = parseStorage();
  const spacePacks = parseSpacePacks();
  const all = [...commercial, ...bookingRental, ...storage, ...spacePacks];
  const overlaps = findOverlaps(all);

  const report = {
    generatedAt: new Date().toISOString(),
    mode: "live_readonly",
    secretPresent: Boolean(secret),
    secretPrefix: prefix,
    secretLiveFormatOk: modeOk,
    expectedCommercial: 27,
    commercialParsed: commercial.length,
    expectedBookingRental: 24,
    bookingRentalParsed: bookingRental.length,
    expectedStorage: 12,
    storageParsed: storage.length,
    expectedSpacePack: 4,
    spacePackParsed: spacePacks.length,
    expectedTotalUniquePrices: null,
    overlaps,
    stripeWrites: false,
    rows: [],
    summary: {
      pass: 0,
      fail: 0,
      missingId: 0,
      retrieveError: 0,
      blocked: false,
      blockReason: null,
    },
  };

  if (!secret) {
    report.summary.blocked = true;
    report.summary.blockReason = "secret_missing_in_agent_shell";
  } else if (!modeOk) {
    report.summary.blocked = true;
    report.summary.blockReason = "secret_not_live_format";
  }

  if (!report.summary.blocked) {
    for (const row of all) {
      if (!row.stripePriceId) {
        report.summary.missingId += 1;
        report.rows.push({
          family: row.family,
          manifestKey: row.manifestKey,
          status: "missing_price_id",
          expectedMinor: row.unitAmountMinor,
          expectedInterval: row.interval,
          priceIdHint: null,
          failures: ["stripe_price_id_null"],
        });
        continue;
      }
      const retrieved = await retrievePrice(secret, row.stripePriceId);
      if (!retrieved.ok) {
        report.summary.retrieveError += 1;
        report.rows.push({
          family: row.family,
          manifestKey: row.manifestKey,
          status: "retrieve_error",
          expectedMinor: row.unitAmountMinor,
          expectedInterval: row.interval,
          priceIdHint: hint(row.stripePriceId),
          reason: retrieved.reason,
          message: retrieved.message,
          failures: [retrieved.reason],
        });
        continue;
      }
      const failures = evaluate(row, retrieved.price);
      const status = failures.length === 0 ? "pass" : "fail";
      if (status === "pass") report.summary.pass += 1;
      else report.summary.fail += 1;
      report.rows.push({
        family: row.family,
        manifestKey: row.manifestKey,
        status,
        expectedMinor: row.unitAmountMinor,
        expectedInterval: row.interval,
        priceIdHint: hint(retrieved.price.id),
        productIdHint: hint(retrieved.price.productId),
        actual: {
          livemode: retrieved.price.livemode,
          active: retrieved.price.active,
          currency: retrieved.price.currency,
          unitAmount: retrieved.price.unitAmount,
          type: retrieved.price.type,
          interval: retrieved.price.recurringInterval,
          intervalCount: retrieved.price.recurringIntervalCount,
          taxBehavior: retrieved.price.taxBehavior,
          lookupKey: retrieved.price.lookupKey,
        },
        failures,
      });
      // gentle rate limit
      await new Promise((r) => setTimeout(r, 80));
    }
  }

  const uniqueIds = new Set(all.map((r) => r.stripePriceId).filter(Boolean));
  report.expectedTotalUniquePrices = uniqueIds.size;

  writeFileSync(OUT, JSON.stringify(report, null, 2) + "\n");

  const lines = [];
  lines.push("AIPIFY_STRIPE_LIVE_RO_RECONCILE_V2_RESULT");
  const verdict =
    report.summary.blocked
      ? "BLOCKED"
      : report.summary.fail > 0 || report.summary.retrieveError > 0
        ? "FAIL"
        : report.summary.missingId > 0
          ? "PARTIAL_PASS"
          : "PASS";
  lines.push(`VERDICT=${verdict}`);
  lines.push(
    `VERDICT_NOTE=${report.summary.blocked ? report.summary.blockReason : `${report.summary.pass} LIVE retrieves PASS; ${report.summary.missingId ? `${report.summary.missingId} missing declared price_id` : "all declared IDs verified"}. commercial+booking/rental+storage+space_pack. stripeWrites=false`}`,
  );
  lines.push(
    "MANIFEST_SOURCE=owner_v1+booking_rental_v1+storage_v2+space_pack_v2",
  );
  lines.push(
    `OVERLAP_MATRIX=${all.length}_rows_${report.expectedTotalUniquePrices}_unique_price_ids_${report.overlaps.length}_id_overlaps`,
  );
  lines.push(`generatedAt=${report.generatedAt}`);
  lines.push(`secretPresent=${report.secretPresent} secretLiveFormatOk=${report.secretLiveFormatOk}`);
  lines.push(`blocked=${report.summary.blocked} blockReason=${report.summary.blockReason || "none"}`);
  lines.push(
    `commercial=${report.commercialParsed}/${report.expectedCommercial} bookingRental=${report.bookingRentalParsed}/${report.expectedBookingRental} storage=${report.storageParsed}/${report.expectedStorage} spacePack=${report.spacePackParsed}/${report.expectedSpacePack}`,
  );
  lines.push(
    `uniquePriceIds=${report.expectedTotalUniquePrices} overlaps=${report.overlaps.length}`,
  );
  lines.push(
    `pass=${report.summary.pass} fail=${report.summary.fail} missingId=${report.summary.missingId} retrieveError=${report.summary.retrieveError}`,
  );
  lines.push("stripeWrites=false");
  lines.push("---");
  for (const r of report.rows) {
    lines.push(
      [
        r.status,
        r.family,
        r.manifestKey,
        r.priceIdHint || "no_id",
        `exp=${r.expectedMinor}/${r.expectedInterval}`,
        r.failures?.length ? `failures=${r.failures.join("|")}` : "ok",
      ].join("\t"),
    );
  }
  if (report.overlaps.length) {
    lines.push("--- OVERLAPS ---");
    for (const o of report.overlaps) {
      lines.push(`${o.priceIdHint}: ${o.keys.join(", ")}`);
    }
  }
  writeFileSync(OUT_TEXT, lines.join("\n") + "\n");
  console.log(lines.slice(0, 12).join("\n"));
  console.log(`wrote ${OUT_TEXT}`);
  if (report.summary.blocked) process.exitCode = 2;
}

main().catch((e) => {
  console.error(redactSecret(e?.message || String(e)));
  process.exit(1);
});
