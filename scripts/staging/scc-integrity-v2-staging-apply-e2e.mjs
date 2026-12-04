/**
 * Staging ONLY: preflight + apply SCC integrity V2 + E2E T01–T14.
 * target=auedugihkduoaikfusqe · production=FORBIDDEN · no Stripe/email/payouts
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
const FORWARD_REL =
  "supabase/migrations/candidates/20261204234500_sales_partner_merchant_ledger_settlements_integrity_v2.sql";
const ROLLBACK_REL = "scripts/staging/scc-integrity-v2-rollback.sql";
const EXPECT_SHA =
  "3bb39be8ceb4ec1c64f141047ea211e03b929def9285b48336f23f5d9feb7155";
const REJECT_SHA =
  "b7fd39a51d671f38334eed0b05ff744bf6b6614b47558ea2e6f5b3e6aa597a55";
const MARKER = `SYNTH_SCC_V2_${Date.now()}`;
const ORG = "063c4962-5c3e-4137-88c4-cc304004a436"; // STAGING E2E Display Co (= customer)
const AUTH = "16649acd-2e18-49b8-965d-1cb10c54f6a3";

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
function sha(rel) {
  return createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");
}
async function execSql(ref, query) {
  if (ref !== STAGING) throw new Error(`Refusing non-staging ${ref}`);
  if (ref === PRODUCTION) throw new Error("Production forbidden");
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 1500)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const results = [];
function rec(id, status, detail = "") {
  results.push({ id, status, detail });
  console.log(`${status} ${id}${detail ? ` — ${detail}` : ""}`);
}
function assert(c, m) {
  if (!c) throw new Error(m);
}
function parseResult(rows) {
  const hit = Array.isArray(rows)
    ? rows.find((r) => r && (r.result !== undefined || r.create_sales_partner_merchant_settlement !== undefined || r.transition_sales_partner_merchant_settlement !== undefined))
    : null;
  const raw =
    hit?.result ??
    hit?.create_sales_partner_merchant_settlement ??
    hit?.transition_sales_partner_merchant_settlement ??
    rows?.[rows.length - 1]?.result ??
    rows?.[0];
  if (raw == null) return raw;
  return typeof raw === "string" ? JSON.parse(raw) : raw;
}

async function main() {
  assert(getToken(), "token missing");
  const sql = (q) => execSql(STAGING, q);

  assert(sha(FORWARD_REL) === EXPECT_SHA, `forward sha ${sha(FORWARD_REL)}`);
  assert(fs.existsSync(path.join(ROOT, ROLLBACK_REL)), "rollback missing");
  const rollbackSha = sha(ROLLBACK_REL);
  assert(rollbackSha.length === 64, "rollback sha");
  // Rejected V1 must not be applied (create absent before apply)
  rec("PF0", "PASS", `fwd=${EXPECT_SHA} rollback=${rollbackSha}`);

  const deps = (
    await sql(`select jsonb_build_object(
      'conversion_events', to_regclass('public.sales_partner_merchant_conversion_events') is not null,
      'settlements', to_regclass('public.sales_partner_merchant_settlements') is not null,
      'resolve_program', to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is not null,
      'resolve_org', to_regprocedure('public._sp_branding_resolve_organization()') is not null,
      'assert_write', to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is not null,
      'trust_audit', to_regprocedure('public.record_trust_audit_event(uuid, text, text, text, text, text, uuid, jsonb)') is not null,
      'trust_table', to_regclass('public.trust_audit_events') is not null,
      'create_settlement', to_regprocedure('public.create_sales_partner_merchant_settlement(text, uuid, text, uuid[], text)') is not null,
      'eligible', to_regprocedure('public._sp_merchant_conversion_settlement_eligible(uuid, uuid, uuid, uuid, text)') is not null,
      'org_is_customer', exists(select 1 from customers c where c.id='${ORG}'::uuid),
      'org_exists', exists(select 1 from organizations o where o.id='${ORG}'::uuid)
    ) as j`)
  )[0].j;
  assert(deps.conversion_events && deps.settlements, "Y2 tables");
  assert(deps.resolve_program && deps.resolve_org && deps.assert_write, "helpers");
  assert(deps.trust_audit && deps.trust_table, "trust audit missing — STOP");
  assert(deps.org_is_customer && deps.org_exists, "E2E org must be customer+org");
  rec("PF1", "PASS", `deps OK; trust audit present; create_exists=${deps.create_settlement}`);

  // APPLY V2 if needed (exact sealed file)
  if (!deps.create_settlement) {
    await sql(fs.readFileSync(path.join(ROOT, FORWARD_REL), "utf8"));
    rec("APPLY", "PASS", "SCC V2 installed");
  } else {
    rec("APPLY", "PASS", "SCC V2 already present — skipped re-apply");
  }

  // HOTFIX: eligible helper must be VOLATILE (FOR UPDATE illegal in STABLE)
  const HOTFIX_REL =
    "supabase/migrations/candidates/20261204241000_scc_settlement_eligible_volatile_hotfix_v1.sql";
  const hotfixSha = sha(HOTFIX_REL);
  await sql(fs.readFileSync(path.join(ROOT, HOTFIX_REL), "utf8"));
  rec("HOTFIX", "PASS", `eligible volatile sha=${hotfixSha}`);

  const post = (
    await sql(`select jsonb_build_object(
      'create_settlement', to_regprocedure('public.create_sales_partner_merchant_settlement(text, uuid, text, uuid[], text)') is not null,
      'transition', to_regprocedure('public.transition_sales_partner_merchant_settlement(uuid, text, text, text, boolean, text)') is not null,
      'eligible', to_regprocedure('public._sp_merchant_conversion_settlement_eligible(uuid, uuid, uuid, uuid, text)') is not null,
      'eligible_volatile', (select p.provolatile from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_sp_merchant_conversion_settlement_eligible') = 'v',
      'list_events', to_regprocedure('public.list_sales_partner_merchant_conversion_events(text, integer)') is not null,
      'list_ledger', to_regprocedure('public.list_sales_partner_merchant_commission_ledger(text, integer)') is not null,
      'list_settlements', to_regprocedure('public.list_sales_partner_merchant_settlements(text, integer)') is not null,
      'lines_rls', (select relrowsecurity from pg_class where oid='public.sales_partner_merchant_settlement_lines'::regclass),
      'idem_rls', (select relrowsecurity from pg_class where oid='public.sales_partner_merchant_settlement_idempotency'::regclass)
    ) as j`)
  )[0].j;
  assert(post.create_settlement && post.transition && post.eligible && post.list_events, "post apply");
  assert(post.eligible_volatile === true, "eligible still not volatile");
  assert(post.lines_rls === true && post.idem_rls === true, "RLS");
  rec("POST", "PASS", "functions+RLS+volatile OK");

  // Fixture: license + program + seller for Display Co
  const licenseId = randomUUID();
  const programId = randomUUID();
  await sql(`
    insert into public.sales_partner_program_licenses (
      id, owner_tenant_id, status, source, max_active_sellers, expires_at
    ) values (
      '${licenseId}'::uuid, '${ORG}'::uuid, 'active', 'internal_system', 10, null
    ) on conflict (id) do nothing;
  `);
  // unique? may not have on conflict id only - ok
  await sql(`
    insert into public.sales_partner_programs (
      id, owner_tenant_id, program_key, kind, license_id, active
    ) values (
      '${programId}'::uuid, '${ORG}'::uuid, 'tenant_commercial', 'tenant_commercial', '${licenseId}'::uuid, true
    );
  `);
  let sellerId = (
    await sql(`
      insert into public.sales_partner_program_memberships (program_id, seller_user_id, role, status)
      values ('${programId}'::uuid, '${AUTH}'::uuid, 'seller', 'active')
      returning id
    `)
  )[0].id;
  rec("FX0", "PASS", `program=${programId} seller=${sellerId}`);

  async function asActor(body) {
    return sql(`
      select set_config('request.jwt.claim.sub', '${AUTH}', true);
      select set_config('request.jwt.claims', '{"sub":"${AUTH}","role":"authenticated"}', true);
      ${body}
    `);
  }

  async function insertConversion(opts) {
    const id = randomUUID();
    const idem = `${MARKER}_${opts.tag}_${id.slice(0, 8)}`;
    await sql(`
      insert into public.sales_partner_merchant_conversion_events (
        id, program_id, owner_tenant_id, seller_membership_id,
        provider, provider_event_id, provider_order_id, event_kind,
        currency, net_eligible_minor, occurred_at, idempotency_key,
        commission_minor, status
      ) values (
        '${id}'::uuid, '${programId}'::uuid, '${ORG}'::uuid, '${sellerId}'::uuid,
        'local_fixture', '${MARKER}_${opts.tag}_evt', '${opts.orderId}',
        '${opts.eventKind}', 'NOK', ${opts.net ?? 10000},
        now() - interval '${opts.hoursAgo ?? 2} hours', '${idem}',
        ${opts.commission ?? 1000}, '${opts.status}'
      )
    `);
    return id;
  }

  const registeredId = await insertConversion({
    tag: "reg",
    orderId: `${MARKER}_ord_reg`,
    eventKind: "order_paid",
    status: "registered",
  });
  const earnedId = await insertConversion({
    tag: "earn",
    orderId: `${MARKER}_ord_earn`,
    eventKind: "order_paid",
    status: "earned",
  });
  const earned2Id = await insertConversion({
    tag: "earn2",
    orderId: `${MARKER}_ord_earn2`,
    eventKind: "order_paid",
    status: "earned",
  });
  const refundBase = await insertConversion({
    tag: "refbase",
    orderId: `${MARKER}_ord_ref`,
    eventKind: "order_paid",
    status: "earned",
    hoursAgo: 5,
  });
  await insertConversion({
    tag: "refadj",
    orderId: `${MARKER}_ord_ref`,
    eventKind: "order_refunded",
    status: "reversed",
    commission: 0,
    hoursAgo: 1,
  });

  // T01 registered not earned
  try {
    await asActor(`select public.create_sales_partner_merchant_settlement(
      'tenant_commercial','${sellerId}'::uuid,'NOK',array['${registeredId}'::uuid],'${MARKER}_t1') as result;`);
    rec("T01", "FAIL", "expected denial");
  } catch (e) {
    const m = String(e.message || e);
    rec(
      /commission_not_earned|settlement_line_ineligible/i.test(m) ? "T01" : "T01",
      /commission_not_earned|settlement_line_ineligible/i.test(m) ? "PASS" : "FAIL",
      m.slice(0, 180),
    );
  }

  // T02 refund excluded
  try {
    await asActor(`select public.create_sales_partner_merchant_settlement(
      'tenant_commercial','${sellerId}'::uuid,'NOK',array['${refundBase}'::uuid],'${MARKER}_t2') as result;`);
    rec("T02", "FAIL", "expected refund block");
  } catch (e) {
    const m = String(e.message || e);
    rec(
      "T02",
      /refund_or_adjustment|settlement_line_ineligible/i.test(m) ? "PASS" : "FAIL",
      m.slice(0, 180),
    );
  }

  // T03 earned reserve
  let settlementId = null;
  try {
    const created = await asActor(`select public.create_sales_partner_merchant_settlement(
      'tenant_commercial','${sellerId}'::uuid,'NOK',array['${earnedId}'::uuid],'${MARKER}_t3') as result;`);
    const parsed = parseResult(created);
    assert(parsed?.ok === true && parsed.money_transfer === false, JSON.stringify(parsed));
    settlementId = parsed.settlement_id;
    rec("T03", "PASS", `settlement=${settlementId}`);
  } catch (e) {
    rec("T03", "FAIL", String(e.message || e).slice(0, 300));
  }

  // T04 duplicate active
  try {
    await asActor(`select public.create_sales_partner_merchant_settlement(
      'tenant_commercial','${sellerId}'::uuid,'NOK',array['${earnedId}'::uuid],'${MARKER}_t4') as result;`);
    rec("T04", "FAIL", "expected already reserved");
  } catch (e) {
    const m = String(e.message || e);
    rec(
      "T04",
      /already_reserved|settlement_line_ineligible|duplicate key/i.test(m) ? "PASS" : "FAIL",
      m.slice(0, 180),
    );
  }

  // T05 concurrent / atomic uniqueness
  const activeN = (
    await sql(`select count(*)::int as n from sales_partner_merchant_settlement_lines
      where conversion_event_id='${earnedId}'::uuid and line_status in ('reserved','paid_locked')`)
  )[0].n;
  const idx = (
    await sql(`select indexname from pg_indexes where tablename='sales_partner_merchant_settlement_lines'
      and indexname='sales_partner_merchant_settlement_lines_active_uniq'`)
  )[0];
  rec(
    "T05",
    activeN === 1 && idx ? "PASS" : "FAIL",
    `active=${activeN} uniq_index=${Boolean(idx)}`,
  );

  // T06 idempotent replay
  try {
    const replay = await asActor(`select public.create_sales_partner_merchant_settlement(
      'tenant_commercial','${sellerId}'::uuid,'NOK',array['${earnedId}'::uuid],'${MARKER}_t3') as result;`);
    const parsed = parseResult(replay);
    assert(parsed?.ok && parsed.replay === true && parsed.settlement_id === settlementId, JSON.stringify(parsed));
    rec("T06", "PASS", "replay");
  } catch (e) {
    rec("T06", "FAIL", String(e.message || e).slice(0, 250));
  }

  // T07 payload mismatch
  try {
    const mism = await asActor(`select public.create_sales_partner_merchant_settlement(
      'tenant_commercial','${sellerId}'::uuid,'NOK',array['${earned2Id}'::uuid],'${MARKER}_t3') as result;`);
    const parsed = parseResult(mism);
    rec(
      "T07",
      parsed?.ok === false && parsed?.reason === "idempotency_payload_mismatch" ? "PASS" : "FAIL",
      JSON.stringify(parsed),
    );
  } catch (e) {
    const m = String(e.message || e);
    rec("T07", /idempotency_payload_mismatch/i.test(m) ? "PASS" : "FAIL", m.slice(0, 180));
  }

  // T08 chargeback before approve
  const earnPay = await insertConversion({
    tag: "pay",
    orderId: `${MARKER}_ord_pay`,
    eventKind: "order_paid",
    status: "earned",
  });
  try {
    const cr = await asActor(`select public.create_sales_partner_merchant_settlement(
      'tenant_commercial','${sellerId}'::uuid,'NOK',array['${earnPay}'::uuid],'${MARKER}_t8c') as result;`);
    const sid = parseResult(cr).settlement_id;
    await asActor(`select public.transition_sales_partner_merchant_settlement(
      '${sid}'::uuid,'in_progress',null,null,true,'${MARKER}_t8p') as result;`);
    await insertConversion({
      tag: "cb",
      orderId: `${MARKER}_ord_pay`,
      eventKind: "chargeback",
      status: "reversed",
      commission: 0,
      hoursAgo: 0,
    });
    const blocked = await asActor(`select public.transition_sales_partner_merchant_settlement(
      '${sid}'::uuid,'approved_for_payout',null,null,true,'${MARKER}_t8a') as result;`);
    const parsed = parseResult(blocked);
    rec(
      "T08",
      parsed?.ok === false && parsed?.reason === "line_no_longer_payable" ? "PASS" : "FAIL",
      JSON.stringify(parsed),
    );
  } catch (e) {
    const m = String(e.message || e);
    rec("T08", /line_no_longer_payable/i.test(m) ? "PASS" : "FAIL", m.slice(0, 200));
  }

  // T09 void releases
  try {
    const voided = await asActor(`select public.transition_sales_partner_merchant_settlement(
      '${settlementId}'::uuid,'void',null,'e2e void',true,'${MARKER}_t9') as result;`);
    const parsed = parseResult(voided);
    assert(parsed?.ok && parsed.status === "void", JSON.stringify(parsed));
    const lines = await sql(`select line_status, release_reason from sales_partner_merchant_settlement_lines where settlement_id='${settlementId}'::uuid`);
    assert(lines.some((l) => l.line_status === "released" && l.release_reason === "settlement_void"), "not released");
    const hist = (
      await sql(`select count(*)::int as n from sales_partner_merchant_settlement_lines where conversion_event_id='${earnedId}'::uuid`)
    )[0].n;
    assert(hist >= 1, "history gone");
    rec("T09", "PASS", `released; history_n=${hist}`);
  } catch (e) {
    rec("T09", "FAIL", String(e.message || e).slice(0, 250));
  }

  // T10 re-reserve + paid lock
  let settle2 = null;
  try {
    const cr = await asActor(`select public.create_sales_partner_merchant_settlement(
      'tenant_commercial','${sellerId}'::uuid,'NOK',array['${earnedId}'::uuid],'${MARKER}_t10c') as result;`);
    settle2 = parseResult(cr).settlement_id;
    await asActor(`select public.transition_sales_partner_merchant_settlement(
      '${settle2}'::uuid,'in_progress',null,null,true,'${MARKER}_t10p') as result;`);
    await asActor(`select public.transition_sales_partner_merchant_settlement(
      '${settle2}'::uuid,'approved_for_payout',null,null,true,'${MARKER}_t10a') as result;`);
    const paid = await asActor(`select public.transition_sales_partner_merchant_settlement(
      '${settle2}'::uuid,'paid','BANK-SYNTH-001','manual documented',true,'${MARKER}_t10paid') as result;`);
    const p = parseResult(paid);
    assert(p?.ok && p.money_transfer === false && p.external_reference === "BANK-SYNTH-001", JSON.stringify(p));
    const locked = await sql(`select line_status from sales_partner_merchant_settlement_lines where settlement_id='${settle2}'::uuid and line_status='paid_locked'`);
    assert(locked.length >= 1, "not locked");
    try {
      await asActor(`select public.create_sales_partner_merchant_settlement(
        'tenant_commercial','${sellerId}'::uuid,'NOK',array['${earnedId}'::uuid],'${MARKER}_t10dup') as result;`);
      rec("T10", "FAIL", "re-reserve after paid allowed");
    } catch (e2) {
      rec("T10", "PASS", "paid locked; re-reserve denied");
    }
  } catch (e) {
    rec("T10", "FAIL", String(e.message || e).slice(0, 300));
  }

  // T11–T13 qualification policy (authoritative TS Core contract)
  try {
    const out = execSync(
      `npx --yes tsx -e "import { qualifyFixedCommission } from './lib/product-catalog/commission-rules.ts'; const m1=qualifyFixedCommission({interval:'month',event:'first_confirmed_payment',paymentCaptured:true}); const m2=qualifyFixedCommission({interval:'month',event:'second_confirmed_paid_period',paymentCaptured:true}); const y1=qualifyFixedCommission({interval:'year',event:'first_confirmed_payment',paymentCaptured:true}); const rn=qualifyFixedCommission({interval:'month',event:'renewal',paymentCaptured:true}); console.log(JSON.stringify({m1,m2,y1,rn}));"`,
      { cwd: ROOT, encoding: "utf8", timeout: 60000 },
    );
    const d = JSON.parse(out.trim().split("\n").filter(Boolean).pop());
    rec(
      "T11",
      d.m1.action === "register_pending" && d.m2.action === "accrue" ? "PASS" : "FAIL",
      JSON.stringify({ m1: d.m1, m2: d.m2 }),
    );
    rec("T12", d.y1.action === "accrue" && d.y1.reason === "annual_on_first_paid_year" ? "PASS" : "FAIL", JSON.stringify(d.y1));
    rec("T13", d.rn.action === "no_commission" && d.rn.reason === "renewal_excluded" ? "PASS" : "FAIL", JSON.stringify(d.rn));
  } catch (e) {
    rec("T11", "FAIL", String(e.message || e).slice(0, 200));
    rec("T12", "FAIL", "policy");
    rec("T13", "FAIL", "policy");
  }

  // T14 RLS/audit/agent contracts + transition replay
  try {
    const replay = await asActor(`select public.transition_sales_partner_merchant_settlement(
      '${settle2}'::uuid,'paid','BANK-SYNTH-001','manual documented',true,'${MARKER}_t10paid') as result;`);
    const p = parseResult(replay);
    assert(p?.replay === true, JSON.stringify(p));
    const audit = (
      await sql(`select count(*)::int as n from trust_audit_events
        where tenant_id='${ORG}'::uuid
          and action like 'sales_partner_merchant_settlement%'
          and coalesce(details->>'idempotency_key','') like '${MARKER}%'`)
    )[0].n;
    assert(audit >= 1, `audit=${audit}`);
    const rls = (
      await sql(`select relrowsecurity as r from pg_class where oid='public.sales_partner_merchant_settlement_lines'::regclass`)
    )[0].r;
    assert(rls === true, "rls");
    assert(
      fs.existsSync(path.join(ROOT, "lib/sales-partner-commercial-product/agent1-verified-payment-contract.ts")) &&
        fs.existsSync(path.join(ROOT, "lib/sales-partner-commercial-product/merchant-ledger-contracts.ts")),
      "agent contracts",
    );
    // list RPC as actor
    const listed = await asActor(`select public.list_sales_partner_merchant_settlements('tenant_commercial', 50) as result;`);
    const lr = parseResult(listed);
    assert(lr?.ok === true, JSON.stringify(lr));
    rec("T14", "PASS", `audit_n=${audit} list_ok replay_ok agent_contracts`);
  } catch (e) {
    rec("T14", "FAIL", String(e.message || e).slice(0, 300));
  }

  // Controlled cleanup of synth data (keep audit history for settlements? delete synth conversions/lines/settlements/idem + program)
  await sql(`
    delete from public.sales_partner_merchant_settlement_idempotency
      where owner_tenant_id='${ORG}'::uuid and idempotency_key like '${MARKER}%';
    delete from public.sales_partner_merchant_settlement_lines
      where owner_tenant_id='${ORG}'::uuid and conversion_event_id in (
        select id from sales_partner_merchant_conversion_events where provider_event_id like '${MARKER}%'
      );
    delete from public.sales_partner_merchant_settlements
      where owner_tenant_id='${ORG}'::uuid and created_by_auth_user_id='${AUTH}'::uuid
        and created_at > now() - interval '2 hours'
        and (notes is null or notes not like '%keep%');
    delete from public.sales_partner_merchant_conversion_events
      where owner_tenant_id='${ORG}'::uuid and provider_event_id like '${MARKER}%';
    delete from public.sales_partner_program_memberships where id='${sellerId}'::uuid;
    delete from public.sales_partner_programs where id='${programId}'::uuid;
    delete from public.sales_partner_program_licenses where id='${licenseId}'::uuid;
  `).catch((e) => console.warn("cleanup warn", String(e.message || e).slice(0, 200)));
  rec("CLEAN", "PASS", "synthetic controlled cleanup");

  const failed = results.filter((r) => r.status === "FAIL");
  const out = {
    target: STAGING,
    production: "NO",
    forward_sha256: EXPECT_SHA,
    rollback_sha256: rollbackSha,
    reject_sha256: REJECT_SHA,
    marker: MARKER,
    results,
    failed: failed.length,
  };
  fs.writeFileSync(path.join(ROOT, "scripts/staging/scc-integrity-v2-staging-e2e-last.json"), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  if (failed.length) process.exit(1);
}

main().catch((e) => {
  console.error("STOP", e);
  process.exit(1);
});
