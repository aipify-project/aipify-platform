#!/usr/bin/env node
/**
 * Staging Core postchecks after YES_SP_SELLER_INVITE_WRITER_STAGING
 * + YES_SP_MERCHANT_PRODUCT_VARIANTS_JSON_STAGING.
 * Uses Management API + JWT claim set_config (same pattern as other staging scripts).
 * Does NOT send email. Does NOT touch Production.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "../..");
const STAGING = "auedugihkduoaikfusqe";
const ORG = "063c4962-5c3e-4137-88c4-cc304004a436";
const AUTH = "16649acd-2e18-49b8-965d-1cb10c54f6a3";
const PROGRAM = "df3c8a55-6865-4336-901a-25f886f6a4ed";

function token() {
  return (
    process.env.SUPABASE_ACCESS_TOKEN?.trim() ||
    fs.readFileSync(path.join(os.homedir(), ".supabase/access-token"), "utf8").trim()
  );
}

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${STAGING}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL ${res.status}: ${text.slice(0, 800)}`);
  return text ? JSON.parse(text) : [];
}

function pick(rows, key) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return rows[0]?.[key] ?? rows[0];
}

function rec(name, status, detail) {
  console.log(`${status}\t${name}\t${detail}`);
  if (status === "FAIL") process.exitCode = 1;
}

function lit(v) {
  return String(v).replace(/'/g, "''");
}

async function asOwner(body) {
  return sql(`
    select set_config('request.jwt.claim.sub', '${AUTH}', true);
    select set_config('request.jwt.claim.role', 'authenticated', true);
    select set_config('request.jwt.claims', '{"sub":"${AUTH}","role":"authenticated"}', true);
    ${body}
  `);
}

const results = [];

// 1) Presence
const presence = pick(
  await sql(`select jsonb_build_object(
    'invite_table', to_regclass('public.sales_partner_seller_invitations') is not null,
    'create', (select count(*)>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='create_sales_partner_seller_invitation'),
    'accept', (select count(*)>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='accept_sales_partner_seller_invitation'),
    'list', (select count(*)>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='list_sales_partner_seller_invitations'),
    'revoke', (select count(*)>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='revoke_sales_partner_seller_invitation'),
    'variants_json', exists (select 1 from information_schema.columns where table_schema='public' and table_name='sales_partner_merchant_products' and column_name='variants_json'),
    'set_variants', (select count(*)>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='set_sales_partner_merchant_product_variants')
  ) as r`),
  "r",
);
const p = typeof presence === "string" ? JSON.parse(presence) : presence;
for (const [k, v] of Object.entries(p)) {
  rec(`PRESENCE_${k}`, v === true ? "PASS" : "FAIL", String(v));
}

// 2) Create invite
const email = `sp-invite-postcheck-${Date.now()}@example.com`;
const rawToken = crypto.randomBytes(32).toString("base64url");
const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
const idem = `postcheck-create-${Date.now()}`;

const createRows = await asOwner(`
  select public.create_sales_partner_seller_invitation(
    '${lit(email)}',
    'Postcheck Seller',
    'staging postcheck',
    '${lit(tokenHash)}',
    '${lit(idem)}'
  ) as result;
`);
const create = pick(createRows, "result");
const createObj = typeof create === "string" ? JSON.parse(create) : create;
const createOk = createObj?.ok === true && createObj?.persisted === true;
rec(
  "CREATE_INVITE",
  createOk ? "PASS" : "FAIL",
  JSON.stringify(createObj)?.slice(0, 400),
);
results.push({ createObj, rawToken, tokenHash, email });

if (!createOk) {
  console.error("Stopping after create failure");
  process.exit(1);
}

const invitationId = createObj.invitation_id;
const delivery = createObj.delivery_status;
rec(
  "CREATE_DELIVERY_NOT_SENT",
  delivery === "not_sent" ? "PASS" : "FAIL",
  String(delivery),
);

// 3) Duplicate pending
const dupHash = crypto.createHash("sha256").update(rawToken + "-dup").digest("hex");
const dupRows = await asOwner(`
  select public.create_sales_partner_seller_invitation(
    '${lit(email)}',
    'Postcheck Seller',
    null,
    '${lit(dupHash)}',
    '${lit(idem)}-dup'
  ) as result;
`);
const dup = pick(dupRows, "result");
const dupObj = typeof dup === "string" ? JSON.parse(dup) : dup;
rec(
  "DUPLICATE_PENDING",
  dupObj?.reason === "duplicate_pending_invitation" || dupObj?.duplicate === true || dupObj?.ok === false
    ? "PASS"
    : "FAIL",
  JSON.stringify(dupObj)?.slice(0, 400),
);

// 4) List pending
const listRows = await asOwner(`
  select public.list_sales_partner_seller_invitations('pending') as result;
`);
const list = pick(listRows, "result");
const listObj = typeof list === "string" ? JSON.parse(list) : list;
const listed = Array.isArray(listObj?.rows)
  ? listObj.rows.some((r) => r.id === invitationId || r.invitee_email === email)
  : false;
rec("LIST_PENDING", listObj?.ok === true && listed ? "PASS" : "FAIL", `rows=${listObj?.rows?.length ?? 0}`);

// 5) Accept with valid hash (as invitee — use same auth for membership create if RPC allows)
const acceptRows = await asOwner(`
  select public.accept_sales_partner_seller_invitation('${lit(tokenHash)}') as result;
`);
const accept = pick(acceptRows, "result");
const acceptObj = typeof accept === "string" ? JSON.parse(accept) : accept;
rec(
  "ACCEPT_TOKEN",
  acceptObj?.ok === true ? "PASS" : "FAIL",
  JSON.stringify(acceptObj)?.slice(0, 500),
);

// 6) Variants: find or skip if no product
const productRows = await asOwner(`
  select public.list_sales_partner_merchant_products('tenant_commercial', false) as result;
`);
const products = pick(productRows, "result");
const productsObj = typeof products === "string" ? JSON.parse(products) : products;
const productId =
  Array.isArray(productsObj?.rows) && productsObj.rows[0]?.id
    ? productsObj.rows[0].id
    : Array.isArray(productsObj?.products) && productsObj.products[0]?.id
      ? productsObj.products[0].id
      : null;

if (!productId) {
  rec("VARIANTS_SET", "SKIP", "no merchant product rows for tenant");
} else {
  const variantsJson = {
    options: [{ optionKey: "billing", label: "Billing", values: [{ valueKey: "monthly", label: "Monthly" }, { valueKey: "annual", label: "Annual" }] }],
    variants: [
      {
        variantKey: "monthly",
        optionValues: { billing: "monthly" },
        currency: "NOK",
        referencePriceMajor: 990,
        commissionMode: "fixed",
        fixedAmountMajor: 100,
        percentRate: null,
      },
      {
        variantKey: "annual",
        optionValues: { billing: "annual" },
        currency: "NOK",
        referencePriceMajor: 9900,
        commissionMode: "percent",
        fixedAmountMajor: null,
        percentRate: 10,
      },
    ],
  };
  const setRows = await asOwner(`
    select public.set_sales_partner_merchant_product_variants(
      '${lit(productId)}'::uuid,
      '${lit(JSON.stringify(variantsJson))}'::jsonb,
      'postcheck-variants-${Date.now()}'
    ) as result;
  `);
  const set = pick(setRows, "result");
  const setObj = typeof set === "string" ? JSON.parse(set) : set;
  rec(
    "VARIANTS_SET",
    setObj?.ok === true && setObj?.persisted === true ? "PASS" : "FAIL",
    JSON.stringify(setObj)?.slice(0, 500),
  );

  const reloadRows = await asOwner(`
    select public.list_sales_partner_merchant_products('tenant_commercial', false) as result;
  `);
  const reload = pick(reloadRows, "result");
  const reloadObj = typeof reload === "string" ? JSON.parse(reload) : reload;
  const rows = reloadObj?.rows ?? reloadObj?.products ?? [];
  const row = Array.isArray(rows) ? rows.find((r) => r.id === productId) : null;
  const vj = row?.variants_json ?? row?.variantsJson;
  const hasMonthly =
    vj &&
    JSON.stringify(vj).includes("monthly") &&
    JSON.stringify(vj).includes("annual");
  rec("VARIANTS_RELOAD", hasMonthly ? "PASS" : "FAIL", hasMonthly ? "monthly+annual present" : JSON.stringify(vj)?.slice(0, 300));
}

// 7) Revoke a fresh invite (new email)
const revokeEmail = `sp-invite-revoke-${Date.now()}@example.com`;
const revokeRaw = crypto.randomBytes(32).toString("base64url");
const revokeHash = crypto.createHash("sha256").update(revokeRaw).digest("hex");
const revokeCreate = await asOwner(`
  select public.create_sales_partner_seller_invitation(
    '${lit(revokeEmail)}', null, null, '${lit(revokeHash)}', 'postcheck-revoke-${Date.now()}'
  ) as result;
`);
const rc = pick(revokeCreate, "result");
const rcObj = typeof rc === "string" ? JSON.parse(rc) : rc;
if (rcObj?.invitation_id) {
  const rev = await asOwner(`
    select public.revoke_sales_partner_seller_invitation('${lit(rcObj.invitation_id)}'::uuid, true) as result;
  `);
  const revObjRaw = pick(rev, "result");
  const revObj = typeof revObjRaw === "string" ? JSON.parse(revObjRaw) : revObjRaw;
  rec("REVOKE", revObj?.ok === true ? "PASS" : "FAIL", JSON.stringify(revObj)?.slice(0, 300));
} else {
  rec("REVOKE", "FAIL", JSON.stringify(rcObj)?.slice(0, 300));
}

console.log(`ORG=${ORG} PROGRAM=${PROGRAM} AUTH=${AUTH}`);
console.log(`evidence_dir=${path.relative(ROOT, __dirname)}`);
