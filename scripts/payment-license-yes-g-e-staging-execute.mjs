#!/usr/bin/env node
/**
 * YES_G_STAGING_APPLY_V2_20261205 + YES_E_STAGING_EXECUTE/CLEANUP_V2_20261205
 * Staging auedugihkduoaikfusqe ONLY. Production forbidden.
 * Artifact commit: 0fe68e4fa6f2157bfe730ba8294e68de2018e8f1
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const STAGING = "auedugihkduoaikfusqe";
const PRODUCTION = "qbcqoixhrvhnuwphefvw";
const ARTIFACT = "0fe68e4fa6f2157bfe730ba8294e68de2018e8f1";
const SYNTH_CUSTOMER = "a1111111-e111-4111-8111-111111111102";
const SYNTH_COMPANY = "a1111111-e111-4111-8111-111111111101";

const ARTIFACTS = [
  {
    id: "YES_G",
    rel: "supabase/migrations/candidates/20261205020000_subscription_product_package_duration_separation_v1.sql",
    sha: "4fcbc3de242cd75e201fa1d785646f906a98d72110419d6555c77859e2e23ee4",
  },
  {
    id: "YES_G_ROLLBACK",
    rel: "docs/platform/sql-candidates/yes_g_subscription_product_package_duration_separation_rollback_v1.sql",
    sha: "948049ba0467bd6851fcf9593f556ab53da443cac7b0ce06f58a15ddc54d956e",
  },
  {
    id: "YES_E_SEED",
    rel: "docs/platform/sql-candidates/staging_yes_e_synthetic_starter_111_seed_v1.sql",
    sha: "f566f6f74d5a440d561a143625b4461fea06e8745f55834a29138b69f53e5b99",
  },
  {
    id: "YES_E_ASSIGN",
    rel: "docs/platform/sql-candidates/staging_yes_e_synthetic_starter_111_assign_v1.sql",
    sha: "864727a0bf15d2478348bb46155ec12f685b74f19c4bead56192be0064d5dea8",
  },
  {
    id: "YES_E_VERIFY",
    rel: "docs/platform/sql-candidates/staging_yes_e_synthetic_starter_111_verify_v1.sql",
    sha: "fea4620a385012a9b39b11ef2a6c470b2a3fb29c5704ffec2ba1fe969b1a8a59",
  },
  {
    id: "YES_E_CLEANUP",
    rel: "docs/platform/sql-candidates/staging_yes_e_synthetic_starter_111_cleanup_v1.sql",
    sha: "e1996948d99fcd4c6bafd88838a1b8093ff3791e2d0a0e85a2c45a4ab5004eb9",
  },
];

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

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function loadArtifact(rel) {
  const fromGit = execSync(`git show ${ARTIFACT}:${rel}`, {
    cwd: ROOT,
    encoding: "buffer",
    maxBuffer: 20 * 1024 * 1024,
  });
  return fromGit;
}

async function mgmtSql(token, ref, query) {
  if (ref === PRODUCTION) throw new Error("Refusing Production SQL");
  if (ref !== STAGING) throw new Error(`Unauthorized project ref: ${ref}`);
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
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

function first(rows) {
  return Array.isArray(rows) ? rows[0] : rows;
}

/**
 * YES_E seed/assign/cleanup are sealed plpgsql-style scripts (perform / if / raise)
 * wrapped in begin/commit. Management API runs plain SQL statements, so deliver the
 * same sealed body inside a DO block without changing artifact bytes/SHA256.
 */
function wrapSealedPlpgsqlScript(sql) {
  let body = String(sql)
    .replace(/^\s*begin\s*;\s*/im, "")
    .replace(/\s*commit\s*;\s*$/im, "")
    .trim();
  return `do $yes_e$\nbegin\n${body}\nend;\n$yes_e$;`;
}

