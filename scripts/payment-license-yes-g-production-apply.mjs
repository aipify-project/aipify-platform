#!/usr/bin/env node
/**
 * YES_G_PRODUCTION_APPLY_V2_20261205
 * Production qbcqoixhrvhnuwphefvw ONLY.
 * Sealed commit: 0fe68e4fa6f2157bfe730ba8294e68de2018e8f1
 * No fixtures · no Stripe · no email · no existing capacity mutation · YES_A REJECTED · YES_F HOLD
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PRODUCTION = "qbcqoixhrvhnuwphefvw";
const STAGING = "auedugihkduoaikfusqe";
const ARTIFACT = "0fe68e4fa6f2157bfe730ba8294e68de2018e8f1";
const TOKEN = "YES_G_PRODUCTION_APPLY_V2_20261205";

const APPLY = {
  rel: "supabase/migrations/candidates/20261205020000_subscription_product_package_duration_separation_v1.sql",
  sha: "4fcbc3de242cd75e201fa1d785646f906a98d72110419d6555c77859e2e23ee4",
};
const ROLLBACK = {
  rel: "docs/platform/sql-candidates/yes_g_subscription_product_package_duration_separation_rollback_v1.sql",
  sha: "948049ba0467bd6851fcf9593f556ab53da443cac7b0ce06f58a15ddc54d956e",
};

function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const p = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(p)) return fs.readFileSync(p, "utf8").trim();
  return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
    encoding: "utf8",
    timeout: 5000,
  }).trim();
}

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function loadSealed(rel) {
  return execSync(`git show ${ARTIFACT}:${rel}`, {
    cwd: ROOT,
    encoding: "buffer",
    maxBuffer: 20 * 1024 * 1024,
  });
}

async function sql(token, query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PRODUCTION}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 4000)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function first(rows) {
  return Array.isArray(rows) ? rows[0] : rows;
}

async function main() {
  const out = {
    token: TOKEN,
    target: PRODUCTION,
    staging: STAGING,
    artifactCommit: ARTIFACT,
    yesA: "REJECTED",
    yesF: "HOLD",
    stripe: "NO",
    email: "NO",
    financeCenter: "NOT_STARTED",
    fixtures: "NO",
    hashVerify: {},
    projectIdentity: null,
    preflight: null,
    apply: null,
    postflight: null,
    capacityPreservation: null,
    overall: false,
  };

  const access = getToken();
  if (!access) throw new Error("NO_SUPABASE_ACCESS_TOKEN");

  for (const a of [APPLY, ROLLBACK]) {
    const buf = loadSealed(a.rel);
    const dig = sha256(buf);
    const id = a === APPLY ? "APPLY" : "ROLLBACK";
    out.hashVerify[id] = { pass: dig === a.sha, sha: dig, expected: a.sha, rel: a.rel };
    if (dig !== a.sha) throw new Error(`HASH_MISMATCH ${id}`);
  }

  const projRes = await fetch(`https://api.supabase.com/v1/projects/${PRODUCTION}`, {
    headers: { Authorization: `Bearer ${access}` },
  });
  const projText = await projRes.text();
  if (!projRes.ok) throw new Error(`PROJECT_LOOKUP_FAILED ${projText.slice(0, 500)}`);
  const proj = JSON.parse(projText);
  out.projectIdentity = {
    id: proj.id,
    name: proj.name,
    ref: proj.ref || PRODUCTION,
    region: proj.region,
  };
  if (proj.id !== PRODUCTION && proj.ref !== PRODUCTION) {
    throw new Error(`WRONG_PROJECT ${JSON.stringify(out.projectIdentity)}`);
  }
  if (PRODUCTION === STAGING) throw new Error("PRODUCTION_EQ_STAGING");

  out.preflight = first(
    await sql(
      access,
      `select jsonb_build_object(
         'plans', to_regclass('public.plans') is not null,
         'subscriptions', to_regclass('public.subscriptions') is not null,
         'product_package_key_present', exists(
           select 1 from information_schema.columns
           where table_schema='public' and table_name='subscriptions' and column_name='product_package_key'
         ),
         'helper_present', exists(
           select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='_resolve_product_package_capacity'
         ),
         'assign_arg_count', (
           select p.pronargs from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
           order by p.oid desc limit 1
         ),
         'assign_args', (
           select pg_get_function_identity_arguments(p.oid)
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
           order by p.oid desc limit 1
         ),
         'assert_license_capacity_present', exists(
           select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='assert_license_capacity'
         ),
         'assert_license_capacity_identity', (
           select pg_get_function_identity_arguments(p.oid)
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='assert_license_capacity'
           order by p.oid desc limit 1
         ),
         'subscription_fingerprint', (
           select md5(coalesce(string_agg(row_key, '|' order by row_key), ''))
           from (
             select concat_ws(':',
               id::text,
               coalesce(customer_id::text,''),
               coalesce(plan_key,''),
               coalesce(billing_cycle,''),
               coalesce(status,''),
               coalesce(max_users::text,''),
               coalesce(max_installations::text,''),
               coalesce(max_domains::text,'')
             ) as row_key
             from public.subscriptions
           ) s
         ),
         'subscription_count', (select count(*)::int from public.subscriptions),
         'starter_plan', (
           select jsonb_build_object(
             'max_users', max_users,
             'max_installations', max_installations,
             'max_domains', max_domains,
             'billing_cycle', billing_cycle,
             'is_active', is_active
           )
           from public.plans
           where plan_key='starter' and is_active=true
           order by case lower(billing_cycle) when 'monthly' then 1 when 'yearly' then 2 else 3 end
           limit 1
         )
       ) as g`,
    ),
  )?.g;

  if (!out.preflight?.plans || !out.preflight?.subscriptions) {
    throw new Error(`PREFLIGHT_SCHEMA_FAIL ${JSON.stringify(out.preflight)}`);
  }
  if (!out.preflight?.assert_license_capacity_present) {
    throw new Error("PREFLIGHT_ASSERT_LICENSE_CAPACITY_MISSING");
  }

  const applySql = loadSealed(APPLY.rel).toString("utf8");
  console.log("APPLYING YES_G on Production…");
  await sql(access, applySql);
  out.apply = {
    applied: true,
    rel: APPLY.rel,
    sha: APPLY.sha,
    artifactCommit: ARTIFACT,
  };

  out.postflight = first(
    await sql(
      access,
      `select jsonb_build_object(
         'product_package_key_present', exists(
           select 1 from information_schema.columns
           where table_schema='public' and table_name='subscriptions' and column_name='product_package_key'
         ),
         'helper_present', exists(
           select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='_resolve_product_package_capacity'
         ),
         'helper_starter', (
           select jsonb_build_object(
             'package_key', package_key,
             'max_users', max_users,
             'max_installations', max_installations,
             'max_domains', max_domains
           )
           from public._resolve_product_package_capacity('starter')
         ),
         'assign_arg_count', (
           select p.pronargs from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
           order by p.oid desc limit 1
         ),
         'assign_args', (
           select pg_get_function_identity_arguments(p.oid)
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
           order by p.oid desc limit 1
         ),
         'assign_has_product_package_key', (
           select pg_get_function_identity_arguments(p.oid)
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
           order by p.oid desc limit 1
         ) like '%p_product_package_key%',
         'assert_license_capacity_present', exists(
           select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='assert_license_capacity'
         ),
         'assert_license_capacity_identity', (
           select pg_get_function_identity_arguments(p.oid)
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='assert_license_capacity'
           order by p.oid desc limit 1
         ),
         'subscription_fingerprint', (
           select md5(coalesce(string_agg(row_key, '|' order by row_key), ''))
           from (
             select concat_ws(':',
               id::text,
               coalesce(customer_id::text,''),
               coalesce(plan_key,''),
               coalesce(billing_cycle,''),
               coalesce(status,''),
               coalesce(max_users::text,''),
               coalesce(max_installations::text,''),
               coalesce(max_domains::text,'')
             ) as row_key
             from public.subscriptions
           ) s
         ),
         'subscription_count', (select count(*)::int from public.subscriptions),
         'null_product_package_key_count', (
           select count(*)::int from public.subscriptions where product_package_key is null
         ),
         'nonnull_product_package_key_count', (
           select count(*)::int from public.subscriptions where product_package_key is not null
         )
       ) as g`,
    ),
  )?.g;

  const fpMatch =
    out.preflight.subscription_fingerprint === out.postflight.subscription_fingerprint &&
    out.preflight.subscription_count === out.postflight.subscription_count;
  out.capacityPreservation = {
    pass: fpMatch,
    beforeFingerprint: out.preflight.subscription_fingerprint,
    afterFingerprint: out.postflight.subscription_fingerprint,
    beforeCount: out.preflight.subscription_count,
    afterCount: out.postflight.subscription_count,
    note: "Fingerprint excludes product_package_key so nullable column add does not count as capacity mutation",
  };

  const assertOk =
    out.postflight.assert_license_capacity_present === true &&
    out.postflight.assert_license_capacity_identity ===
      out.preflight.assert_license_capacity_identity;
  out.capacityEnforcementCompatibility = {
    pass: assertOk,
    present: out.postflight.assert_license_capacity_present,
    identityUnchanged: assertOk,
    identity: out.postflight.assert_license_capacity_identity,
  };

  const postOk =
    out.postflight.product_package_key_present === true &&
    out.postflight.helper_present === true &&
    Number(out.postflight.helper_starter?.max_users) === 1 &&
    Number(out.postflight.helper_starter?.max_installations) === 1 &&
    out.postflight.assign_has_product_package_key === true &&
    Number(out.postflight.assign_arg_count) === 8 &&
    fpMatch &&
    assertOk;

  out.overall = postOk === true;
  if (!postOk) {
    throw new Error(`POSTFLIGHT_FAIL ${JSON.stringify(out.postflight)} ${JSON.stringify(out.capacityPreservation)}`);
  }

  const reportPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_PAYMENT_LICENSE_YES_G_PRODUCTION_APPLY_RESULT.json",
  );
  fs.writeFileSync(reportPath, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  console.log(`WROTE ${reportPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
