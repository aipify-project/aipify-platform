const UNSAFE_DETAIL =
  /<\/?[a-z][\s\S]*>|cloudflare|error code\s*52[0-9]|web server is down|sqlstate|permission denied|jwt|stack|internal server error/i;

/** Never return upstream HTML, SQL, host errors, or raw HTTP codes to APP users. */
export function sanitizeCustomerErrorDetail(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text) return null;
  if (text.length > 160) return null;
  if (/^\d{3}$/.test(text)) return null;
  if (UNSAFE_DETAIL.test(text)) return null;
  return text;
}

export function looksLikeUpstreamGatewayFailure(input: {
  status?: number | null;
  detail?: string | null;
  bodyText?: string | null;
}): boolean {
  const status = input.status ?? 0;
  if (status === 520 || status === 521 || status === 522 || status === 523 || status === 524) {
    return true;
  }
  const blob = `${input.detail ?? ""} ${input.bodyText ?? ""}`;
  return /cloudflare|error code\s*52[0-9]|web server is down|<!doctype html|<html/i.test(blob);
}
