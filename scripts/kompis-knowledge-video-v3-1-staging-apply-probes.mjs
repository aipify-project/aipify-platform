#!/usr/bin/env node
/**
 * YES_KOMPIS_KNOWLEDGE_VIDEO_SQL_V3_1_STAGING
 * Staging ONLY: auedugihkduoaikfusqe
 * Apply sealed V3.1 once + authorization probes + synthetic session E2E.
 * No Production. Persistence flag untouched. Storage untouched.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { execSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { fileURLToPath } from "node:url";

const STAGING_REF = "auedugihkduoaikfusqe";
const PRODUCTION_REF = "qbcqoixhrvhnuwphefvw";
const EXPECTED_SHA =
  "d879c0fd0e706c284c37071e978e6ec593b32a68219d17ac8f679725b73e4881";
const CANDIDATE_DOCS =
  "docs/platform/sql-candidates/20261204224500_kompis_knowledge_video_admin_v3_1_final.sql";
const CANDIDATE_MIRROR =
  "supabase/migrations/candidates/20261204224500_kompis_knowledge_video_admin_v3_1_final.sql";
const PROBES_FILE =
  "docs/platform/sql-candidates/kompis_knowledge_video_v3_1_staging_authorization_probes.sql";
const MARKER = `SYNTH_KV_V31_${Date.now()}`;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

const results = [];

function record(id, status, detail = "") {
  results.push({ id, status, detail });
  const line = `${status} ${id}${detail ? ` — ${detail}` : ""}`;
  if (status === "FAIL" || status === "BLOCKED") console.error(line);
  else console.log(line);
}

function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const tokenPath = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(tokenPath)) return fs.readFileSync(tokenPath, "utf8").trim();
  try {
    return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
      encoding: "utf8",
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}

function sha256File(rel) {
  const body = fs.readFileSync(path.join(ROOT, rel));
  return createHash("sha256").update(body).digest("hex");
}

async function execSql(projectRef, token, query) {
  if (projectRef === PRODUCTION_REF) {
    throw new Error("Refusing Production SQL");
  }
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
    },
  );
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 1200)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function getStagingKeys() {
  const raw = execSync(`npx supabase projects api-keys --project-ref ${STAGING_REF} -o json`, {
    encoding: "utf8",
    timeout: 60000,
  });
  const keys = JSON.parse(raw);
  const anon = keys.find((k) => k.name === "anon" || k.id === "anon")?.api_key;
  const service = keys.find((k) => k.name === "service_role" || k.id === "service_role")?.api_key;
  if (!anon || !service) throw new Error("Missing Staging API keys");
  return { anon, service };
}

function stagingUrl() {
  return `https://${STAGING_REF}.supabase.co`;
}

async function main() {
  console.log(`Kompis Knowledge Video V3.1 Staging apply+probes → ${STAGING_REF}`);
  console.log(`Marker ${MARKER}`);

  // --- SHA gate ---
  const shaDocs = sha256File(CANDIDATE_DOCS);
  const shaMirror = sha256File(CANDIDATE_MIRROR);
  if (shaDocs === EXPECTED_SHA && shaMirror === EXPECTED_SHA && shaDocs === shaMirror) {
    record("SHA", "PASS", EXPECTED_SHA);
  } else {
    record("SHA", "FAIL", `docs=${shaDocs} mirror=${shaMirror}`);
    process.exit(1);
  }

  const token = getToken();
  if (!token) {
    record("TOKEN", "BLOCKED", "No SUPABASE_ACCESS_TOKEN");
    process.exit(1);
  }
  record("TOKEN", "PASS", "access token present");

  const sql = (q) => execSql(STAGING_REF, token, q);

  // --- Preflight: V1/V2/V3 never applied ---
  const pre = await sql(`
    select
      to_regclass('public.kompis_knowledge_videos') is not null as table_exists,
      to_regprocedure('public.list_kompis_knowledge_videos_authorized(text, text)') is not null as v1_list,
      to_regprocedure('public.list_kompis_knowledge_videos_authorized(text, text[], text[])') is not null as v2_list,
      to_regprocedure('public.list_kompis_knowledge_videos_authorized(text, text[], text[], text)') is not null as v3_list,
      to_regprocedure('public.get_kompis_knowledge_video(uuid)') is not null as v1_get,
      to_regprocedure('public._kompis_knowledge_video_filter_internal(text[], text, text, text[], text[], text, uuid)') is not null as v31_filter,
      exists (
        select 1 from supabase_migrations.schema_migrations
        where version like '2026120421%' or version like '2026120422%'
           or name ilike '%kompis_knowledge_video%'
      ) as migration_recorded
  `);
  const row = Array.isArray(pre) ? pre[0] : pre;
  const neverApplied =
    !row?.table_exists &&
    !row?.v1_list &&
    !row?.v2_list &&
    !row?.v3_list &&
    !row?.v1_get &&
    !row?.v31_filter &&
    !row?.migration_recorded;
  if (neverApplied) {
    record("PRE_V1_V2_V3_ABSENT", "PASS", "no prior video SQL objects/migrations");
  } else if (row?.v31_filter && row?.table_exists && !row?.v1_list && !row?.v2_list && !row?.v3_list) {
    record("PRE_V1_V2_V3_ABSENT", "PASS", "V3.1 already present; V1/V2/V3 client RPCs absent");
  } else {
    record(
      "PRE_V1_V2_V3_ABSENT",
      "FAIL",
      JSON.stringify(row),
    );
    process.exit(1);
  }

  // --- Apply V3.1 once (skip if already present) ---
  if (!row?.v31_filter) {
    const candidateSql = fs.readFileSync(path.join(ROOT, CANDIDATE_DOCS), "utf8");
    try {
      await sql(candidateSql);
      record("APPLY_V3_1", "PASS", "applied once via Management API database/query");
    } catch (e) {
      record("APPLY_V3_1", "FAIL", String(e.message || e).slice(0, 500));
      process.exit(1);
    }
  } else {
    record("APPLY_V3_1", "PASS", "already applied — skipped re-apply");
  }

  // Confirm post-apply objects
  const post = await sql(`
    select
      to_regclass('public.kompis_knowledge_videos') is not null as table_exists,
      to_regprocedure('public._kompis_knowledge_video_filter_internal(text[], text, text, text[], text[], text, uuid)') is not null as filter_ok,
      to_regprocedure('public.list_kompis_knowledge_videos_authorized(text, text[], text[], text)') is not null as client_list,
      to_regprocedure('public.get_kompis_knowledge_video(uuid, text, text[], text[], text)') is not null as client_get
  `);
  const postRow = Array.isArray(post) ? post[0] : post;
  if (postRow?.table_exists && postRow?.filter_ok && !postRow?.client_list && !postRow?.client_get) {
    record("POST_OBJECTS", "PASS", "filter present; client list/get absent");
  } else {
    record("POST_OBJECTS", "FAIL", JSON.stringify(postRow));
  }

  // --- Grant probes (executable) ---
  try {
    const probesSql = fs.readFileSync(path.join(ROOT, PROBES_FILE), "utf8");
    await sql(probesSql);
    record("PROBES_1_4", "PASS", "executable privilege DO blocks completed without exception");
  } catch (e) {
    record("PROBES_1_4", "FAIL", String(e.message || e).slice(0, 600));
  }

  // Direct privilege re-check
  const priv = await sql(`
    select
      has_function_privilege(
        'authenticated',
        'public._kompis_knowledge_video_filter_internal(text[], text, text, text[], text[], text, uuid)',
        'execute'
      ) as auth_filter,
      has_function_privilege(
        'service_role',
        'public._kompis_knowledge_video_filter_internal(text[], text, text, text[], text[], text, uuid)',
        'execute'
      ) as service_filter,
      has_function_privilege(
        'authenticated',
        'public.list_kompis_knowledge_videos_admin()',
        'execute'
      ) as auth_admin_list
  `);
  const privRow = Array.isArray(priv) ? priv[0] : priv;
  if (privRow?.auth_filter === false && privRow?.service_filter === true) {
    record("PRIV_FILTER", "PASS", "authenticated denied; service_role granted");
  } else {
    record("PRIV_FILTER", "FAIL", JSON.stringify(privRow));
  }

  // --- Staging keys + clients ---
  let anonKey;
  let serviceKey;
  try {
    ({ anon: anonKey, service: serviceKey } = getStagingKeys());
    record("STAGING_KEYS", "PASS", "anon+service_role retrieved");
  } catch (e) {
    record("STAGING_KEYS", "BLOCKED", String(e.message || e).slice(0, 300));
    printSummary();
    process.exit(1);
  }

  const url = stagingUrl();
  const service = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Service_role retrieval works (empty audiences denied defensively)
  {
    const { data, error } = await service.rpc("_kompis_knowledge_video_filter_internal", {
      p_request_audiences: [],
      p_workspace: "app",
      p_program_scope: null,
      p_allowed_product_refs: [],
      p_allowed_panel_refs: [],
      p_locale: "en",
      p_video_id: null,
    });
    if (!error && data?.denied_empty_request_audiences === true) {
      record("SERVICE_ROLE_RETRIEVAL", "PASS", "empty audiences denied_empty_request_audiences");
    } else if (error) {
      record("SERVICE_ROLE_RETRIEVAL", "FAIL", error.message);
    } else {
      record("SERVICE_ROLE_RETRIEVAL", "FAIL", JSON.stringify(data));
    }
  }

  // Direct authenticated retrieval denied (RPC missing / no execute)
  const email = `${MARKER.toLowerCase()}@example.com`;
  const password = `Tmp_${randomUUID().replace(/-/g, "").slice(0, 20)}!aA1`;
  let userId = null;
  let appUserId = null;
  let videoId = null;
  let growthUserId = null;
  let suspendedAdminId = null;
  let platformAdminAuthId = null;

  try {
    const created = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { marker: MARKER },
    });
    if (created.error) throw created.error;
    userId = created.data.user.id;

    const anon = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const signed = await anon.auth.signInWithPassword({ email, password });
    if (signed.error) throw signed.error;
    const authed = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${signed.data.session.access_token}` } },
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const deniedList = await authed.rpc("list_kompis_knowledge_videos_authorized", {
      p_locale: "en",
    });
    const deniedGet = await authed.rpc("get_kompis_knowledge_video", {
      p_video_id: randomUUID(),
    });
    const deniedFilter = await authed.rpc("_kompis_knowledge_video_filter_internal", {
      p_request_audiences: ["app_customer"],
      p_workspace: "app",
      p_program_scope: null,
      p_allowed_product_refs: [],
      p_allowed_panel_refs: [],
      p_locale: "en",
      p_video_id: null,
    });

    const listDenied = Boolean(deniedList.error);
    const getDenied = Boolean(deniedGet.error);
    const filterDenied = Boolean(deniedFilter.error);
    if (listDenied && getDenied && filterDenied) {
      record(
        "AUTH_DIRECT_RETRIEVAL_DENIED",
        "PASS",
        `list=${deniedList.error?.code || deniedList.error?.message}; get=${deniedGet.error?.code || "err"}; filter=${deniedFilter.error?.code || "err"}`,
      );
    } else {
      record(
        "AUTH_DIRECT_RETRIEVAL_DENIED",
        "FAIL",
        JSON.stringify({
          list: deniedList.error || deniedList.data,
          get: deniedGet.error || deniedGet.data,
          filter: deniedFilter.error || deniedFilter.data,
        }).slice(0, 600),
      );
    }

    // Seed APP org membership for isolation (reuse Core helpers if present)
    // Minimal: insert platform_admins for mutation tests + synthetic video rows via service SQL
  } catch (e) {
    record("AUTH_USER_SETUP", "FAIL", String(e.message || e).slice(0, 400));
  }

  // Fixtures via postgres (service Management API) for targeting / isolation / approval
  try {
    videoId = randomUUID();
    const unauthorizedId = randomUUID();
    await sql(`
      insert into public.kompis_knowledge_videos (
        id, title, description, status, source, youtube_video_id, storage_path,
        audiences, product_refs, panel_refs, program_scope, locales, caption_locales,
        public_publish_approved, owner_label
      ) values
      (
        '${videoId}'::uuid,
        '${MARKER} APP install',
        'synth',
        'published_internal',
        'youtube_id',
        'dQw4w9WgXcQ',
        null,
        array['app_customer']::text[],
        array['kompis_web']::text[],
        array['install']::text[],
        null,
        array['en','xx-NEWLANG']::text[],
        array['en']::text[],
        false,
        'synth'
      ),
      (
        '${unauthorizedId}'::uuid,
        '${MARKER} GROWTH only',
        'synth',
        'published_internal',
        'youtube_id',
        'dQw4w9WgXcQ',
        null,
        array['growth_partner']::text[],
        '{}'::text[],
        '{}'::text[],
        null,
        array['en']::text[],
        '{}'::text[],
        false,
        'synth'
      );
    `);

    // Dynamic language format accepted in stored locales (xx-NEWLANG BCP47-ish: need 2-3 letter)
    // xx-NEWLANG may fail format — use 'zz' as newly registered dynamic language tag
    await sql(`
      update public.kompis_knowledge_videos
      set locales = array['en','zz']::text[]
      where id = '${videoId}'::uuid
    `);
    record("DYNAMIC_LOCALE_FORMAT", "PASS", "stored locale zz without SQL migration/registry table");

    // Service retrieval with correct audience+product
    const okApp = await service.rpc("_kompis_knowledge_video_filter_internal", {
      p_request_audiences: ["app_customer"],
      p_workspace: "app",
      p_program_scope: null,
      p_allowed_product_refs: ["kompis_web"],
      p_allowed_panel_refs: ["install"],
      p_locale: "zz",
      p_video_id: videoId,
    });
    const appItems = okApp.data?.items || [];
    if (!okApp.error && Array.isArray(appItems) && appItems.length === 1 && appItems[0]?.id === videoId) {
      record("SERVER_DERIVED_SCOPE_RETRIEVAL", "PASS", "app+product+panel+zz locale returned video");
    } else {
      record(
        "SERVER_DERIVED_SCOPE_RETRIEVAL",
        "FAIL",
        JSON.stringify({ err: okApp.error, data: okApp.data }).slice(0, 500),
      );
    }

    // Forged product/panel denied
    const forged = await service.rpc("_kompis_knowledge_video_filter_internal", {
      p_request_audiences: ["app_customer"],
      p_workspace: "app",
      p_program_scope: null,
      p_allowed_product_refs: ["forged_product"],
      p_allowed_panel_refs: ["forged_panel"],
      p_locale: "en",
      p_video_id: videoId,
    });
    const forgedItems = forged.data?.items || [];
    if (!forged.error && Array.isArray(forgedItems) && forgedItems.length === 0) {
      record("FORGED_PRODUCT_PANEL_DENIED", "PASS", "forged refs returned empty items");
    } else {
      record("FORGED_PRODUCT_PANEL_DENIED", "FAIL", JSON.stringify(forged).slice(0, 400));
    }

    // Isolation: growth audience cannot see app video; app cannot see growth
    const growthSeeApp = await service.rpc("_kompis_knowledge_video_filter_internal", {
      p_request_audiences: ["growth_partner"],
      p_workspace: "growth_partner",
      p_program_scope: null,
      p_allowed_product_refs: ["kompis_web"],
      p_allowed_panel_refs: ["install"],
      p_locale: "en",
      p_video_id: videoId,
    });
    const appSeeGrowth = await service.rpc("_kompis_knowledge_video_filter_internal", {
      p_request_audiences: ["app_customer"],
      p_workspace: "app",
      p_program_scope: null,
      p_allowed_product_refs: [],
      p_allowed_panel_refs: [],
      p_locale: "en",
      p_video_id: unauthorizedId,
    });
    const platformSeeApp = await service.rpc("_kompis_knowledge_video_filter_internal", {
      p_request_audiences: ["platform_admin"],
      p_workspace: "platform",
      p_program_scope: null,
      p_allowed_product_refs: ["kompis_web"],
      p_allowed_panel_refs: ["install"],
      p_locale: "en",
      p_video_id: videoId,
    });
    if (
      (growthSeeApp.data?.items || []).length === 0 &&
      (appSeeGrowth.data?.items || []).length === 0 &&
      (platformSeeApp.data?.items || []).length === 0
    ) {
      record("ISOLATION_APP_GROWTH_PLATFORM", "PASS", "cross-audience retrieval empty");
    } else {
      record(
        "ISOLATION_APP_GROWTH_PLATFORM",
        "FAIL",
        JSON.stringify({
          growthSeeApp: growthSeeApp.data,
          appSeeGrowth: appSeeGrowth.data,
          platformSeeApp: platformSeeApp.data,
        }).slice(0, 500),
      );
    }

    // Unauthorized existing video ID denied for wrong audience
    if ((appSeeGrowth.data?.items || []).length === 0) {
      record("UNAUTHORIZED_EXISTING_VIDEO_ID", "PASS", "growth video id not returned to app audience");
    } else {
      record("UNAUTHORIZED_EXISTING_VIDEO_ID", "FAIL", "leak");
    }

    // YouTube redaction on published_internal consumer row
    const yt = appItems[0]?.youtube_video_id;
    if (yt == null) {
      record("PRIVATE_YOUTUBE_REDACTION", "PASS", "youtube_video_id null for published_internal");
    } else {
      record("PRIVATE_YOUTUBE_REDACTION", "FAIL", `youtube leaked: ${yt}`);
    }
  } catch (e) {
    record("FIXTURES_ISOLATION", "FAIL", String(e.message || e).slice(0, 500));
  }

  // Probe 5 — public approval invalidated after targeting (session-bound admin)
  try {
    const adminEmail = `${MARKER.toLowerCase()}-admin@example.com`;
    const adminPass = `Adm_${randomUUID().replace(/-/g, "").slice(0, 20)}!aA1`;
    const adminCreated = await service.auth.admin.createUser({
      email: adminEmail,
      password: adminPass,
      email_confirm: true,
      user_metadata: { marker: MARKER, role: "synth_platform_admin" },
    });
    if (adminCreated.error) throw adminCreated.error;
    platformAdminAuthId = adminCreated.data.user.id;

    await sql(`
      insert into public.platform_admins (auth_user_id, role, status)
      values ('${platformAdminAuthId}'::uuid, 'super_admin', 'active')
      on conflict (auth_user_id) do update set role = 'super_admin', status = 'active'
    `);

    const anon = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const signedAdmin = await anon.auth.signInWithPassword({
      email: adminEmail,
      password: adminPass,
    });
    if (signedAdmin.error) throw signedAdmin.error;
    const adminClient = createClient(url, anonKey, {
      global: {
        headers: { Authorization: `Bearer ${signedAdmin.data.session.access_token}` },
      },
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const draftId = randomUUID();
    // create via service SQL then exercise RPCs as admin session
    await sql(`
      insert into public.kompis_knowledge_videos (
        id, title, description, status, source, youtube_video_id,
        audiences, product_refs, panel_refs, locales, public_publish_approved, owner_label
      ) values (
        '${draftId}'::uuid,
        '${MARKER} draft approval',
        'synth',
        'draft',
        'youtube_id',
        'dQw4w9WgXcQ',
        array['app_customer']::text[],
        '{}'::text[],
        '{}'::text[],
        array['en']::text[],
        false,
        'synth'
      )
    `);

    const approve = await adminClient.rpc("record_kompis_knowledge_video_action", {
      p_payload: { action: "approve_public", id: draftId },
    });
    if (approve.error) throw approve.error;

    const approvedRow = await sql(
      `select public_publish_approved, status from public.kompis_knowledge_videos where id = '${draftId}'::uuid`,
    );
    const approved = Array.isArray(approvedRow) ? approvedRow[0] : approvedRow;
    if (approved?.public_publish_approved !== true) {
      throw new Error(`approve_public did not set flag: ${JSON.stringify(approved)}`);
    }

    const retarget = await adminClient.rpc("record_kompis_knowledge_video_action", {
      p_payload: {
        action: "update_targeting",
        id: draftId,
        audiences: ["app_customer", "platform_support"],
        locales: ["en"],
      },
    });
    if (retarget.error) throw retarget.error;

    const after = await sql(
      `select public_publish_approved, status, audiences from public.kompis_knowledge_videos where id = '${draftId}'::uuid`,
    );
    const afterRow = Array.isArray(after) ? after[0] : after;
    if (afterRow?.public_publish_approved === false) {
      record(
        "PROBE5_PUBLIC_APPROVAL_INVALIDATED",
        "PASS",
        `draft/preview approval cleared after targeting change; status=${afterRow.status}`,
      );
    } else {
      record("PROBE5_PUBLIC_APPROVAL_INVALIDATED", "FAIL", JSON.stringify(afterRow));
    }

    const bypass = await adminClient.rpc("record_kompis_knowledge_video_action", {
      p_payload: {
        action: "publish_public",
        id: draftId,
        public_publish_approved: true,
      },
    });
    if (bypass.error && /public_approval_required/i.test(bypass.error.message)) {
      record("PROBE5_PUBLISH_BYPASS_DENIED", "PASS", bypass.error.message);
    } else {
      record(
        "PROBE5_PUBLISH_BYPASS_DENIED",
        "FAIL",
        JSON.stringify(bypass.error || bypass.data).slice(0, 400),
      );
    }

    // Probe 6 — suspended admin denied
    await sql(`
      update public.platform_admins
      set status = 'suspended'
      where auth_user_id = '${platformAdminAuthId}'::uuid
    `);
    // refresh session not required — SQL checks status each call
    const suspendedCall = await adminClient.rpc("list_kompis_knowledge_videos_admin");
    if (suspendedCall.error && /forbidden|not authorized/i.test(suspendedCall.error.message)) {
      record("PROBE6_SUSPENDED_DENIED", "PASS", suspendedCall.error.message);
    } else {
      record(
        "PROBE6_SUSPENDED_DENIED",
        "FAIL",
        JSON.stringify(suspendedCall.error || { dataLen: suspendedCall.data }).slice(0, 400),
      );
    }

    // Restore then delete fixtures handled in cleanup
    await sql(`
      update public.platform_admins set status = 'active'
      where auth_user_id = '${platformAdminAuthId}'::uuid
    `);
  } catch (e) {
    record("PROBE5_6_SESSION", "FAIL", String(e.message || e).slice(0, 600));
  }

  // API adapter signature check (repo)
  try {
    const authRoute = fs.readFileSync(
      path.join(ROOT, "app/api/platform-kompis-knowledge-video/authorized/route.ts"),
      "utf8",
    );
    const playRoute = fs.readFileSync(
      path.join(ROOT, "app/api/platform-kompis-knowledge-video/signed-playback/route.ts"),
      "utf8",
    );
    if (
      authRoute.includes("_kompis_knowledge_video_filter_internal") &&
      authRoute.includes("resolvePlatformKompisAskAccess") &&
      authRoute.includes("createServiceRoleClient") &&
      playRoute.includes("_kompis_knowledge_video_filter_internal") &&
      !authRoute.includes("list_kompis_knowledge_videos_authorized") &&
      !playRoute.includes("get_kompis_knowledge_video")
    ) {
      record("API_ADAPTERS_V31", "PASS", "authorized+signed-playback use service_role filter");
    } else {
      record("API_ADAPTERS_V31", "FAIL", "adapter mismatch");
    }
  } catch (e) {
    record("API_ADAPTERS_V31", "FAIL", String(e.message || e));
  }

  // Persistence / storage remain off (repo flags)
  try {
    const persist = fs.readFileSync(
      path.join(ROOT, "lib/platform-kompis-knowledge-video/persistence.ts"),
      "utf8",
    );
    if (
      /PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_PERSISTENCE_ENABLED === "true"/.test(persist) &&
      process.env.PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_PERSISTENCE_ENABLED !== "true"
    ) {
      record("PERSISTENCE_FLAG_OFF", "PASS", "env gate requires === true; not set in this run");
    } else if (process.env.PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_PERSISTENCE_ENABLED === "true") {
      record("PERSISTENCE_FLAG_OFF", "FAIL", "env unexpectedly true");
    } else {
      record("PERSISTENCE_FLAG_OFF", "PASS", "persistence remains off");
    }
  } catch (e) {
    record("PERSISTENCE_FLAG_OFF", "BLOCKED", String(e.message || e));
  }

  // Cleanup synthetic fixtures
  try {
    await sql(`
      delete from public.kompis_knowledge_video_audit
      where video_id in (
        select id from public.kompis_knowledge_videos where title like '${MARKER}%' or owner_label = 'synth'
      );
      delete from public.kompis_knowledge_videos
      where title like '${MARKER}%' or owner_label = 'synth';
      delete from public.platform_admins
      where auth_user_id = ${platformAdminAuthId ? `'${platformAdminAuthId}'::uuid` : "null"};
    `);
    if (userId) {
      await service.auth.admin.deleteUser(userId);
    }
    if (platformAdminAuthId) {
      await service.auth.admin.deleteUser(platformAdminAuthId);
    }
    record("CLEANUP", "PASS", "synth videos/audit/admins/users removed");
  } catch (e) {
    record("CLEANUP", "FAIL", String(e.message || e).slice(0, 400));
  }

  printSummary();
  const failed = results.some((r) => r.status === "FAIL");
  const blocked = results.some((r) => r.status === "BLOCKED");
  process.exit(failed ? 1 : blocked ? 2 : 0);
}

function printSummary() {
  console.log("\n=== CONSOLIDATED STAGING RESULT ===");
  for (const r of results) {
    console.log(`${r.status}\t${r.id}\t${r.detail}`);
  }
  const counts = results.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});
  console.log("COUNTS", JSON.stringify(counts));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
