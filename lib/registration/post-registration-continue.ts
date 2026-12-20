import { normalizeHost } from "@/lib/portals/hosts";

/** Continue a newly created free session onto the customer APP host. */
export function resolvePostRegistrationContinueHref(
  path: string | null | undefined,
  hostname?: string | null,
): string {
  const safe = path && path.startsWith("/") ? path : "/app";
  const host = normalizeHost(hostname);
  if (host === "aipify.ai" || host === "www.aipify.ai") {
    return `https://app.aipify.ai${safe}`;
  }
  return safe;
}
