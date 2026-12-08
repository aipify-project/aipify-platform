/**
 * WooCommerce webhook HMAC — X-WC-Webhook-Signature = base64(HMAC-SHA256(body, secret)).
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyWooCommerceWebhookSignature(opts: {
  rawBody: string | Buffer;
  secret: string;
  signatureHeader: string;
}): boolean {
  const provided = opts.signatureHeader.trim();
  if (!provided || !opts.secret) return false;
  const digest = createHmac("sha256", opts.secret)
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
