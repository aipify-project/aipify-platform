/**
 * SERVER-ONLY company certificate logo bytes.
 * HTTPS fetch or private storage download. Never substitutes the Aipify logo.
 */
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED,
  SALES_PARTNER_PRIVATE_STORAGE_BUCKET,
} from "@/lib/shared-marketing/private-storage-contract";

const MAX_LOGO_BYTES = 1_500_000;
const FETCH_TIMEOUT_MS = 4000;

export type CertificateLogoBytes = {
  bytes: Uint8Array;
  kind: "png" | "jpg";
};

function isPrivateHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local")) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const parts = host.split(".").map((part) => Number(part));
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
  }
  if (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) {
    return true;
  }
  return false;
}

function sniffImageKind(bytes: Uint8Array): "png" | "jpg" | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpg";
  }
  return null;
}

function asLogo(bytes: Uint8Array): CertificateLogoBytes | null {
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_LOGO_BYTES) return null;
  const kind = sniffImageKind(bytes);
  return kind ? { bytes, kind } : null;
}

async function fetchHttpsLogo(url: string): Promise<CertificateLogoBytes | null> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (isPrivateHostname(parsed.hostname)) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
      headers: { Accept: "image/png,image/jpeg" },
    });
    if (response.status !== 200) return null;
    const length = Number(response.headers.get("content-length") ?? "0");
    if (Number.isFinite(length) && length > MAX_LOGO_BYTES) return null;
    const buffer = new Uint8Array(await response.arrayBuffer());
    return asLogo(buffer);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function downloadPrivateLogo(path: string): Promise<CertificateLogoBytes | null> {
  if (!SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED) return null;
  const objectPath = path.replace(/^\/+/, "").trim();
  if (!objectPath || objectPath.includes("..")) return null;
  try {
    const admin = createServiceRoleClient();
    const { data, error } = await admin.storage
      .from(SALES_PARTNER_PRIVATE_STORAGE_BUCKET)
      .download(objectPath);
    if (error || !data) return null;
    const buffer = new Uint8Array(await data.arrayBuffer());
    return asLogo(buffer);
  } catch {
    return null;
  }
}

export async function loadCompanyCertificateLogo(
  logoUrl: string | null | undefined,
): Promise<CertificateLogoBytes | null> {
  const value = (logoUrl ?? "").trim();
  if (!value) return null;
  if (/^https:\/\//i.test(value)) return fetchHttpsLogo(value);
  return downloadPrivateLogo(value);
}
