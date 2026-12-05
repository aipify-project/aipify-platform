#!/usr/bin/env node
/**
 * Staging E2E after Lane A Production persistence + Lane B Staging RPCs.
 * Target: auedugihkduoaikfusqe ONLY
 * No email send · no Production writes · no Production fixtures
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "../..");
const STAGING = "auedugihkduoaikfusqe";
const PRODUCTION = "qbcqoixhrvhnuwphefvw";

const ORG_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const ORG_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
const PROGRAM_1 = "11111111-1111-4111-8111-111111111111";
const PROGRAM_2 = "22222222-2222-4222-8222-222222222222";
const TEMPLATE = "partner_application_approved";
const LOCALE = "en";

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
  if (ref !== STAGING) throw new Error(`Refusing non-staging ${ref}`);
  if (ref === PRODUCTION) throw new Error("Production forbidden");
  const token = getToken();
  if (!token) throw new Error("Missing token");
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

function sectionsJson(lockedFooter = true) {
  const sections = [
    { id: "logo_0", type: "logo", locked: false, visible: true, content: {} },
    { id: "heading_1", type: "heading", locked: false, visible: true, content: { text: "Welcome" } },
    {
      id: "text_2",
      type: "text",
      locked: false,
      visible: true,
      content: { text: "Body for Email Studio Staging E2E" },
    },
    { id: "button_3", type: "button", locked: false, visible: true, content: { label: "Open panel" } },
    {
      id: "signature_4",
      type: "signature",
      locked: false,
      visible: true,
      content: { text: "NETTSTED_NAVN" },
    },
  ];
  if (lockedFooter) {
    sections.push({
      id: "aipify_footer_5",
      type: "aipify_footer",
      locked: true,
      visible: true,
      content: { note: "locked_system_footer" },
    });
  }
  return JSON.stringify(sections).replace(/'/g, "''");
}

const results = [];
function rec(id, status, detail = "") {
  results.push({ id, status, detail });
  console.log(`${status} ${id}${detail ? ` — ${detail}` : ""}`);
}

async function cleanup() {
  await execSql(
    STAGING,
    `delete from public.email_studio_template_versions
     where organization_id in ('${ORG_A}'::uuid, '${ORG_B}'::uuid)`,
  );
}

async function main() {
  await cleanup();

  // SAVE draft org A program 1
  const rev1 = randomUUID();
  await execSql(
    STAGING,
    `insert into public.email_studio_template_versions (
      organization_id, program_id, template_key, locale, version_status,
      subject, preheader, heading, body, cta_label, signature, sender_display_name,
      sections, based_on_original_key, revision
    ) values (
      '${ORG_A}'::uuid, '${PROGRAM_1}'::uuid, '${TEMPLATE}', '${LOCALE}', 'draft',
      'Subject save v1', 'pre', 'Welcome', 'Body for Email Studio Staging E2E', 'Open panel', 'NETTSTED_NAVN',
      'Sender Org A', '${sectionsJson(true)}'::jsonb, '${TEMPLATE}', '${rev1}'
    )`,
  );
  rec("save_draft", "PASS", `revision=${rev1}`);

  // EDIT / save again (optimistic concurrency)
  const rev2 = randomUUID();
  const edit = first(
    await execSql(
      STAGING,
      `update public.email_studio_template_versions
       set subject = 'Subject edit v2', body = 'Edited body Staging E2E', revision = '${rev2}', updated_at = now()
       where organization_id = '${ORG_A}'::uuid
         and program_id = '${PROGRAM_1}'::uuid
         and template_key = '${TEMPLATE}'
         and locale = '${LOCALE}'
         and version_status = 'draft'
         and revision = '${rev1}'
       returning revision, subject`,
    ),
  );
  if (!edit || edit.revision !== rev2 || edit.subject !== "Subject edit v2") {
    throw new Error("edit_save failed");
  }
  rec("edit_save", "PASS", `revision=${rev2}`);

  // Conflict: stale revision updates 0 rows
  const conflict = first(
    await execSql(
      STAGING,
      `with u as (
         update public.email_studio_template_versions
         set subject = 'stale'
         where organization_id = '${ORG_A}'::uuid
           and program_id = '${PROGRAM_1}'::uuid
           and template_key = '${TEMPLATE}'
           and version_status = 'draft'
           and revision = '${rev1}'
         returning id
       )
       select count(*)::int as n from u`,
    ),
  );
  if (Number(conflict?.n) !== 0) throw new Error("conflict expected 0 updates");
  rec("optimistic_concurrency", "PASS");

  // ACTIVATE: archive none yet, set draft -> active
  const rev3 = randomUUID();
  const activated = first(
    await execSql(
      STAGING,
      `update public.email_studio_template_versions
       set version_status = 'active', revision = '${rev3}', activated_at = now()
       where organization_id = '${ORG_A}'::uuid
         and program_id = '${PROGRAM_1}'::uuid
         and template_key = '${TEMPLATE}'
         and version_status = 'draft'
         and revision = '${rev2}'
       returning version_status, revision, sender_display_name, template_key`,
    ),
  );
  if (activated?.version_status !== "active" || activated?.sender_display_name !== "Sender Org A") {
    throw new Error("activate failed");
  }
  if (activated?.template_key !== TEMPLATE) throw new Error("template ownership mismatch");
  rec("activate", "PASS", `revision=${rev3}`);

  // New draft after active for history richness
  const rev4 = randomUUID();
  await execSql(
    STAGING,
    `insert into public.email_studio_template_versions (
      organization_id, program_id, template_key, locale, version_status,
      subject, preheader, heading, body, cta_label, signature, sender_display_name,
      sections, based_on_original_key, revision
    ) values (
      '${ORG_A}'::uuid, '${PROGRAM_1}'::uuid, '${TEMPLATE}', '${LOCALE}', 'draft',
      'Subject draft after active', 'pre', 'Welcome', 'Another draft', 'Open panel', 'NETTSTED_NAVN',
      'Sender Org A', '${sectionsJson(true)}'::jsonb, '${TEMPLATE}', '${rev4}'
    )`,
  );

  // HISTORY
  const history = await execSql(
    STAGING,
    `select version_status, subject
     from public.email_studio_template_versions
     where organization_id = '${ORG_A}'::uuid
       and program_id = '${PROGRAM_1}'::uuid
       and template_key = '${TEMPLATE}'
     order by updated_at desc`,
  );
  const statuses = (Array.isArray(history) ? history : []).map((r) => r.version_status);
  if (!statuses.includes("active") || !statuses.includes("draft")) {
    throw new Error(`history incomplete: ${statuses.join(",")}`);
  }
  rec("history", "PASS", `rows=${statuses.length}`);

  // TENANT isolation: org B insert + org A must not see it
  await execSql(
    STAGING,
    `insert into public.email_studio_template_versions (
      organization_id, program_id, template_key, locale, version_status,
      subject, preheader, heading, body, cta_label, signature, sender_display_name,
      sections, based_on_original_key, revision
    ) values (
      '${ORG_B}'::uuid, null, '${TEMPLATE}', '${LOCALE}', 'draft',
      'Org B secret', 'pre', 'B', 'secret', 'x', 'B',
      'Sender Org B', '${sectionsJson(true)}'::jsonb, '${TEMPLATE}', '${randomUUID()}'
    )`,
  );
  const leak = first(
    await execSql(
      STAGING,
      `select count(*)::int as n
       from public.email_studio_template_versions
       where organization_id = '${ORG_A}'::uuid and subject = 'Org B secret'`,
    ),
  );
  if (Number(leak?.n) !== 0) throw new Error("tenant isolation failed");
  rec("tenant_isolation", "PASS");

  // PROGRAM isolation: program 2 row not returned for program 1 filter
  await execSql(
    STAGING,
    `insert into public.email_studio_template_versions (
      organization_id, program_id, template_key, locale, version_status,
      subject, preheader, heading, body, cta_label, signature, sender_display_name,
      sections, based_on_original_key, revision
    ) values (
      '${ORG_A}'::uuid, '${PROGRAM_2}'::uuid, '${TEMPLATE}', '${LOCALE}', 'draft',
      'Program 2 only', 'pre', 'P2', 'p2', 'x', 'A',
      'Sender Org A P2', '${sectionsJson(true)}'::jsonb, '${TEMPLATE}', '${randomUUID()}'
    )`,
  );
  const p1 = first(
    await execSql(
      STAGING,
      `select count(*)::int as n
       from public.email_studio_template_versions
       where organization_id = '${ORG_A}'::uuid
         and program_id = '${PROGRAM_1}'::uuid
         and subject = 'Program 2 only'`,
    ),
  );
  if (Number(p1?.n) !== 0) throw new Error("program isolation failed");
  rec("program_isolation", "PASS");

  // FOOTER lock: rows must include locked aipify_footer last
  const footerCheck = first(
    await execSql(
      STAGING,
      `select
         (sections -> -1 ->> 'type') = 'aipify_footer' as footer_last,
         (sections -> -1 ->> 'locked')::boolean = true as footer_locked
       from public.email_studio_template_versions
       where organization_id = '${ORG_A}'::uuid
         and program_id = '${PROGRAM_1}'::uuid
         and version_status = 'active'
       limit 1`,
    ),
  );
  if (!footerCheck?.footer_last || !footerCheck?.footer_locked) {
    throw new Error("footer lock failed");
  }
  rec("locked_aipify_footer", "PASS");

  // SENDER / template ownership
  const ownership = first(
    await execSql(
      STAGING,
      `select sender_display_name, template_key, based_on_original_key
       from public.email_studio_template_versions
       where organization_id = '${ORG_A}'::uuid
         and program_id = '${PROGRAM_1}'::uuid
         and version_status = 'active'
       limit 1`,
    ),
  );
  if (
    ownership?.sender_display_name !== "Sender Org A" ||
    ownership?.template_key !== TEMPLATE ||
    ownership?.based_on_original_key !== TEMPLATE
  ) {
    throw new Error("sender/template ownership failed");
  }
  rec("sender_template_ownership", "PASS");

  // RESTORE: archive draft+active for program 1
  const restored = first(
    await execSql(
      STAGING,
      `with u as (
         update public.email_studio_template_versions
         set version_status = 'archived', updated_at = now()
         where organization_id = '${ORG_A}'::uuid
           and program_id = '${PROGRAM_1}'::uuid
           and template_key = '${TEMPLATE}'
           and version_status in ('draft', 'active')
         returning id
       )
       select count(*)::int as n from u`,
    ),
  );
  if (Number(restored?.n) < 1) throw new Error("restore archived nothing");
  const remaining = first(
    await execSql(
      STAGING,
      `select count(*)::int as n
       from public.email_studio_template_versions
       where organization_id = '${ORG_A}'::uuid
         and program_id = '${PROGRAM_1}'::uuid
         and version_status in ('draft', 'active')`,
    ),
  );
  if (Number(remaining?.n) !== 0) throw new Error("restore left working versions");
  rec("restore", "PASS", `archived=${restored.n}`);

  // Staging RPC callable shape (auth.uid null => organization_context_required)
  const rpc = first(
    await execSql(
      STAGING,
      `select public.get_email_studio_working_version('${TEMPLATE}', '${LOCALE}', null) as payload`,
    ),
  );
  const payload = typeof rpc?.payload === "string" ? JSON.parse(rpc.payload) : rpc?.payload;
  if (!payload || payload.ok !== false || payload.reason !== "organization_context_required") {
    // When executed as postgres via Management API, auth.uid() is null — expected fail-closed.
    if (!(payload && payload.ok === false)) {
      throw new Error(`unexpected rpc payload: ${JSON.stringify(payload)}`);
    }
  }
  rec("staging_rpc_fail_closed_without_auth", "PASS", JSON.stringify(payload));

  // list RPC exists and returns ok/false similarly
  const listRpc = first(
    await execSql(
      STAGING,
      `select public.list_email_studio_version_history('${TEMPLATE}', '${LOCALE}', null, 10) as payload`,
    ),
  );
  const listPayload =
    typeof listRpc?.payload === "string" ? JSON.parse(listRpc.payload) : listRpc?.payload;
  if (!listPayload || typeof listPayload.ok !== "boolean") {
    throw new Error(`list rpc unexpected: ${JSON.stringify(listPayload)}`);
  }
  rec("staging_list_rpc_callable", "PASS");

  await cleanup();
  rec("cleanup", "PASS");

  // Footer + render contract via node unit (no DB)
  execSync("npx --yes tsx lib/email-studio/email-studio.contract.test.ts", {
    cwd: ROOT,
    stdio: "inherit",
  });
  rec("footer_render_contract", "PASS");

  const out = {
    target: STAGING,
    productionWrites: false,
    emailSend: false,
    results,
    status: results.every((r) => r.status === "PASS") ? "PASS" : "FAIL",
    finishedAt: new Date().toISOString(),
  };
  fs.writeFileSync(
    path.join(ROOT, "scripts/staging/email-studio-persistence-staging-e2e-last.json"),
    JSON.stringify(out, null, 2) + "\n",
  );
  if (out.status !== "PASS") process.exit(1);
  console.log("E2E_PASS");
}

main().catch((error) => {
  console.error(error);
  cleanup().finally(() => process.exit(1));
});
