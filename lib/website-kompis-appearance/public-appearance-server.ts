/**
 * Public published-appearance fetch — outside Website Kompis Public Chain freeze.
 * Feature owner: CUSTOMER APP / Install Engine (embed read).
 * Core RPC: get_public_website_kompis_appearance_published
 */

import {
  hasPublicCompanionVisitorContext,
  resolvePublicCompanionVisitorContext,
} from "@/lib/marketing/public-companion-tenant-faq";
import { resolveWebsiteKompisPublicInstallDomainTrust } from "@/lib/marketing/website-kompis-licensed-availability-server";
import { createPublicAnonSupabaseClient } from "@/lib/supabase/public-anon";
import {
  projectPublishedAppearanceThemeFromRpc,
  type PublishedAppearanceThemeRead,
  WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL,
} from "./published-snapshot";
import { toPublicAppearanceThemeDto, type PublicAppearanceThemeDtoV1 } from "./public-appearance-dto";

export type PublicAppearanceFetchResult =
  | { ok: true; kind: PublishedAppearanceThemeRead["kind"]; dto: PublicAppearanceThemeDtoV1 }
  | {
      ok: false;
      reason:
        | "not_available"
        | "not_activated"
        | "install_not_found"
        | "domain_not_bound"
        | "unavailable";
    };

/**
 * Trust install+domain, then read allowlisted public theme DTO from Core.
 * Never returns organization_id, draft, or private fields.
 */
export async function fetchPublicAppearanceThemeForEmbed(input: {
  installId: string | null | undefined;
  domain: string | null | undefined;
  requestHost: string;
}): Promise<PublicAppearanceFetchResult> {
  const visitorContext = resolvePublicCompanionVisitorContext({
    clientDomain: input.domain,
    requestHost: input.requestHost,
    installId: input.installId,
  });

  if (!hasPublicCompanionVisitorContext(visitorContext)) {
    return { ok: false, reason: "not_available" };
  }

  const trust = await resolveWebsiteKompisPublicInstallDomainTrust({
    installId: input.installId,
    domain: input.domain,
  });

  if (!trust.trusted || !trust.installId) {
    return { ok: false, reason: "not_available" };
  }

  try {
    const supabase = createPublicAnonSupabaseClient();
    const { data, error } = await supabase.rpc(
      WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL.publicReadRpc,
      { p_install_id: trust.installId },
    );

    if (error) {
      return {
        ok: true,
        kind: "defaults",
        dto: toPublicAppearanceThemeDto({}),
      };
    }

    const projected = projectPublishedAppearanceThemeFromRpc(data);
    if (projected.kind === "unavailable") {
      return { ok: false, reason: projected.reason };
    }

    return { ok: true, kind: projected.kind, dto: projected.dto };
  } catch {
    return {
      ok: true,
      kind: "defaults",
      dto: toPublicAppearanceThemeDto({}),
    };
  }
}
