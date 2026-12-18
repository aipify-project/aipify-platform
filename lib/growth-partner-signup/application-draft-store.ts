import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  GP_SELLER_APPLY_DRAFT_REF_COOKIE,
  GP_SELLER_APPLY_DRAFT_TTL_SECONDS,
  sanitizeSellerApplyDraft,
  type GpSellerDraftPayload,
} from "@/lib/growth-partner-signup/application-resume";
import { resolveSharedRateLimitRestCredentials } from "@/lib/public-forms/shared-rate-limit";
import { isAipifyAuthCookieHost } from "@/lib/supabase/auth-cookies";

const REDIS_PREFIX = "gp:apply-draft:v1:";
const COOKIE_VERSION = "v1";

export type SellerApplyDraftRecord = {
  v: 1;
  payload: GpSellerDraftPayload;
  boundUserId: string | null;
  createdAt: number;
};

type MemoryRow = { value: string; expiresAt: number };

const memory = new Map<string, MemoryRow>();
let testStore: Map<string, string> | null = null;

export function setSellerApplyDraftStoreForTests(store: Map<string, string> | null) {
  testStore = store;
}

function resolveDraftSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const dedicated = (env.AIPIFY_GP_SELLER_APPLY_DRAFT_SECRET ?? "").trim();
  if (dedicated.length >= 16) return dedicated;
  const form = (env.PUBLIC_FORM_VERIFICATION_SECRET ?? "").trim();
  if (form.length >= 16) return form;
  // Existing server secret already present on Production; used only as HMAC/AES key material.
  const service = (env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (service.length >= 16) return service;
  if (env.NODE_ENV !== "production") return "aipify-dev-seller-apply-draft-v1";
  return null;
}

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body, "utf8").digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function encryptPayload(plain: string, secret: string): string {
  const key = createHmac("sha256", secret).update("gp-apply-draft-aes").digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64url");
}

