/**
 * Cross-host seller apply draft continuation.
 * app.aipify.ai may lack the shared Redis pair that aipify.ai uses.
 * When the local store is unavailable, proxy the opaque draft API to marketing.
 */
import { isCustomerPortalHost } from "@/lib/portals/hosts";
import { resolveSharedRateLimitRestCredentials } from "@/lib/public-forms/shared-rate-limit";

export const GP_SELLER_APPLY_DRAFT_PROXY_HEADER = "x-aipify-gp-draft-proxy";
export const GP_SELLER_APPLY_DRAFT_MARKETING_URL =
  "https://aipify.ai/api/marketing/growth-partner-apply-draft";

export function shouldProxySellerApplyDraftToMarketing(
  host: string | null | undefined,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.NODE_ENV !== "production") return false;
  if (!isCustomerPortalHost(host)) return false;
  return resolveSharedRateLimitRestCredentials(env) == null;
}

export type SellerApplyDraftProxyResult = {
  status: number;
  body: string;
  contentType: string;
  setCookie: string[];
};

export async function proxySellerApplyDraftToMarketing(
  request: Request,
): Promise<SellerApplyDraftProxyResult> {
  const headers = new Headers();
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) headers.set("x-forwarded-for", forwardedFor);
  headers.set(GP_SELLER_APPLY_DRAFT_PROXY_HEADER, "1");

  const init: RequestInit = {
    method: request.method,
    headers,
    cache: "no-store",
    redirect: "manual",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.text();
  }

  const upstream = await fetch(GP_SELLER_APPLY_DRAFT_MARKETING_URL, init);
  const setCookie =
    typeof upstream.headers.getSetCookie === "function" ? upstream.headers.getSetCookie() : [];
  return {
    status: upstream.status,
    body: await upstream.text(),
    contentType: upstream.headers.get("content-type") || "application/json",
    setCookie,
  };
}
