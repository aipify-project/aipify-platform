/**
 * Public aipify.ai Kompis welcome by page context.
 * Frozen Website Kompis Public Chain is not used on this surface.
 */

export type PublicKompisPageKind = "home" | "sales_partner" | "seller" | "generic";

export type PublicKompisWelcomeLabels = {
  welcomeBodyPublic: string;
  welcomeBodyPublicKompisWeb: string;
  welcomeBodyPublicSalesPartner: string;
  welcomeBodyPublicSeller: string;
};

export function resolvePublicKompisPageKind(pathname: string): PublicKompisPageKind {
  const path = pathname.split("?")[0]?.split("#")[0]?.toLowerCase() ?? "/";
  if (path === "/" || path === "/kompis-web" || path.startsWith("/kompis-web/")) {
    return "home";
  }
  if (path.includes("sales-partner")) {
    return "sales_partner";
  }
  if (path.includes("growth-partner") || path === "/sell" || path.startsWith("/sell/")) {
    return "seller";
  }
  return "generic";
}

export function resolvePublicKompisWelcomeBody(
  pathname: string,
  labels: PublicKompisWelcomeLabels,
): string {
  const kind = resolvePublicKompisPageKind(pathname);
  if (kind === "home") return labels.welcomeBodyPublicKompisWeb;
  if (kind === "sales_partner") return labels.welcomeBodyPublicSalesPartner;
  if (kind === "seller") return labels.welcomeBodyPublicSeller;
  return labels.welcomeBodyPublic;
}
