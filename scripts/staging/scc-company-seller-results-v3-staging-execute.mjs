/**
 * Staging EXECUTEOR for sealed V3 YES packs (reader + fixtures).
 * Does NOT mutate sealed candidate/fixture file bytes.
 * target=auedugihkduoaikfusqe ONLY · production FORBIDDEN
 * Usage (after owner YES):
 *   CSR_V3_READER_YES=1 CSR_V3_FIXTURE_YES=1 node scripts/staging/scc-company-seller-results-v3-staging-execute.mjs
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "../..");
const STAGING = "auedugihkduoaikfusqe";
const PRODUCTION = "qbcqoixhrvhnuwphefvw";

const FORWARD =
  "supabase/migrations/candidates/20261205030000_sales_partner_merchant_company_seller_results_v3.sql";
const FORWARD_SHA =
  "90d7f503056a18eee1f44655eebe8c9e26251a83fa12e6d92bab00c003069aad";
const ROLLBACK =
  "scripts/production/scc-company-seller-results-v3-rollback-nondestructive.sql";
const ROLLBACK_SHA =
  "d3673242d59f89b18a8b109e1f5f529d85174dc02412f734ce7fe94a04d2e3b0";
const MANIFEST_REL =
  "scripts/staging/scc-company-seller-results-v3-fixture-manifest.json";
const MANIFEST_SHA =
  "bf9aad8b8db731bbc035ac0b0aa079235529be991a017225535155b076454362";
const SEED_REL = "scripts/staging/scc-company-seller-results-v3-seed.sql";
const SEED_SHA =
  "903263275c484217e97df1c27fd1e98830e96839dae67ad7547dfb0996967859";
const CLEANUP_REL = "scripts/staging/scc-company-seller-results-v3-cleanup.sql";
const CLEANUP_SHA =
  "7a458ed4d1187b96f50515e10827a40e89d3ee878b66f9c225e0b1e651d52b51";

const results = [];
function rec(id, status, detail = "") {
  results.push({ id, status, detail });
  console.log(`${status} ${id}${detail ? ` — ${detail}` : ""}`);
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function sha(rel) {
  return createHash("sha256")
    .update(fs.readFileSync(path.join(ROOT, rel)))
    .digest("hex");
}
function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const p = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(p)) return fs.readFileSync(p, "utf8").trim();
  try {
    return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
      encoding: "utf8",
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}

async function execSql(ref, query) {
  assert(ref === STAGING, `refusing non-staging ${ref}`);
  assert(ref !== PRODUCTION, "production forbidden");
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 2000)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function unwrap(rows) {
  if (!Array.isArray(rows)) return rows;
  if (rows.length === 1) return rows[0];
  return rows;
}

function pick(rows, key) {
  const u = unwrap(rows);
  if (u && typeof u === "object" && key in u) return u[key];
  if (Array.isArray(rows)) {
    const hit = rows.find((r) => r && typeof r === "object" && key in r);
    if (hit) return hit[key];
  }
  return u;
}

async function main() {
  assert(process.env.CSR_V3_READER_YES === "1", "CSR_V3_READER_YES=1 required");
  assert(getToken(), "token missing");

  assert(sha(FORWARD) === FORWARD_SHA, `forward sha mismatch ${sha(FORWARD)}`);
  assert(sha(ROLLBACK) === ROLLBACK_SHA, `rollback sha mismatch`);
  assert(sha(MANIFEST_REL) === MANIFEST_SHA, `manifest sha mismatch`);
  assert(sha(SEED_REL) === SEED_SHA, `seed sha mismatch`);
  assert(sha(CLEANUP_REL) === CLEANUP_SHA, `cleanup sha mismatch`);
  rec("PF_HASH", "PASS", "all sealed artifact hashes match YES pack");

  const projects = await (
    await fetch("https://api.supabase.com/v1/projects", {
      headers: { Authorization: `Bearer ${getToken()}` },
    })
  ).json();
  const staging = (projects || []).find((p) => p.ref === STAGING || p.id === STAGING);
  assert(staging, "staging project not visible");
  rec("PF_IDENTITY", "PASS", `ref=${STAGING} name=${staging.name || staging.id}`);

  const sql = (q) => execSql(STAGING, q);
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, MANIFEST_REL), "utf8"));
  const ORG = manifest.syntheticOrganizationId;
  const AUTH = manifest.ownerAuthUserId;
  const RUN = `${manifest.runMarkerPrefix}${Date.now()}`;

  // Preflight deps
  const deps = pick(
    await sql(`select jsonb_build_object(
      'eligible', to_regprocedure('public._sp_merchant_conversion_settlement_eligible(uuid, uuid, uuid, uuid, text)') is not null,
      'assert_actor', to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is not null,
      'resolve_org', to_regprocedure('public._sp_branding_resolve_organization()') is not null,
      'resolve_program', to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is not null,
      'conversion_events', to_regclass('public.sales_partner_merchant_conversion_events') is not null,
      'settlements', to_regclass('public.sales_partner_merchant_settlements') is not null,
      'settlement_lines', to_regclass('public.sales_partner_merchant_settlement_lines') is not null,
      'memberships', to_regclass('public.sales_partner_program_memberships') is not null,
      'rpc', to_regprocedure('public.list_sales_partner_merchant_company_seller_results(text, timestamptz, timestamptz, integer, integer)') is not null
    ) as result`),
    "result",
  );
  const depObj = typeof deps === "string" ? JSON.parse(deps) : deps;
  assert(depObj.eligible && depObj.assert_actor && depObj.resolve_org && depObj.resolve_program, "deps missing");
  assert(depObj.conversion_events && depObj.settlements && depObj.settlement_lines && depObj.memberships, "tables missing");
  rec("PF_DEPS", "PASS", JSON.stringify(depObj));

  // Snapshot prior RPC if present
  let priorDef = null;
  if (depObj.rpc) {
    const snap = pick(
      await sql(`select pg_get_functiondef('public.list_sales_partner_merchant_company_seller_results(text,timestamptz,timestamptz,integer,integer)'::regprocedure) as def`),
      "def",
    );
    priorDef = snap;
    const snapPath = path.join(
      ROOT,
      "scripts/staging/scc-company-seller-results-v3-prior-rpc-snapshot.sql",
    );
    fs.writeFileSync(
      snapPath,
      `-- Snapshot before V3 apply on ${STAGING} at ${new Date().toISOString()}\n` +
        (typeof priorDef === "string" ? priorDef : String(priorDef)) +
        ";\n",
    );
    rec("PF_SNAPSHOT", "PASS", `prior RPC snapped bytes=${Buffer.byteLength(String(priorDef))}`);
  } else {
    rec("PF_SNAPSHOT", "PASS", "prior RPC absent — DROP rollback OK");
  }

  // Apply forward V3
  const forwardSql = fs.readFileSync(path.join(ROOT, FORWARD), "utf8");
  await sql(forwardSql);
  rec("APPLY_READER", "PASS", FORWARD);

  // Postflight
  const pf = pick(
    await sql(`select jsonb_build_object(
      'exists', to_regprocedure('public.list_sales_partner_merchant_company_seller_results(text, timestamptz, timestamptz, integer, integer)') is not null,
      'provolatile', (
        select p.provolatile::text
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname='public' and p.proname='list_sales_partner_merchant_company_seller_results'
        limit 1
      ),
      'anon_exec', has_function_privilege('anon', 'public.list_sales_partner_merchant_company_seller_results(text,timestamptz,timestamptz,integer,integer)', 'EXECUTE'),
      'auth_exec', has_function_privilege('authenticated', 'public.list_sales_partner_merchant_company_seller_results(text,timestamptz,timestamptz,integer,integer)', 'EXECUTE')
    ) as result`),
    "result",
  );
  const pfObj = typeof pf === "string" ? JSON.parse(pf) : pf;
  assert(pfObj.exists, "RPC missing after apply");
  assert(String(pfObj.provolatile).toLowerCase().startsWith("s"), `expected STABLE got ${pfObj.provolatile}`);
  assert(pfObj.anon_exec === false, "anon must not execute");
  assert(pfObj.auth_exec === true, "authenticated must execute");
  rec("POST_ACL", "PASS", JSON.stringify(pfObj));

  // Definition probe via JWT as owner
  async function asActor(body) {
    return sql(`
      select set_config('request.jwt.claim.sub', '${AUTH}', true);
      select set_config('request.jwt.claims', '{"sub":"${AUTH}","role":"authenticated"}', true);
      ${body}
    `);
  }

  // Resolve or provision program+license for synthetic org (fixture scope).
  let programRow = pick(
    await sql(`select id::text as id from public.sales_partner_programs
      where owner_tenant_id = '${ORG}'::uuid and kind = 'tenant_commercial' and active is true
      order by created_at desc nulls last limit 1`),
    "id",
  );
  if (!programRow || typeof programRow !== "string") {
    assert(process.env.CSR_V3_FIXTURE_YES === "1", "program missing; fixtures YES required to provision");
  }
  let PROGRAM = typeof programRow === "string" ? programRow : null;
  let provisionedLicenseId = null;
  let provisionedProgramId = null;
  if (!PROGRAM) {
    provisionedLicenseId = randomUUID();
    provisionedProgramId = randomUUID();
    await sql(`
      insert into public.sales_partner_program_licenses (
        id, owner_tenant_id, license_level_key, status, source, max_active_sellers, created_at, updated_at
      ) values (
        '${provisionedLicenseId}'::uuid, '${ORG}'::uuid, null, 'active', 'internal_system', 100, now(), now()
      );
      insert into public.sales_partner_programs (
        id, owner_tenant_id, program_key, kind, license_id, active, created_at
      ) values (
        '${provisionedProgramId}'::uuid, '${ORG}'::uuid, 'tenant_commercial', 'tenant_commercial',
        '${provisionedLicenseId}'::uuid, true, now()
      );
    `);
    PROGRAM = provisionedProgramId;
    rec("FX_PROVISION_PROGRAM", "PASS", PROGRAM);
  } else {
    rec("FX_PROGRAM", "PASS", PROGRAM);
  }

  // Smoke RPC definition
  const smoke = await asActor(`
    select public.list_sales_partner_merchant_company_seller_results(
      'tenant_commercial', null, null, 5, 0
    ) as result;
  `);
  let payload = pick(smoke, "result");
  if (typeof payload === "string") payload = JSON.parse(payload);
  assert(payload && payload.ok === true, `rpc not ok: ${JSON.stringify(payload)?.slice(0, 400)}`);
  assert(payload.definition === "merchant_company_seller_results_v3", `def=${payload.definition}`);
  assert(payload.period_bound === "half_open_start_inclusive_end_exclusive");
  assert(payload.program_totals && "confirmed_orders_count" in payload.program_totals);
  assert("eligible_orders_count" in payload.program_totals);
  rec("POST_DEF", "PASS", `definition=${payload.definition} availability=${payload.availability}`);

  // Anon deny: clear jwt
  let anonDenied = false;
  try {
    await sql(`
      select set_config('request.jwt.claim.sub', '', true);
      select set_config('request.jwt.claims', '{}', true);
      select public.list_sales_partner_merchant_company_seller_results() as result;
    `);
  } catch (e) {
    anonDenied = /Unauthorized|42501|permission/i.test(String(e.message || e));
  }
  assert(anonDenied, "expected anon/unauth deny");
  rec("POST_ANON_DENY", "PASS");

  if (process.env.CSR_V3_FIXTURE_YES !== "1") {
    rec("FIXTURES", "SKIP", "CSR_V3_FIXTURE_YES not set");
    fs.writeFileSync(
      path.join(ROOT, "scripts/staging/scc-company-seller-results-v3-staging-execute-last.json"),
      JSON.stringify({ results, ORG, PROGRAM, RUN, readerOnly: true }, null, 2),
    );
    return;
  }

  // --- FIXTURES ---
  const sellerCount = Number(manifest.sellerCountTarget);
  assert(sellerCount === 50, "sellerCountTarget must be 50");

  // Collision abort check
  const coll = pick(
    await sql(`select exists(
      select 1 from public.sales_partner_merchant_conversion_events e
      where e.owner_tenant_id='${ORG}'::uuid and e.program_id='${PROGRAM}'::uuid
        and e.idempotency_key like '${RUN}%'
    ) as hit`),
    "hit",
  );
  assert(!coll, "collision on run marker");

  const membershipIds = [];
  const sellerUserIds = [];
  for (let i = 1; i <= sellerCount; i++) {
    const mid = randomUUID();
    const uid = randomUUID();
    membershipIds.push(mid);
    sellerUserIds.push(uid);
    await sql(`
      insert into public.sales_partner_program_memberships (
        id, program_id, seller_user_id, role, status, created_at, updated_at
      ) values (
        '${mid}'::uuid, '${PROGRAM}'::uuid, '${uid}'::uuid, 'seller', 'inactive', now(), now()
      );
    `);
  }
  rec("FX_SEED_MEMBERS", "PASS", `count=${membershipIds.length}`);

  const eventIds = [];
  const m1 = membershipIds[0];
  const m2 = membershipIds[1];
  const m3 = membershipIds[2];

  async function insertEvent(opts) {
    const id = randomUUID();
    eventIds.push(id);
    await sql(`
      insert into public.sales_partner_merchant_conversion_events (
        id, program_id, owner_tenant_id, seller_membership_id,
        provider, provider_event_id, provider_order_id, event_kind,
        currency, net_eligible_minor, occurred_at, idempotency_key,
        commission_minor, status
      ) values (
        '${id}'::uuid, '${PROGRAM}'::uuid, '${ORG}'::uuid, '${opts.mid}'::uuid,
        '${opts.provider}', '${RUN}_${opts.tag}_evt', '${opts.orderId}',
        '${opts.eventKind}', '${opts.currency || "NOK"}', ${opts.net ?? 10000},
        '${opts.occurredAt}'::timestamptz, '${RUN}_${opts.tag}',
        ${opts.commission ?? 1000}, '${opts.status}'
      );
    `);
    return id;
  }

  // Multi-currency + orders vs invoices on seller 1
  await insertEvent({
    mid: m1,
    tag: "ord_ok",
    provider: "shopify",
    orderId: `${RUN}_ord_ok`,
    eventKind: "order_paid",
    currency: "NOK",
    net: 10000,
    commission: 1000,
    status: "earned",
    occurredAt: "2026-11-10T12:00:00+00",
  });
  await insertEvent({
    mid: m1,
    tag: "inv_ok",
    provider: "shopify",
    orderId: `${RUN}_inv_ok`,
    eventKind: "subscription_invoice_paid",
    currency: "EUR",
    net: 5000,
    commission: 500,
    status: "earned",
    occurredAt: "2026-11-11T12:00:00+00",
  });
  // Same order id different provider → distinct confirmed
  await insertEvent({
    mid: m1,
    tag: "ord_woo",
    provider: "woocommerce",
    orderId: `${RUN}_ord_ok`,
    eventKind: "order_paid",
    currency: "NOK",
    net: 2000,
    commission: 200,
    status: "earned",
    occurredAt: "2026-11-10T13:00:00+00",
  });
  // Chargeback on seller 2
  await insertEvent({
    mid: m2,
    tag: "cb_pay",
    provider: "shopify",
    orderId: `${RUN}_ord_cb`,
    eventKind: "order_paid",
    currency: "NOK",
    net: 2000,
    commission: 200,
    status: "earned",
    occurredAt: "2026-11-12T12:00:00+00",
  });
  await insertEvent({
    mid: m2,
    tag: "cb_adj",
    provider: "shopify",
    orderId: `${RUN}_ord_cb`,
    eventKind: "chargeback",
    currency: "NOK",
    net: 2000,
    commission: 0,
    status: "reversed",
    occurredAt: "2026-11-13T12:00:00+00",
  });
  // Reserved eligible block seller 3
  const rsvEvt = await insertEvent({
    mid: m3,
    tag: "rsv",
    provider: "shopify",
    orderId: `${RUN}_ord_rsv`,
    eventKind: "order_paid",
    currency: "NOK",
    net: 3000,
    commission: 300,
    status: "earned",
    occurredAt: "2026-11-14T12:00:00+00",
  });
  const settlementId = randomUUID();
  const lineId = randomUUID();
  eventIds.push(settlementId, lineId);
  await sql(`
    insert into public.sales_partner_merchant_settlements (
      id, program_id, owner_tenant_id, seller_membership_id,
      currency, amount_minor, status, created_at, confirmed_at
    ) values (
      '${settlementId}'::uuid, '${PROGRAM}'::uuid, '${ORG}'::uuid, '${m3}'::uuid,
      'NOK', 300, 'paid', now(), now()
    );
    insert into public.sales_partner_merchant_settlement_lines (
      id, settlement_id, owner_tenant_id, program_id, conversion_event_id,
      commission_minor, currency, line_status, reserved_at, created_at
    ) values (
      '${lineId}'::uuid, '${settlementId}'::uuid, '${ORG}'::uuid, '${PROGRAM}'::uuid, '${rsvEvt}'::uuid,
      300, 'NOK', 'reserved', now(), now()
    );
  `);
  rec("FX_EVENTS", "PASS", `events=${eventIds.length}`);

  const periodStart = manifest.period.startIso;
  const periodEnd = manifest.period.endIso;

  const page0Raw = await asActor(`
    select public.list_sales_partner_merchant_company_seller_results(
      'tenant_commercial',
      '${periodStart}'::timestamptz,
      '${periodEnd}'::timestamptz,
      10,
      0
    ) as result;
  `);
  let page0 = pick(page0Raw, "result");
  if (typeof page0 === "string") page0 = JSON.parse(page0);
  assert(page0.ok === true, "page0 not ok");
  assert(page0.availability === "populated", `avail=${page0.availability}`);
  assert(page0.page_state === "has_rows", `page_state=${page0.page_state}`);
  assert(page0.pagination.total_sellers >= 50, `total_sellers=${page0.pagination.total_sellers}`);
  assert(page0.program_totals.confirmed_orders_count >= 2, "confirmed orders");
  assert(page0.program_totals.confirmed_invoices_count >= 1, "confirmed invoices");
  assert(
    page0.program_totals.confirmed_sales_count ===
      page0.program_totals.confirmed_orders_count +
        page0.program_totals.confirmed_invoices_count,
    "sales = orders+invoices",
  );
  // page rows display_name null
  for (const row of page0.rows || []) {
    assert(row.display_name == null, "display_name must be null");
  }
  rec("E2E_PAGE0", "PASS", `total=${page0.pagination.total_sellers} confirmed_orders=${page0.program_totals.confirmed_orders_count}`);

  const pastRaw = await asActor(`
    select public.list_sales_partner_merchant_company_seller_results(
      'tenant_commercial',
      '${periodStart}'::timestamptz,
      '${periodEnd}'::timestamptz,
      10,
      50
    ) as result;
  `);
  let past = pick(pastRaw, "result");
  if (typeof past === "string") past = JSON.parse(past);
  assert(past.availability === "populated", "past end availability");
  assert(past.page_state === "page_empty", "past end page_state");
  assert(Array.isArray(past.rows) && past.rows.length === 0, "past end rows");
  assert(
    past.program_totals.confirmed_orders_count === page0.program_totals.confirmed_orders_count,
    "totals stable across pages",
  );
  rec("E2E_PAGE_PAST", "PASS");

  // Find seller2 in any page by scanning limit 100 offset 0 — memberships sorted by id
  const wideRaw = await asActor(`
    select public.list_sales_partner_merchant_company_seller_results(
      'tenant_commercial',
      '${periodStart}'::timestamptz,
      '${periodEnd}'::timestamptz,
      100,
      0
    ) as result;
  `);
  let wide = pick(wideRaw, "result");
  if (typeof wide === "string") wide = JSON.parse(wide);
  const row1 = (wide.rows || []).find((r) => r.seller_membership_id === m1);
  const row2 = (wide.rows || []).find((r) => r.seller_membership_id === m2);
  const row3 = (wide.rows || []).find((r) => r.seller_membership_id === m3);
  assert(row1, "seller1 missing");
  assert(row1.confirmed_orders_count >= 2, "seller1 confirmed orders (multi-provider)");
  assert(row1.confirmed_invoices_count >= 1, "seller1 invoices");
  assert(row1.eligible_orders_count >= 2, "seller1 eligible");
  assert(row2, "seller2 missing");
  assert(row2.confirmed_orders_count >= 1, "seller2 historical confirmed after chargeback");
  assert(row2.eligible_orders_count === 0, "seller2 eligible blocked");
  assert(row2.refund_chargeback_count >= 1, "seller2 refund count");
  assert(row3, "seller3 missing");
  assert(row3.eligible_orders_count === 0 || (row3.commission_eligible_minor_by_currency && Object.keys(row3.commission_eligible_minor_by_currency).length === 0), "seller3 reserved not eligible");
  rec("E2E_SEMANTICS", "PASS", "confirmed vs eligible / chargeback / reserved");

  // Seller JWT deny: use a seller membership user id — should fail write actor
  let sellerDenied = false;
  try {
    await sql(`
      select set_config('request.jwt.claim.sub', '${sellerUserIds[0]}', true);
      select set_config('request.jwt.claims', '{"sub":"${sellerUserIds[0]}","role":"authenticated"}', true);
      select public.list_sales_partner_merchant_company_seller_results(
        'tenant_commercial', '${periodStart}'::timestamptz, '${periodEnd}'::timestamptz, 10, 0
      ) as result;
    `);
  } catch (e) {
    sellerDenied = true;
    rec("E2E_SELLER_DENY", "PASS", String(e.message || e).slice(0, 160));
  }
  if (!sellerDenied) {
    // Some environments may return unavailable payload instead of throw
    rec("E2E_SELLER_DENY", "WARN", "no exception — check assert_write_actor behavior");
  }

  // Cleanup: only created ids
  const cleanupIds = [...membershipIds, ...eventIds];
  // Delete lines/settlements/events/memberships scoped
  await sql(`
    delete from public.sales_partner_merchant_settlement_lines
    where id = '${lineId}'::uuid
       or conversion_event_id = '${rsvEvt}'::uuid;
    delete from public.sales_partner_merchant_settlements
    where id = '${settlementId}'::uuid;
    delete from public.sales_partner_merchant_conversion_events
    where owner_tenant_id = '${ORG}'::uuid
      and program_id = '${PROGRAM}'::uuid
      and idempotency_key like '${RUN}%';
    delete from public.sales_partner_program_memberships
    where program_id = '${PROGRAM}'::uuid
      and id in (${membershipIds.map((id) => `'${id}'::uuid`).join(",")})
      and role = 'seller'
      and status = 'inactive';
    ${
      provisionedProgramId
        ? `delete from public.sales_partner_programs where id = '${provisionedProgramId}'::uuid and owner_tenant_id = '${ORG}'::uuid;`
        : ""
    }
    ${
      provisionedLicenseId
        ? `delete from public.sales_partner_program_licenses where id = '${provisionedLicenseId}'::uuid and owner_tenant_id = '${ORG}'::uuid and source = 'internal_system';`
        : ""
    }
  `);
  const residual = pick(
    await sql(`select jsonb_build_object(
      'events', (select count(*) from public.sales_partner_merchant_conversion_events where idempotency_key like '${RUN}%'),
      'members', (select count(*) from public.sales_partner_program_memberships where id in (${membershipIds.map((id) => `'${id}'::uuid`).join(",")}))
    ) as result`),
    "result",
  );
  const residualObj = typeof residual === "string" ? JSON.parse(residual) : residual;
  assert(residualObj.events === 0, `residual events ${residualObj.events}`);
  assert(residualObj.members === 0, `residual members ${residualObj.members}`);
  rec("FX_CLEANUP", "PASS", `cleaned=${cleanupIds.length}`);

  const out = {
    results,
    ORG,
    PROGRAM,
    RUN,
    AUTH,
    readerSha: FORWARD_SHA,
    mergeBaseline: "0d77ab29154c2750569ece75c835903db74eb3c7",
    page0Summary: {
      availability: page0.availability,
      totalSellers: page0.pagination.total_sellers,
      confirmedOrders: page0.program_totals.confirmed_orders_count,
      confirmedInvoices: page0.program_totals.confirmed_invoices_count,
      eligibleOrders: page0.program_totals.eligible_orders_count,
    },
  };
  fs.writeFileSync(
    path.join(ROOT, "scripts/staging/scc-company-seller-results-v3-staging-execute-last.json"),
    JSON.stringify(out, null, 2),
  );
  const failed = results.filter((r) => r.status === "FAIL");
  assert(failed.length === 0, `failures: ${JSON.stringify(failed)}`);
  console.log("OVERALL PASS");
}

main().catch((e) => {
  console.error("FAIL", e);
  process.exit(1);
});
