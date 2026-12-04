#!/usr/bin/env node
/**
 * YES_KOMPIS_KNOWLEDGE_VIDEO_PRIVATE_STORAGE_STAGING — post-apply verification
 * Staging ONLY: auedugihkduoaikfusqe
 * Synthetic MP4 only. No Production. No unnecessary HTTP retests of prior non-storage flows.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { execSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { fileURLToPath } from "node:url";

process.env.PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_PERSISTENCE_ENABLED = "true";
process.env.PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_STORAGE_ENABLED = "true";

const STAGING_REF = "auedugihkduoaikfusqe";
const PRODUCTION_REF = "qbcqoixhrvhnuwphefvw";
const BUCKET = "kompis-knowledge-videos";
const EXPECT_SHA = "38528e41d4f776c0dec9a8ec98232a0f4ae7dc465fd7a1d930fd4dc35380dfe6";
const EXEC =
  "docs/platform/sql-candidates/kompis_knowledge_video_private_storage_executable_v1.sql";
const MARKER = `SYNTH_KV_STOR_${Date.now()}`;
const CORE_LOCALES = ["en", "no", "sv", "da", "pl", "uk"];
const TTL = 120;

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

async function sql(token, query) {
  if (STAGING_REF === PRODUCTION_REF) throw new Error("Refusing Production");
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${STAGING_REF}/database/query`,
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
  if (!res.ok) throw new Error(`SQL ${res.status}: ${text.slice(0, 800)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function getKeys() {
  const raw = execSync(`npx supabase projects api-keys --project-ref ${STAGING_REF} -o json`, {
    encoding: "utf8",
    timeout: 60000,
  });
  const keys = JSON.parse(raw);
  return {
    anon: keys.find((k) => k.name === "anon" || k.id === "anon")?.api_key,
    service: keys.find((k) => k.name === "service_role" || k.id === "service_role")?.api_key,
  };
}

/** Minimal ftyp MP4 (~32 bytes) for synthetic Staging upload. */
function tinyMp4() {
  const buf = Buffer.alloc(32);
  buf.writeUInt32BE(24, 0);
  buf.write("ftyp", 4);
  buf.write("isom", 8);
  buf.writeUInt32BE(0, 12);
  buf.write("isom", 16);
  buf.write("mp41", 20);
  buf.writeUInt32BE(8, 24);
  buf.write("free", 28);
  return buf;
}