function decryptPayload(blob: string, secret: string): string | null {
  try {
    const buf = Buffer.from(blob, "base64url");
    if (buf.length < 29) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const enc = buf.subarray(28);
    const key = createHmac("sha256", secret).update("gp-apply-draft-aes").digest();
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function createSellerApplyDraftRef(now = Date.now()): {
  id: string;
  exp: number;
  cookieValue: string;
} | null {
  const secret = resolveDraftSecret();
  if (!secret) return null;
  const id = randomBytes(24).toString("base64url");
  const exp = Math.floor(now / 1000) + GP_SELLER_APPLY_DRAFT_TTL_SECONDS;
  const body = `${COOKIE_VERSION}.${id}.${exp}`;
  return { id, exp, cookieValue: `${body}.${sign(body, secret)}` };
}

export function parseSellerApplyDraftRef(
  cookieValue: string | null | undefined,
  now = Date.now(),
): { id: string; exp: number } | null {
  const secret = resolveDraftSecret();
  if (!secret || !cookieValue) return null;
  const parts = cookieValue.split(".");
  if (parts.length !== 4) return null;
  const [version, id, expRaw, mac] = parts;
  if (version !== COOKIE_VERSION || !id || !/^[A-Za-z0-9_-]{16,64}$/.test(id)) return null;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp * 1000 <= now) return null;
  const body = `${version}.${id}.${expRaw}`;
  if (!safeEqual(mac, sign(body, secret))) return null;
  return { id, exp };
}

export function sellerApplyDraftCookieOptions(host?: string | null): {
  httpOnly: true;
  path: string;
  maxAge: number;
  sameSite: "lax";
  secure?: boolean;
  domain?: string;
} {
  const base = {
    httpOnly: true as const,
    path: "/",
    maxAge: GP_SELLER_APPLY_DRAFT_TTL_SECONDS,
    sameSite: "lax" as const,
  };
  if (process.env.NODE_ENV !== "production") return base;
  const options = { ...base, secure: true as const };
  if (isAipifyAuthCookieHost(host)) {
    return { ...options, domain: ".aipify.ai" };
  }
  return options;
}

export function sellerApplyDraftClearCookieOptions(host?: string | null) {
  return { ...sellerApplyDraftCookieOptions(host), maxAge: 0 };
}

async function redisCommand(args: string[]): Promise<unknown> {
  const credentials = resolveSharedRateLimitRestCredentials();
  if (!credentials) return null;
  const response = await fetch(`${credentials.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${credentials.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([args]),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("seller_apply_draft_store_unavailable");
  const payload = (await response.json()) as Array<{ result?: unknown; error?: unknown }>;
  if (!Array.isArray(payload) || payload[0]?.error != null) {
    throw new Error("seller_apply_draft_store_unavailable");
  }
  return payload[0]?.result ?? null;
}

async function storeSet(key: string, value: string): Promise<void> {
  if (testStore) {
    testStore.set(key, value);
    return;
  }
  const credentials = resolveSharedRateLimitRestCredentials();
  if (credentials) {
    await redisCommand(["SET", key, value, "EX", String(GP_SELLER_APPLY_DRAFT_TTL_SECONDS)]);
    return;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("seller_apply_draft_store_unavailable");
  }
  memory.set(key, { value, expiresAt: Date.now() + GP_SELLER_APPLY_DRAFT_TTL_SECONDS * 1000 });
}

async function storeGet(key: string): Promise<string | null> {
  if (testStore) return testStore.get(key) ?? null;
  const credentials = resolveSharedRateLimitRestCredentials();
  if (credentials) {
    const result = await redisCommand(["GET", key]);
    return typeof result === "string" ? result : null;
  }
  const row = memory.get(key);
  if (!row || row.expiresAt <= Date.now()) {
    memory.delete(key);
    return null;
  }
  return row.value;
}

async function storeDel(key: string): Promise<void> {
  if (testStore) {
    testStore.delete(key);
    return;
  }
  const credentials = resolveSharedRateLimitRestCredentials();
  if (credentials) {
    await redisCommand(["DEL", key]);
    return;
  }
  memory.delete(key);
}

export async function saveSellerApplyDraft(input: {
  id: string;
  payload: unknown;
  boundUserId?: string | null;
}): Promise<boolean> {
  const secret = resolveDraftSecret();
  const payload = sanitizeSellerApplyDraft(input.payload);
  if (!secret || !payload) return false;
  const record: SellerApplyDraftRecord = {
    v: 1,
    payload,
    boundUserId: input.boundUserId ?? null,
    createdAt: Date.now(),
  };
  await storeSet(`${REDIS_PREFIX}${input.id}`, encryptPayload(JSON.stringify(record), secret));
  return true;
}

export async function loadSellerApplyDraft(input: {
  id: string;
  userId?: string | null;
}): Promise<GpSellerDraftPayload | null> {
  const secret = resolveDraftSecret();
  if (!secret) return null;
  const blob = await storeGet(`${REDIS_PREFIX}${input.id}`);
  if (!blob) return null;
  const plain = decryptPayload(blob, secret);
  if (!plain) return null;
  try {
    const record = JSON.parse(plain) as SellerApplyDraftRecord;
    if (record?.v !== 1) return null;
    if (record.boundUserId && input.userId && record.boundUserId !== input.userId) {
      return null;
    }
    if (!record.boundUserId && input.userId) {
      record.boundUserId = input.userId;
      await storeSet(`${REDIS_PREFIX}${input.id}`, encryptPayload(JSON.stringify(record), secret));
    }
    return sanitizeSellerApplyDraft(record.payload);
  } catch {
    return null;
  }
}

export async function deleteSellerApplyDraft(id: string): Promise<void> {
  await storeDel(`${REDIS_PREFIX}${id}`);
}

export { GP_SELLER_APPLY_DRAFT_REF_COOKIE };