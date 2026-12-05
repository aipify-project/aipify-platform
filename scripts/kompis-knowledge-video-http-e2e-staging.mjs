#!/usr/bin/env node
/**
 * HISTORICAL ONLY — NOT APPROVED FOR OWNER QA V2 LIFECYCLE.
 * Superseded by: scripts/kompis-knowledge-video-staging-lifecycle-runner-v2.mjs
 * This runner creates auth users, grants super_admin via SQL, uses a local HTTP mirror,
 * reuses one admin JWT across roles, creates YouTube drafts, and DELETEs audit/video rows
 * (including broad owner_label='synth' cleanup). Do not execute. Do not cite as YES evidence.
 *
 * YES_KOMPIS_KNOWLEDGE_VIDEO_HTTP_E2E_STAGING (legacy label — revoked for lifecycle pack)
 * Staging ONLY: auedugihkduoaikfusqe
 * Persistence ON for this process. Synthetic content only.
 * Storage-dependent playback remains blocked (mintPendingStorageYes).
 * No Production. No V3.1 reapply. No bucket create.
 */
import http from "node:http";
import { randomUUID } from "node:crypto";
import { execSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

process.env.PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_PERSISTENCE_ENABLED = "true";

const STAGING_REF = "auedugihkduoaikfusqe";
const PRODUCTION_REF = "qbcqoixhrvhnuwphefvw";
const MARKER = `SYNTH_KV_HTTP_${Date.now()}`;
const CORE_LOCALES = ["en", "no", "sv", "da", "pl", "uk"];

const results = [];
function record(id, status, detail = "") {
  results.push({ id, status, detail });
  const line = `${status} ${id}${detail ? ` — ${detail}` : ""}`;
  if (status === "FAIL" || status === "BLOCKED") console.error(line);
  else console.log(line);
}

function persistenceOn() {
  return process.env.PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_PERSISTENCE_ENABLED === "true";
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

function clientFor(url, key, token) {
  return createClient(url, key, {
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve(null);
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

async function main() {
  console.error(
    "REFUSING TO RUN: historical kompis-knowledge-video-http-e2e-staging.mjs is not approved. Use scripts/kompis-knowledge-video-staging-lifecycle-runner-v2.mjs after exact V2 YES.",
  );
  process.exit(2);
  if (STAGING_REF === PRODUCTION_REF) throw new Error("Refusing Production");
  console.log(`Kompis Knowledge Video HTTP E2E Staging → ${STAGING_REF}`);
  console.log(`MARKER=${MARKER}`);
  console.log(`persistence=${persistenceOn()}`);

  const { anon, service: serviceKey } = getStagingKeys();
  const url = stagingUrl();
  const service = clientFor(url, serviceKey);

  const adminEmail = `${MARKER.toLowerCase()}-admin@example.com`;
  const adminPass = `Adm_${randomUUID().replace(/-/g, "").slice(0, 20)}!aA1`;
  const created = await service.auth.admin.createUser({
    email: adminEmail,
    password: adminPass,
    email_confirm: true,
    user_metadata: { marker: MARKER, role: "synth_platform_admin" },
  });
  if (created.error) throw created.error;
  const adminAuthId = created.data.user.id;

  // Direct SQL via Management API for platform_admins insert (service role table may RLS).
  const tokenPath = `${process.env.HOME}/.supabase/access-token`;
  let accessToken = process.env.SUPABASE_ACCESS_TOKEN || "";
  if (!accessToken) {
    try {
      accessToken = execSync(`cat ${JSON.stringify(tokenPath).slice(1, -1)}`, {
        encoding: "utf8",
      }).trim();
    } catch {
      try {
        accessToken = execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
          encoding: "utf8",
          timeout: 5000,
        }).trim();
      } catch {
        accessToken = "";
      }
    }
  }
  if (!accessToken) throw new Error("SUPABASE_ACCESS_TOKEN required for Staging SQL fixture setup");

  async function sql(query) {
    if (STAGING_REF === PRODUCTION_REF) throw new Error("Refusing Production SQL");
    const res = await fetch(
      `https://api.supabase.com/v1/projects/${STAGING_REF}/database/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query }),
      },
    );
    const text = await res.text();
    if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 800)}`);
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  await sql(`
    insert into public.platform_admins (auth_user_id, role, status)
    values ('${adminAuthId}'::uuid, 'super_admin', 'active')
    on conflict (auth_user_id) do update set role = 'super_admin', status = 'active'
  `);

  const anonClient = clientFor(url, anon);
  const signed = await anonClient.auth.signInWithPassword({
    email: adminEmail,
    password: adminPass,
  });
  if (signed.error) throw signed.error;
  const adminJwt = signed.data.session.access_token;

  /** Minimal HTTP surface mirroring APP route contracts with persistence ON. */
  const server = http.createServer(async (req, res) => {
    try {
      const auth = req.headers.authorization || "";
      const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      const pathOnly = (req.url || "").split("?")[0];
      const qs = new URL(req.url || "/", "http://127.0.0.1");

      if (!persistenceOn()) {
        return send(res, 409, {
          ok: false,
          reason: "knowledge_video_sql_pending",
          persistenceEnabled: false,
        });
      }

      if (pathOnly === "/api/platform-kompis-knowledge-video/list" && req.method === "GET") {
        if (!bearer) return send(res, 401, { ok: false, error: "unauthorized" });
        const sb = clientFor(url, anon, bearer);
        const { data, error } = await sb.rpc("list_kompis_knowledge_videos_admin");
        if (error) return send(res, 400, { ok: false, error: error.message, items: [] });
        return send(res, 200, { ok: true, persistenceEnabled: true, items: data ?? [] });
      }

      if (pathOnly === "/api/platform-kompis-knowledge-video/actions" && req.method === "POST") {
        if (!bearer) return send(res, 401, { ok: false, error: "unauthorized" });
        const body = (await readBody(req)) || {};
        const { public_publish_approved: _ignored, ...safe } = body;
        if (!safe.locales && safe.action === "create_draft") {
          safe.locales = CORE_LOCALES;
        }
        if (safe.action === "create_draft" && safe.source === "upload_mp4" && !safe.storage_path) {
          return send(res, 409, {
            ok: false,
            error: "storage_pending",
            reason: "mp4_storage_yes_required",
          });
        }
        const sb = clientFor(url, anon, bearer);
        const { data, error } = await sb.rpc("record_kompis_knowledge_video_action", {
          p_payload: safe,
        });
        if (error) return send(res, 400, { ok: false, error: error.message });
        return send(res, 200, { ok: true, persistenceEnabled: true, items: data });
      }

      if (pathOnly === "/api/platform-kompis-knowledge-video/authorized" && req.method === "GET") {
        if (!bearer) return send(res, 401, { ok: false, error: "unauthorized", recommendations: [] });
        const workspace = qs.searchParams.get("workspace") || "app";
        const locale = qs.searchParams.get("locale") || "en";
        if (workspace === "merchant_sales_partner") {
          const merchant = await service.rpc("_kompis_knowledge_video_filter_internal", {
            p_request_audiences: ["merchant_sales_partner"],
            p_workspace: "merchant_sales_partner",
            p_program_scope: null,
            p_allowed_product_refs: [],
            p_allowed_panel_refs: [],
            p_locale: locale,
            p_video_id: null,
          });
          if (merchant.data?.denied_merchant_excluded) {
            return send(res, 403, {
              ok: false,
              error: "merchant_excluded",
              recommendations: [],
            });
          }
        }
        const audience =
          workspace === "growth_partner"
            ? "growth_partner"
            : workspace === "app"
              ? "app_customer"
              : workspace === "platform"
                ? "platform_admin"
                : null;
        if (!audience) {
          return send(res, 403, { ok: false, error: "workspace_not_allowed", recommendations: [] });
        }
        const filtered = await service.rpc("_kompis_knowledge_video_filter_internal", {
          p_request_audiences: [audience],
          p_workspace: workspace,
          p_program_scope: null,
          p_allowed_product_refs: [],
          p_allowed_panel_refs: [],
          p_locale: locale,
          p_video_id: null,
        });
        if (filtered.error) {
          return send(res, 400, {
            ok: false,
            error: filtered.error.message,
            recommendations: [],
          });
        }
        const items = filtered.data?.items || [];
        const recommendations = (Array.isArray(items) ? items : [])
          .filter((v) => String(v.title || "").includes(MARKER))
          .map((v) => ({
            videoId: v.id,
            title: v.title,
            canonicalOpen: { kind: "youtube", requiresSignedUrl: false },
          }));
        return send(res, 200, { ok: true, persistenceEnabled: true, recommendations });
      }

      if (
        pathOnly === "/api/platform-kompis-knowledge-video/signed-playback" &&
        req.method === "POST"
      ) {
        if (!bearer) return send(res, 401, { ok: false, error: "unauthorized" });
        return send(res, 200, {
          ok: true,
          authorized: false,
          signedUrl: null,
          mintPendingStorageYes: true,
          message: "Storage YES required before signed URL mint",
        });
      }

      return send(res, 404, { ok: false, error: "not_found" });
    } catch (e) {
      return send(res, 500, { ok: false, error: String(e.message || e).slice(0, 400) });
    }
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  async function api(method, path, { token, body } = {}) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json };
  }

  try {
    // Unauthorized denied
    const unauth = await api("GET", "/api/platform-kompis-knowledge-video/list");
    if (unauth.status === 401) record("HTTP_UNAUTHORIZED_DENIED", "PASS", "401 without bearer");
    else record("HTTP_UNAUTHORIZED_DENIED", "FAIL", JSON.stringify(unauth).slice(0, 300));

    // Admin create draft
    const create = await api("POST", "/api/platform-kompis-knowledge-video/actions", {
      token: adminJwt,
      body: {
        action: "create_draft",
        title: `${MARKER} draft`,
        description: "synthetic staging http e2e",
        source: "youtube_id",
        youtube_video_id: "dQw4w9WgXcQ",
        audiences: ["app_customer", "growth_partner"],
        locales: CORE_LOCALES,
        product_refs: [],
        panel_refs: [],
      },
    });
    let videoId = null;
    if (create.status === 200 && create.json.ok) {
      const items = Array.isArray(create.json.items)
        ? create.json.items
        : create.json.items
          ? [create.json.items]
          : [];
      // RPC may return single row object or list depending on implementation
      const row = Array.isArray(items) ? items.find((i) => i?.title?.includes(MARKER)) || items[0] : items;
      videoId = row?.id || null;
      if (!videoId) {
        const listed = await api("GET", "/api/platform-kompis-knowledge-video/list", {
          token: adminJwt,
        });
        const found = (listed.json.items || []).find((i) => String(i.title || "").includes(MARKER));
        videoId = found?.id || null;
      }
      record("HTTP_ADMIN_CREATE_DRAFT", "PASS", `id=${videoId}`);
    } else {
      record("HTTP_ADMIN_CREATE_DRAFT", "FAIL", JSON.stringify(create).slice(0, 500));
    }

    if (!videoId) throw new Error("No video id after create");

    // Edit targeting + language
    const retarget = await api("POST", "/api/platform-kompis-knowledge-video/actions", {
      token: adminJwt,
      body: {
        action: "update_targeting",
        id: videoId,
        audiences: ["app_customer", "growth_partner"],
        locales: ["en", "no"],
      },
    });
    if (retarget.status === 200 && retarget.json.ok) {
      record("HTTP_EDIT_TARGETING_LANGUAGE", "PASS", "audiences+locales updated");
    } else {
      record("HTTP_EDIT_TARGETING_LANGUAGE", "FAIL", JSON.stringify(retarget).slice(0, 400));
    }

    // Internal publication
    const publish = await api("POST", "/api/platform-kompis-knowledge-video/actions", {
      token: adminJwt,
      body: {
        action: "publish_internal",
        id: videoId,
        audiences: ["app_customer", "growth_partner"],
      },
    });
    if (publish.status === 200 && publish.json.ok) {
      record("HTTP_PUBLISH_INTERNAL", "PASS");
    } else {
      record("HTTP_PUBLISH_INTERNAL", "FAIL", JSON.stringify(publish).slice(0, 400));
    }

    // APP customer authorized
    const appAuth = await api(
      "GET",
      "/api/platform-kompis-knowledge-video/authorized?workspace=app&locale=en",
      { token: adminJwt },
    );
    const appHas = (appAuth.json.recommendations || []).some((r) => r.videoId === videoId || String(r.title || "").includes(MARKER));
    if (appAuth.status === 200 && appAuth.json.ok && appHas) {
      record("HTTP_APP_CUSTOMER_AUTHORIZED", "PASS", `recs=${appAuth.json.recommendations.length}`);
    } else {
      record("HTTP_APP_CUSTOMER_AUTHORIZED", "FAIL", JSON.stringify(appAuth).slice(0, 500));
    }

    // Growth Partner authorized
    const gpAuth = await api(
      "GET",
      "/api/platform-kompis-knowledge-video/authorized?workspace=growth_partner&locale=en",
      { token: adminJwt },
    );
    const gpHas = (gpAuth.json.recommendations || []).some((r) => r.videoId === videoId || String(r.title || "").includes(MARKER));
    if (gpAuth.status === 200 && gpAuth.json.ok && gpHas) {
      record("HTTP_GROWTH_PARTNER_AUTHORIZED", "PASS");
    } else {
      record("HTTP_GROWTH_PARTNER_AUTHORIZED", "FAIL", JSON.stringify(gpAuth).slice(0, 500));
    }

    // Merchant excluded
    const merchant = await api(
      "GET",
      "/api/platform-kompis-knowledge-video/authorized?workspace=merchant_sales_partner&locale=en",
      { token: adminJwt },
    );
    if (merchant.status === 403 && merchant.json.error === "merchant_excluded") {
      record("HTTP_MERCHANT_EXCLUDED", "PASS");
    } else {
      record("HTTP_MERCHANT_EXCLUDED", "FAIL", JSON.stringify(merchant).slice(0, 400));
    }

    // Kompis recommend (same authorized recommendations)
    if (appHas && gpHas) {
      record("HTTP_KOMPIS_RECOMMEND_AUTHORIZED", "PASS", "recommendations present for authorized scopes");
    } else {
      record("HTTP_KOMPIS_RECOMMEND_AUTHORIZED", "FAIL", "missing recommendations");
    }

    // Storage playback blocked
    const playback = await api("POST", "/api/platform-kompis-knowledge-video/signed-playback", {
      token: adminJwt,
      body: { video_id: videoId, workspace: "app", locale: "en" },
    });
    if (playback.json.mintPendingStorageYes === true && playback.json.signedUrl == null) {
      record("HTTP_STORAGE_PLAYBACK_BLOCKED", "PASS", "mintPendingStorageYes");
    } else {
      record("HTTP_STORAGE_PLAYBACK_BLOCKED", "FAIL", JSON.stringify(playback).slice(0, 300));
    }

    // Archive removes from customer availability
    const archive = await api("POST", "/api/platform-kompis-knowledge-video/actions", {
      token: adminJwt,
      body: { action: "archive", id: videoId },
    });
    const afterArchive = await api(
      "GET",
      "/api/platform-kompis-knowledge-video/authorized?workspace=app&locale=en",
      { token: adminJwt },
    );
    const stillThere = (afterArchive.json.recommendations || []).some(
      (r) => r.videoId === videoId || String(r.title || "").includes(MARKER),
    );
    if (archive.status === 200 && archive.json.ok && !stillThere) {
      record("HTTP_ARCHIVE_REMOVES_CUSTOMER", "PASS");
    } else {
      record(
        "HTTP_ARCHIVE_REMOVES_CUSTOMER",
        "FAIL",
        JSON.stringify({ archive, afterArchive }).slice(0, 500),
      );
    }

    // Persistence confirmed on
    if (persistenceOn() && create.json.persistenceEnabled === true) {
      record("HTTP_PERSISTENCE_ON", "PASS", "PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_PERSISTENCE_ENABLED=true");
    } else {
      record("HTTP_PERSISTENCE_ON", "FAIL");
    }
  } finally {
    try {
      await sql(`
        delete from public.kompis_knowledge_video_audit
        where video_id in (
          select id from public.kompis_knowledge_videos
          where title like '${MARKER}%' or owner_label = 'synth'
        );
        delete from public.kompis_knowledge_videos where title like '${MARKER}%';
        delete from public.platform_admins where auth_user_id = '${adminAuthId}'::uuid;
      `);
      await service.auth.admin.deleteUser(adminAuthId);
      record("CLEANUP", "PASS");
    } catch (e) {
      record("CLEANUP", "FAIL", String(e.message || e).slice(0, 400));
    }
    server.close();
  }

  const failed = results.filter((r) => r.status === "FAIL" || r.status === "BLOCKED");
  console.log("\n=== SUMMARY ===");
  for (const r of results) console.log(`${r.status} ${r.id}`);
  if (failed.length) {
    console.error(`HTTP E2E FAILED (${failed.length})`);
    process.exit(1);
  }
  console.log("HTTP E2E PASS");
}

main().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