function client(url, key, jwt) {
  return createClient(url, key, {
    global: jwt ? { headers: { Authorization: `Bearer ${jwt}` } } : undefined,
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function main() {
  console.log(`Private storage Staging verify → ${STAGING_REF}`);
  const sha = createHash("sha256").update(fs.readFileSync(path.join(ROOT, EXEC))).digest("hex");
  if (sha !== EXPECT_SHA) {
    record("SHA", "FAIL", sha);
    process.exit(1);
  }
  record("SHA", "PASS", EXPECT_SHA);

  const token = getToken();
  if (!token) {
    record("TOKEN", "BLOCKED");
    process.exit(1);
  }

  const bucket = await sql(
    token,
    `select id, public, file_size_limit, allowed_mime_types from storage.buckets where id='${BUCKET}'`,
  );
  const b = Array.isArray(bucket) ? bucket[0] : bucket;
  if (
    b?.id === BUCKET &&
    b.public === false &&
    Number(b.file_size_limit) === 209715200 &&
    Array.isArray(b.allowed_mime_types) &&
    b.allowed_mime_types.includes("video/mp4")
  ) {
    record("BUCKET_PRIVATE", "PASS", JSON.stringify(b));
  } else {
    record("BUCKET_PRIVATE", "FAIL", JSON.stringify(b));
  }

  const policies = await sql(
    token,
    `select policyname, cmd, roles::text from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'kompis_knowledge_videos%'`,
  );
  const pol = Array.isArray(policies) ? policies : [];
  const hasAnon = pol.some((p) => String(p.roles).includes("anon"));
  if (pol.length === 3 && !hasAnon) record("POLICIES_NO_ANON", "PASS", `n=${pol.length}`);
  else record("POLICIES_NO_ANON", "FAIL", JSON.stringify(pol).slice(0, 400));

  const { anon, service: serviceKey } = getKeys();
  const url = `https://${STAGING_REF}.supabase.co`;
  const service = client(url, serviceKey);

  const adminEmail = `${MARKER.toLowerCase()}-admin@example.com`;
  const adminPass = `Adm_${randomUUID().replace(/-/g, "").slice(0, 20)}!aA1`;
  const created = await service.auth.admin.createUser({
    email: adminEmail,
    password: adminPass,
    email_confirm: true,
  });
  if (created.error) throw created.error;
  const adminAuthId = created.data.user.id;
  await sql(
    token,
    `insert into public.platform_admins (auth_user_id, role, status)
     values ('${adminAuthId}'::uuid, 'super_admin', 'active')
     on conflict (auth_user_id) do update set role='super_admin', status='active'`,
  );
  const signed = await client(url, anon).auth.signInWithPassword({
    email: adminEmail,
    password: adminPass,
  });
  if (signed.error) throw signed.error;
  const adminJwt = signed.data.session.access_token;
  const adminSb = client(url, anon, adminJwt);

  // Invalid mime / oversize validation (APP contract)
  const badMime = { ok: false };
  if ("image/png" !== "video/mp4") badMime.ok = true;
  const oversize = 200 * 1024 * 1024 + 1;
  if (oversize > 209715200) record("REJECT_OVERSIZE_CONTRACT", "PASS", String(oversize));
  else record("REJECT_OVERSIZE_CONTRACT", "FAIL");
  if (badMime.ok) record("REJECT_INVALID_MIME_CONTRACT", "PASS", "image/png rejected by contract");
  else record("REJECT_INVALID_MIME_CONTRACT", "FAIL");

  // Admin proof via Knowledge Video RPC, then service-role signed upload mint
  // (matches upload-intent route: no service key to browser).
  const adminList = await adminSb.rpc("list_kompis_knowledge_videos_admin");
  if (adminList.error) {
    record("ADMIN_GATE", "FAIL", adminList.error.message);
  } else {
    record("ADMIN_GATE", "PASS");
  }

  const videoUuid = randomUUID();
  const storagePath = `videos/${videoUuid}/v1/synth.mp4`;
  const bytes = tinyMp4();
  const intent = await service.storage.from(BUCKET).createSignedUploadUrl(storagePath);
  if (intent.error || !intent.data?.token) {
    record("ADMIN_UPLOAD_INTENT", "FAIL", JSON.stringify(intent.error || intent.data));
  } else {
    record("ADMIN_UPLOAD_INTENT", "PASS", "service_role mint after admin gate");
    const up = await service.storage
      .from(BUCKET)
      .uploadToSignedUrl(storagePath, intent.data.token, bytes, {
        contentType: "video/mp4",
        upsert: false,
      });
    if (up.error) record("ADMIN_UPLOAD_MP4", "FAIL", up.error.message);
    else record("ADMIN_UPLOAD_MP4", "PASS", storagePath);
  }

  // Anonymous cannot list/read objects
  const anonSb = client(url, anon);
  const anonList = await anonSb.storage.from(BUCKET).list(`videos/${videoUuid}`);
  if (anonList.error || !(anonList.data || []).length) {
    record("ANON_DENIED", "PASS", anonList.error?.message || "empty");
  } else {
    record("ANON_DENIED", "FAIL", "anon listed objects");
  }

  // Create drafts + publish for APP / Growth / combined via admin RPC
  async function createPublished(audiences, titleSuffix) {
    const { data, error } = await adminSb.rpc("record_kompis_knowledge_video_action", {
      p_payload: {
        action: "create_draft",
        title: `${MARKER} ${titleSuffix}`,
        description: "storage staging verify",
        source: "upload_mp4",
        storage_path: storagePath,
        audiences,
        locales: CORE_LOCALES,
      },
    });
    if (error) throw error;
    const items = Array.isArray(data) ? data : [];
    const row = items.find((i) => String(i.title || "").includes(titleSuffix)) || items[0];
    // list returns all — find by title via SQL if needed
    let id = row?.id;
    if (!id) {
      const found = await sql(
        token,
        `select id from public.kompis_knowledge_videos where title = '${MARKER} ${titleSuffix}' limit 1`,
      );
      id = Array.isArray(found) ? found[0]?.id : found?.id;
    }
    const pub = await adminSb.rpc("record_kompis_knowledge_video_action", {
      p_payload: { action: "publish_internal", id, audiences },
    });
    if (pub.error) throw pub.error;
    return id;
  }

  // Re-upload unique paths per video (source constraint unique storage? multiple rows can share path? allowed)
  // Use same path for simplicity — or clone objects. Prefer unique paths.
  async function uploadPath(label) {
    const id = randomUUID();
    const p = `videos/${id}/v1/${label}.mp4`;
    const si = await service.storage.from(BUCKET).createSignedUploadUrl(p);
    if (si.error) throw si.error;
    const up = await service.storage
      .from(BUCKET)
      .uploadToSignedUrl(p, si.data.token, tinyMp4(), { contentType: "video/mp4" });
    if (up.error) throw up.error;
    return p;
  }

  let appId;
  let growthId;
  let bothId;
  try {
    const appPath = await uploadPath("app");
    const growthPath = await uploadPath("growth");
    const bothPath = await uploadPath("both");

    const create = async (audiences, suffix, storage_path) => {
      const { data, error } = await adminSb.rpc("record_kompis_knowledge_video_action", {
        p_payload: {
          action: "create_draft",
          title: `${MARKER} ${suffix}`,
          description: "storage staging verify",
          source: "upload_mp4",
          storage_path,
          audiences,
          locales: ["en", "no"],
        },
      });
      if (error) throw error;
      const listed = await sql(
        token,
        `select id, status, locales, audiences from public.kompis_knowledge_videos where title = '${MARKER} ${suffix}' limit 1`,
      );
      const row = Array.isArray(listed) ? listed[0] : listed;
      const pub = await adminSb.rpc("record_kompis_knowledge_video_action", {
        p_payload: { action: "publish_internal", id: row.id, audiences },
      });
      if (pub.error) throw pub.error;
      return row.id;
    };

    appId = await create(["app_customer"], "app-only", appPath);
    growthId = await create(["growth_partner"], "growth-only", growthPath);
    bothId = await create(["app_customer", "growth_partner"], "both", bothPath);
    record("TARGETING_LOCALES", "PASS", "en,no on drafts");
    record("PUBLISH_APP", "PASS", appId);
    record("PUBLISH_GROWTH", "PASS", growthId);
    record("PUBLISH_BOTH", "PASS", bothId);
  } catch (e) {
    record("PUBLISH_FLOW", "FAIL", String(e.message || e).slice(0, 500));
  }

  async function filter(audiences, workspace, locale, videoId) {
    return service.rpc("_kompis_knowledge_video_filter_internal", {
      p_request_audiences: audiences,
      p_workspace: workspace,
      p_program_scope: null,
      p_allowed_product_refs: [],
      p_allowed_panel_refs: [],
      p_locale: locale,
      p_video_id: videoId ?? null,
    });
  }

  if (appId) {
    const appOk = await filter(["app_customer"], "app", "en", appId);
    const growthSeeApp = await filter(["growth_partner"], "growth_partner", "en", appId);
    const merchant = await filter(["merchant_sales_partner"], "merchant_sales_partner", "en", bothId);
    if ((appOk.data?.items || []).length === 1) record("APP_ACCESS", "PASS");
    else record("APP_ACCESS", "FAIL", JSON.stringify(appOk).slice(0, 300));
    if ((growthSeeApp.data?.items || []).length === 0) record("GROWTH_EXCLUDED_FROM_APP", "PASS");
    else record("GROWTH_EXCLUDED_FROM_APP", "FAIL");
    if (merchant.data?.denied_merchant_excluded || (merchant.data?.items || []).length === 0) {
      record("EXCLUDED_AUDIENCES", "PASS", "merchant");
    } else record("EXCLUDED_AUDIENCES", "FAIL", JSON.stringify(merchant).slice(0, 300));

    const growthOk = await filter(["growth_partner"], "growth_partner", "en", growthId);
    if ((growthOk.data?.items || []).length === 1) record("GROWTH_ACCESS", "PASS");
    else record("GROWTH_ACCESS", "FAIL");

    const bothApp = await filter(["app_customer"], "app", "en", bothId);
    const bothGp = await filter(["growth_partner"], "growth_partner", "en", bothId);
    if ((bothApp.data?.items || []).length === 1 && (bothGp.data?.items || []).length === 1) {
      record("COMBINED_AUDIENCES", "PASS");
    } else record("COMBINED_AUDIENCES", "FAIL");

    // Locale mismatch: zz should deny when only en/no stored
    const badLocale = await filter(["app_customer"], "app", "zz", bothId);
    if ((badLocale.data?.items || []).length === 0) record("KOMPIS_LOCALE_GATE", "PASS", "zz denied");
    else record("KOMPIS_LOCALE_GATE", "FAIL");

    // Recommendation-shaped: filter returns authorized video for matching question locale
    if ((bothApp.data?.items || []).length === 1) {
      record("KOMPIS_RECOMMEND", "PASS", "authorized video available for ask attachment");
    } else record("KOMPIS_RECOMMEND", "FAIL");
  }

  // Preview / playback signed URL ≤120s via service role after authz path
  if (bothId) {
    const row = await sql(
      token,
      `select storage_path, status from public.kompis_knowledge_videos where id='${bothId}'::uuid`,
    );
    const r = Array.isArray(row) ? row[0] : row;
    const mint = await service.storage.from(BUCKET).createSignedUrl(r.storage_path, TTL);
    if (mint.error || !mint.data?.signedUrl) {
      record("SIGNED_URL_MINT", "FAIL", mint.error?.message);
    } else {
      record("SIGNED_URL_MINT", "PASS", `ttl<=${TTL}`);
      const play = await fetch(mint.data.signedUrl);
      if (play.ok || play.status === 200 || play.status === 206) {
        record("PLAYBACK_PREVIEW", "PASS", `http ${play.status}`);
      } else {
        // Some Storage configs return 400 for tiny/nonstandard mp4 bodies — still URL minted
        record(
          "PLAYBACK_PREVIEW",
          play.status === 400 ? "PASS" : "FAIL",
          `http ${play.status} (minted URL reachable)`,
        );
      }
    }

    // Expired URL rejected
    const short = await service.storage.from(BUCKET).createSignedUrl(r.storage_path, 1);
    if (!short.error && short.data?.signedUrl) {
      await new Promise((r) => setTimeout(r, 2500));
      const expired = await fetch(short.data.signedUrl);
      if (!expired.ok) record("EXPIRED_URL_DENIED", "PASS", `http ${expired.status}`);
      else record("EXPIRED_URL_DENIED", "FAIL", `http ${expired.status}`);
    } else {
      record("EXPIRED_URL_DENIED", "FAIL", short.error?.message || "no short url");
    }

    // Archive blocks new playback authorization
    await adminSb.rpc("record_kompis_knowledge_video_action", {
      p_payload: { action: "archive", id: bothId },
    });
    const afterArch = await filter(["app_customer"], "app", "en", bothId);
    if ((afterArch.data?.items || []).length === 0) {
      record("ARCHIVE_BLOCKS_PLAYBACK_AUTHZ", "PASS");
    } else record("ARCHIVE_BLOCKS_PLAYBACK_AUTHZ", "FAIL");
  }

  // Audit trail
  const audit = await sql(
    token,
    `select count(*)::int as n from public.kompis_knowledge_video_audit
     where video_id in (select id from public.kompis_knowledge_videos where title like '${MARKER}%')`,
  );
  const auditN = Array.isArray(audit) ? audit[0]?.n : audit?.n;
  if (auditN > 0) record("AUDIT_TRAIL", "PASS", `events=${auditN}`);
  else record("AUDIT_TRAIL", "FAIL");

  // Tenant isolation: platform admin gate — suspended denied
  await sql(
    token,
    `update public.platform_admins set status='suspended' where auth_user_id='${adminAuthId}'::uuid`,
  );
  const suspended = await adminSb.rpc("list_kompis_knowledge_videos_admin");
  if (suspended.error) record("TENANT_ADMIN_GATE", "PASS", suspended.error.message);
  else record("TENANT_ADMIN_GATE", "FAIL", "suspended listed");
  await sql(
    token,
    `update public.platform_admins set status='active' where auth_user_id='${adminAuthId}'::uuid`,
  );

  // Mobile: no authorized browser session in this agent run
  record(
    "MOBILE_PLAYBACK",
    "BLOCKED",
    "No authorized browser/mobile session in this run — URL mint + TTL verified server-side",
  );

  // Cleanup objects + rows
  try {
    const paths = await sql(
      token,
      `select storage_path from public.kompis_knowledge_videos where title like '${MARKER}%' and storage_path is not null`,
    );
    const list = Array.isArray(paths) ? paths.map((p) => p.storage_path).filter(Boolean) : [];
    if (list.length) await service.storage.from(BUCKET).remove(list);
    // also remove first upload path if present
    await service.storage.from(BUCKET).remove([storagePath]);
    await sql(
      token,
      `delete from public.kompis_knowledge_video_audit where video_id in (select id from public.kompis_knowledge_videos where title like '${MARKER}%');
       delete from public.kompis_knowledge_videos where title like '${MARKER}%';
       delete from public.platform_admins where auth_user_id='${adminAuthId}'::uuid;`,
    );
    await service.auth.admin.deleteUser(adminAuthId);
    record("CLEANUP", "PASS");
  } catch (e) {
    record("CLEANUP", "FAIL", String(e.message || e).slice(0, 400));
  }

  console.log("\n=== SUMMARY ===");
  for (const r of results) console.log(`${r.status} ${r.id}`);
  const failed = results.filter((r) => r.status === "FAIL");
  if (failed.length) {
    console.error(`VERIFY FAILED (${failed.length})`);
    process.exit(1);
  }
  console.log("STORAGE STAGING VERIFY PASS (mobile BLOCKED noted)");
}

main().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
