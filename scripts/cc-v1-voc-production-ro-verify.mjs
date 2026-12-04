#!/usr/bin/env node
/**
 * YES_VERIFY_SUBMIT_VOC_FEEDBACK_COMPANY_ALIGNMENT_PRODUCTION_RO
 * Production qbcqoixhrvhnuwphefvw — read-only. No DDL.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";

const PRODUCTION = "qbcqoixhrvhnuwphefvw";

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

async function sql(ref, token, query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 1500)}`);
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
  const token = getToken();
  if (!token) {
    console.error("NO_TOKEN");
    process.exit(1);
  }

  const probe = first(
    await sql(
      PRODUCTION,
      token,
      `select jsonb_build_object(
        'uses_app_resolve', (
          select p.prosrc ilike '%_app_resolve_customer_tenant_for_auth%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='submit_voc_feedback' limit 1
        ),
        'uses_presence_tenant', (
          select p.prosrc ilike '%_presence_tenant_for_auth%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='submit_voc_feedback' limit 1
        ),
        'writes_company_id', (
          select p.prosrc ilike '%company_id%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='submit_voc_feedback' limit 1
        ),
        'ready_candidate_gate', (
          select p.prosrc ilike '%ready_candidate%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='submit_voc_feedback' limit 1
        ),
        'table_exists', to_regclass('public.voc_feedback_submissions') is not null,
        'row_count', (select count(*)::int from public.voc_feedback_submissions),
        'fk_target', (
          select c.confrelid::regclass::text
          from pg_constraint c
          join pg_class t on t.oid=c.conrelid
          join pg_namespace n on n.oid=t.relnamespace
          where n.nspname='public' and t.relname='voc_feedback_submissions'
            and c.contype='f' and pg_get_constraintdef(c.oid) ilike '%company_id%'
          limit 1
        ),
        'platform_receive_rpc', exists(
          select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname ilike '%voc%feedback%'
            and p.proname ilike '%platform%'
        ),
        'voc_rpc_names', (
          select coalesce(jsonb_agg(p.proname order by p.proname), '[]'::jsonb)
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname ilike '%voc%'
        )
      ) as probe`,
    ),
  ).probe;

  console.log(JSON.stringify({ production_voc_ro: probe }, null, 2));

  const aligned =
    probe.uses_app_resolve === true &&
    probe.uses_presence_tenant === false &&
    probe.writes_company_id === true;

  console.log(
    JSON.stringify(
      {
        alignment_installed: aligned,
        root_cause_if_submit_fails: aligned
          ? "Not company_id FK misbind — likely tenant resolve not ready_candidate, missing company membership, auth, or Platform receive path/UI"
          : "submit_voc_feedback still uses wrong tenant resolver / missing company_id path",
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
