/**
 * Shopify HMAC helpers — OAuth query HMAC + webhook X-Shopify-Hmac-SHA256 (base64).
 * Never log secrets or raw PII payloads.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyShopifyOAuthCallbackHmac(opts: {
  searchParams: URLSearchParams;
  clientSecret: string;
}): boolean {
  const hmac = opts.searchParams.get("hmac")?.trim() ?? "";
  if (!hmac || !opts.clientSecret) return false;

  const entries: string[] = [];
  for (const [key, value] of opts.searchParams.entries()) {
    if (key === "hmac" || key === "signature") continue;
    entries.push(`${key}=${value}`);
  }
  entries.sort();
  const message = entries.join("&");
  const digest = createHmac("sha256", opts.clientSecret).update(message).digest("hex");
  try {
    const a = Buffer.from(digest, "utf8");
    const b = Buffer.from(hmac, "utf8");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Shopify webhook HMAC is base64(HMAC-SHA256(rawBody, clientSecret)).
 * Distinct from hex digest used by some other providers.
 */
export function verifyShopifyWebhookHmacBase64(opts: {
  rawBody: string | Buffer;
  clientSecret: string;
  hmacHeader: string;
}): boolean {
  const provided = opts.hmacHeader.trim();
  if (!provided || !opts.clientSecret) return false;
  const digest = createHmac("sha256", opts.clientSecret)
    .update(opts.rawBody)
    .digest("base64");
  try {
    const a = Buffer.from(digest, "utf8");
    const b = Buffer.from(provided, "utf8");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