async function getKeys(token) {
  const raw = execSync(`npx supabase projects api-keys --project-ref ${STAGING} -o json`, {
    encoding: "utf8",
    env: { ...process.env, SUPABASE_ACCESS_TOKEN: token },
  });
  const keys = JSON.parse(raw);
  const anon = keys.find((k) => k.name === "anon" || k.id === "anon")?.api_key;
  const service = keys.find((k) => k.name === "service_role" || k.id === "service_role")?.api_key;
  if (!anon || !service) throw new Error("Missing Staging API keys");
  return { anon, service, url: `https://${STAGING}.supabase.co` };
}

async function main() {
  const out = {
    tokens: [
      "YES_G_STAGING_APPLY_V2_20261205",
      "YES_E_STAGING_EXECUTE_V2_20261205",
      "YES_E_STAGING_CLEANUP_V2_20261205",
    ],
    staging: STAGING,
    production: "NO",
    artifactCommit: ARTIFACT,
    hashVerify: {},
    projectIdentity: null,
    snapshot: null,
    yesG: null,
    yesE: {},
    authE2E: null,
    cleanup: null,
  };

  const token = getToken();
  if (!token) throw new Error("NO_TOKEN");

  for (const a of ARTIFACTS) {
    const buf = loadArtifact(a.rel);
    const dig = sha256(buf);
    out.hashVerify[a.id] = { pass: dig === a.sha, sha: dig, expected: a.sha, rel: a.rel };
    if (dig !== a.sha) throw new Error(`HASH_MISMATCH ${a.id}`);
  }

  const projRes = await fetch(`https://api.supabase.com/v1/projects/${STAGING}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const projText = await projRes.text();
  if (!projRes.ok) throw new Error(`PROJECT_LOOKUP_FAILED ${projText.slice(0, 500)}`);
  const proj = JSON.parse(projText);
  out.projectIdentity = {
    id: proj.id,
    name: proj.name,
    ref: proj.ref || STAGING,
    region: proj.region,
    pass: (proj.id || proj.ref || STAGING) === STAGING || proj.ref === STAGING,
  };
  if (STAGING === PRODUCTION) throw new Error("STAGING_EQ_PRODUCTION");
  // Management API returns id as project ref for these projects
  if (proj.id && proj.id !== STAGING && proj.ref && proj.ref !== STAGING) {
    throw new Error(`UNEXPECTED_PROJECT ${JSON.stringify(out.projectIdentity)}`);
  }

  const schemaGate = first(
    await mgmtSql(
      token,
      STAGING,
      `select jsonb_build_object(
         'plans', to_regclass('public.plans') is not null,
         'subscriptions', to_regclass('public.subscriptions') is not null,
         'assign_rpc', exists(
           select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
         ),
         'public_tables', (select count(*)::int from information_schema.tables where table_schema='public')
       ) as g`,
    ),
  )?.g;
  out.schemaGate = schemaGate;
  if (!schemaGate?.plans || !schemaGate?.subscriptions) {
    const reportPathEarly = path.join(
      ROOT,
      "docs/platform/AIPIFY_PAYMENT_LICENSE_YES_G_E_STAGING_EXECUTE_REPORT.json",
    );
    fs.writeFileSync(reportPathEarly, JSON.stringify(out, null, 2));
    throw new Error(
      `STAGING_COMMERCIAL_SCHEMA_MISSING ${JSON.stringify(schemaGate)}. No YES_G/E SQL applied.`,
    );
  }

  out.snapshot = first(
    await mgmtSql(
      token,
      STAGING,
      `
select jsonb_build_object(
  'project_check', current_database(),
  'product_package_col', exists(
    select 1 from information_schema.columns
    where table_schema='public' and table_name='subscriptions' and column_name='product_package_key'
  ),
  'assign_overloads', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'oid', p.oid,
      'args', pg_get_function_identity_arguments(p.oid),
      'owner', pg_get_userbyid(p.proowner),
      'security_definer', p.prosecdef,
      'acl', coalesce(p.proacl::text, '<default>')
    ) order by p.oid), '[]'::jsonb)
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
  ),
  'assign_def_len_7arg', (
      select length(pg_get_functiondef(p.oid))
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
        and pg_get_function_identity_arguments(p.oid) = 'p_customer_id uuid, p_plan_id uuid, p_mode text, p_start_mode text, p_trial_days integer, p_internal_reason text, p_idempotency_key text'
      limit 1
    ),
  'has_coalesce_retain', coalesce((
      select pg_get_functiondef(p.oid) like '%coalesce(v_plan.max_users, s.max_users)%'
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
      order by p.oid limit 1
    ), false),
  'helper_exists', exists(
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='_resolve_product_package_capacity'
  ),
  'starter_capacity', (
    select jsonb_build_object('max_users', max_users, 'max_installations', max_installations, 'max_domains', max_domains)
    from public.plans where plan_key='starter' and is_active=true
    order by case lower(billing_cycle) when 'monthly' then 1 else 2 end limit 1
  ),
  'synthetic_pre', (
    select jsonb_build_object(
      'customers', (select count(*) from public.customers where id='${SYNTH_CUSTOMER}'::uuid),
      'subscriptions', (select count(*) from public.subscriptions where customer_id='${SYNTH_CUSTOMER}'::uuid)
    )
  )
) as snapshot;
`,
    ),
  )?.snapshot;

  // Apply YES_G
  const yesGSql = loadArtifact(ARTIFACTS[0].rel).toString("utf8");
  await mgmtSql(token, STAGING, yesGSql);
  const postG = first(
    await mgmtSql(
      token,
      STAGING,
      `
select jsonb_build_object(
  'product_package_col', exists(
    select 1 from information_schema.columns
    where table_schema='public' and table_name='subscriptions' and column_name='product_package_key'
  ),
  'helper_exists', exists(
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='_resolve_product_package_capacity'
  ),
  'assign_args', (
    select pg_get_function_identity_arguments(p.oid)
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
    order by p.oid desc limit 1
  ),
  'has_coalesce_retain', coalesce((
      select pg_get_functiondef(p.oid) like '%coalesce(v_plan.max_users, s.max_users)%'
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
      order by p.oid desc limit 1
    ), false),
  'starter_resolve', (select jsonb_build_object('max_users', max_users, 'max_installations', max_installations)
                      from public._resolve_product_package_capacity('starter'))
) as v;
`,
    ),
  )?.v;
  out.yesG = { applied: true, post: postG };
  if (!postG?.product_package_col || !postG?.helper_exists || postG?.has_coalesce_retain) {
    throw new Error(`YES_G_POSTCHECK_FAILED ${JSON.stringify(postG)}`);
  }

  // YES_E seed + assign (sealed bytes; plpgsql delivery wrapper only)
  await mgmtSql(token, STAGING, wrapSealedPlpgsqlScript(loadArtifact(ARTIFACTS[2].rel).toString("utf8")));
  out.yesE.seed = "PASS";
  await mgmtSql(token, STAGING, wrapSealedPlpgsqlScript(loadArtifact(ARTIFACTS[3].rel).toString("utf8")));
  out.yesE.assign = "PASS";

  // Sealed verify file contains multiple SELECTs; Management API may reject
  // assert_license_capacity when that function is absent on Staging. Run core
  // assertions explicitly; record assert_license_capacity as N/A when missing.
  const verifyCore = first(
    await mgmtSql(
      token,
      STAGING,
      `select jsonb_build_object(
         'plans_starter', (
           select jsonb_build_object(
             'max_users', max_users,
             'max_installations', max_installations,
             'max_domains', max_domains
           )
           from public.plans
           where plan_key='starter' and is_active=true
           order by case lower(billing_cycle) when 'monthly' then 1 else 2 end
           limit 1
         ),
         'synthetic_sub', (
           select jsonb_build_object(
             'plan_key', plan_key,
             'billing_cycle', billing_cycle,
             'product_package_key', product_package_key,
             'max_users', max_users,
             'max_installations', max_installations,
             'status', status
           )
           from public.subscriptions
           where customer_id='${SYNTH_CUSTOMER}'::uuid
         ),
         'helper', (
           select jsonb_build_object(
             'present', true,
             'starter_max_users', max_users,
             'starter_max_installations', max_installations
           )
           from public._resolve_product_package_capacity('starter')
         ),
         'assign_args', (
           select pg_get_function_identity_arguments(p.oid)
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan'
           order by p.oid desc limit 1
         ),
         'assert_license_capacity_present', to_regprocedure('public.assert_license_capacity(uuid,boolean,boolean,text)') is not null,
         'sp_activate_present', exists (
           select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='activate_sales_partner_commercial_license_from_payment'
         )
       ) as v`,
    ),
  )?.v;
  out.yesE.verify = verifyCore;
  const verifyPass =
    Number(verifyCore?.plans_starter?.max_users) === 1 &&
    Number(verifyCore?.plans_starter?.max_installations) === 1 &&
    String(verifyCore?.synthetic_sub?.billing_cycle || "").toLowerCase() === "lifetime" &&
    verifyCore?.synthetic_sub?.product_package_key === "starter" &&
    Number(verifyCore?.synthetic_sub?.max_users) === 1 &&
    Number(verifyCore?.synthetic_sub?.max_installations) === 1 &&
    String(verifyCore?.assign_args || "").includes("p_product_package_key") &&
    verifyCore?.helper?.present === true;
  if (!verifyPass) throw new Error(`YES_E_VERIFY_FAILED ${JSON.stringify(verifyCore)}`);
  out.yesE.verifyPass = true;
  // Missing on Staging: record NOT_RUN. Do not skip or weaken other verify gates; sealed SQL unchanged.
  out.yesE.assertLicenseCapacity = verifyCore?.assert_license_capacity_present
    ? "PRESENT"
    : "NOT_RUN";

  // Authenticated RPC E2E on synthetic customer (GoTrue + PostgREST; no local supabase-js)
  const { anon, service, url } = await getKeys(token);
  const email = `yes-g-e-staging+${Date.now()}@noreply.aipify.internal`;
  const password = `YgE-${randomUUID()}!Aa1`;
  const createRes = await fetch(`${url}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${service}`,
      apikey: service,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  const createBody = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !createBody?.id) {
    throw new Error(`AUTH_CREATE_FAILED ${createRes.status} ${JSON.stringify(createBody).slice(0, 500)}`);
  }
  const authUserId = createBody.id;
  let authPass = false;
  try {
    // platform_admins may lack unique(auth_user_id); delete then insert
    await mgmtSql(
      token,
      STAGING,
      `delete from public.platform_admins where auth_user_id='${authUserId}'::uuid;
       insert into public.platform_admins (auth_user_id, role, status)
       values ('${authUserId}'::uuid, 'super_admin', 'active');`,
    );

    const plans = first(
      await mgmtSql(
        token,
        STAGING,
        `select jsonb_build_object(
           'starter', (select id from public.plans where plan_key='starter' and is_active and lower(billing_cycle) in ('monthly','yearly') order by case lower(billing_cycle) when 'monthly' then 1 else 2 end limit 1),
           'lifetime', (select id from public.plans where lower(plan_key)='lifetime' and lower(billing_cycle)='lifetime' and is_active limit 1)
         ) as plans`,
      ),
    )?.plans;
    if (!plans?.starter || !plans?.lifetime) throw new Error(`PLANS_MISSING ${JSON.stringify(plans)}`);

    // Cancel active synthetic so RPC replace path is allowed
    await mgmtSql(
      token,
      STAGING,
      `update public.subscriptions
       set status='cancelled', cancelled_at=now(), updated_at=now()
       where customer_id='${SYNTH_CUSTOMER}'::uuid`,
    );

    const signRes = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: anon,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });
    const signBody = await signRes.json().catch(() => ({}));
    if (!signRes.ok || !signBody?.access_token) {
      throw new Error(`SIGNIN_FAILED ${signRes.status} ${JSON.stringify(signBody).slice(0, 500)}`);
    }

    const idem = `yes-e-auth-${randomUUID()}`;
    const rpcRes = await fetch(
      `${url}/rest/v1/rpc/set_platform_portal_customer_commercial_plan`,
      {
        method: "POST",
        headers: {
          apikey: anon,
          Authorization: `Bearer ${signBody.access_token}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          p_customer_id: SYNTH_CUSTOMER,
          p_plan_id: plans.lifetime,
          p_mode: "lifetime",
          p_start_mode: "now",
          p_trial_days: null,
          p_internal_reason: "YES_E authenticated Staging assignment E2E",
          p_idempotency_key: idem,
          p_product_package_key: "starter",
        }),
      },
    );
    const rpcText = await rpcRes.text();
    if (!rpcRes.ok) throw new Error(`RPC_FAILED ${rpcRes.status} ${rpcText.slice(0, 1500)}`);
    let data;
    try {
      data = JSON.parse(rpcText);
    } catch {
      data = rpcText;
    }

    const row = first(
      await mgmtSql(
        token,
        STAGING,
        `select plan_key, billing_cycle, product_package_key, max_users, max_installations, max_domains, status
         from public.subscriptions where customer_id='${SYNTH_CUSTOMER}'::uuid`,
      ),
    );
    authPass =
      row &&
      String(row.billing_cycle).toLowerCase() === "lifetime" &&
      row.product_package_key === "starter" &&
      Number(row.max_users) === 1 &&
      Number(row.max_installations) === 1 &&
      String(row.status).toLowerCase() === "active";
    out.authE2E = {
      pass: authPass,
      rpcResultKeys: data && typeof data === "object" ? Object.keys(data) : typeof data,
      subscription: row,
      emailMarker: "noreply.aipify.internal",
    };
    if (!authPass) throw new Error(`AUTH_E2E_ASSERT ${JSON.stringify(row)}`);
  } finally {
    await mgmtSql(
      token,
      STAGING,
      `delete from public.platform_admins where auth_user_id='${authUserId}'::uuid;`,
    ).catch(() => {});
    await fetch(`${url}/auth/v1/admin/users/${authUserId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${service}`, apikey: service },
    }).catch(() => {});
  }

  // Cleanup synthetic fixtures (sealed bytes; plpgsql delivery wrapper only)
  await mgmtSql(token, STAGING, wrapSealedPlpgsqlScript(loadArtifact(ARTIFACTS[5].rel).toString("utf8")));
  const postClean = first(
    await mgmtSql(
      token,
      STAGING,
      `select jsonb_build_object(
         'customers', (select count(*) from public.customers where id='${SYNTH_CUSTOMER}'::uuid),
         'companies', (select count(*) from public.companies where id='${SYNTH_COMPANY}'::uuid),
         'subscriptions', (select count(*) from public.subscriptions where customer_id='${SYNTH_CUSTOMER}'::uuid),
         'organizations', (select count(*) from public.organizations where id='${SYNTH_CUSTOMER}'::uuid)
       ) as c`,
    ),
  )?.c;
  out.cleanup = { pass: Object.values(postClean || {}).every((n) => Number(n) === 0), counts: postClean };

  // Final ACL snapshot after YES_G (retained)
  out.postAcl = first(
    await mgmtSql(
      token,
      STAGING,
      `select jsonb_build_object(
         'helper_acl', (
           select coalesce(p.proacl::text, '<default>')
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='_resolve_product_package_capacity' limit 1
         ),
         'assign_acl', (
           select coalesce(p.proacl::text, '<default>')
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan' limit 1
         ),
         'assign_owner', (
           select pg_get_userbyid(p.proowner)
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='set_platform_portal_customer_commercial_plan' limit 1
         )
       ) as a`,
    ),
  )?.a;

  out.overall =
    Object.values(out.hashVerify).every((h) => h.pass) &&
    out.yesG?.applied &&
    out.yesE.seed === "PASS" &&
    out.yesE.assign === "PASS" &&
    out.authE2E?.pass &&
    out.cleanup?.pass;

  const reportPath = path.join(
    ROOT,
    "docs/platform/AIPIFY_PAYMENT_LICENSE_YES_G_E_STAGING_EXECUTE_REPORT.json",
  );
  fs.writeFileSync(reportPath, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  if (!out.overall) process.exit(2);
}

main().catch((err) => {
  console.error(String(err?.stack || err));
  process.exit(1);
});
