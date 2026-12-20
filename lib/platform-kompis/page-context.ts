import { getPlatformActiveNavId } from "@/lib/platform/nav-config";
import { getCustomerActiveNavId } from "@/lib/dashboard/nav-config";
import { getAppPortalActiveNavId } from "@/lib/app-portal/nav-config";

export type PlatformKompisPageContext = {
  pathname: string;
  pageId: string;
  moduleId: string | null;
  surface: "platform" | "app" | "partners" | "sales_partner" | "public" | "unknown";
  /** Localized title is resolved in the UI layer — never send full DOM. */
  titleKey: string | null;
  /** Active product context when path belongs to a product hub. Optional for fixture compatibility. */
  productId?: "kompisWeb" | "kompisBedrift" | null;
};

function normalizePath(pathname: string): string {
  const trimmed = pathname.trim();
  if (!trimmed) return "/";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function resolvePlatformKompisPageContext(pathname: string): PlatformKompisPageContext {
  const path = normalizePath(pathname);

  if (path === "/platform/academy" || path.startsWith("/platform/academy/")) {
    return {
      pathname: path,
      pageId: "platformAcademyStudio",
      moduleId: "platformAcademyStudio",
      surface: "platform",
      titleKey: "platform.nav.platformAcademyStudio",
      productId: null,
    };
  }

  if (path.startsWith("/platform")) {
    const navId = getPlatformActiveNavId(path);
    return {
      pathname: path,
      pageId: navId ?? "platform",
      moduleId: navId,
      surface: "platform",
      titleKey: navId ? `platform.nav.${navId}` : null,
      productId: null,
    };
  }

  if (path.startsWith("/partners")) {
    const segment = path.split("/").filter(Boolean)[1] ?? "overview";
    return {
      pathname: path,
      pageId: `partners_${segment}`,
      moduleId: segment,
      surface: "partners",
      titleKey: "partnersPortal.certifiedSalesPartner.portal.title",
      productId: null,
    };
  }

  if (path.startsWith("/platform/support")) {
    return {
      pathname: path,
      pageId: getPlatformActiveNavId(path) ?? "support",
      moduleId: "support",
      surface: "platform",
      titleKey: "platform.supportCenter.title",
      productId: null,
    };
  }

  if (path.startsWith("/app/sales-partner") || path.startsWith("/app/growth-partner")) {
    return {
      pathname: path,
      pageId: path.startsWith("/app/sales-partner") ? "sales_partner" : "growth_partner",
      moduleId: path.startsWith("/app/sales-partner") ? "sales_partner" : "growth_partner",
      surface: path.startsWith("/app/sales-partner") ? "sales_partner" : "partners",
      titleKey: null,
      productId: null,
    };
  }

  if (path.startsWith("/app/academy/studio")) {
    return {
      pathname: path,
      pageId: "academyStudio",
      moduleId: "academyStudio",
      surface: "app",
      titleKey: "customerApp.academyStudio.title",
      productId: null,
    };
  }

  if (path.startsWith("/app/academy/courses/")) {
    return {
      pathname: path,
      pageId: "aipifyAcademyCourse",
      moduleId: "aipifyAcademy",
      surface: "app",
      titleKey: "customerApp.aipifyAcademy.title",
      productId: null,
    };
  }

  if (path === "/app/academy" || path.startsWith("/app/academy/")) {
    return {
      pathname: path,
      pageId: "aipifyAcademy",
      moduleId: "aipifyAcademy",
      surface: "app",
      titleKey: "customerApp.aipifyAcademy.title",
      productId: null,
    };
  }

  if (path.startsWith("/app")) {
    // Prefer foundation portal nav so Buddy Business / Buddy Web pages are not collapsed to "overview".
    const portalNavId = getAppPortalActiveNavId(path);
    const legacyNavId = getCustomerActiveNavId(path);
    const pageId = portalNavId ?? legacyNavId ?? "app";
    const productId = path.startsWith("/app/kompis-bedrift")
      ? ("kompisBedrift" as const)
      : path.startsWith("/app/website-kompis") ||
        path.startsWith("/app/software") ||
        path.startsWith("/app/explore")
        ? ("kompisWeb" as const)
        : null;
    const titleKey = portalNavId
      ? `customerApp.portalStructure.nav.${portalNavId}`
      : legacyNavId === "overview"
        ? "dashboard.nav.overview"
        : legacyNavId === "billing"
          ? "dashboard.nav.billing"
          : legacyNavId === "team"
            ? "dashboard.nav.team"
            : legacyNavId === "support"
              ? "dashboard.nav.support"
              : legacyNavId === "settings"
                ? "dashboard.nav.settings"
                : legacyNavId === "install"
                  ? "dashboard.nav.install"
                  : path.includes("/sales-partner")
                    ? "dashboard.nav.overview"
                    : null;
    return {
      pathname: path,
      pageId,
      moduleId: pageId,
      surface: "app",
      titleKey,
      productId,
    };
  }

  return {
    pathname: path,
    pageId: "public",
    moduleId: null,
    surface: "public",
    titleKey: null,
    productId: null,
  };
}

/** Safe context payload for model / retrieval — no DOM, secrets, or raw DB rows. */
export function toSafePageContextPayload(context: PlatformKompisPageContext) {
  return {
    pathname: context.pathname,
    page_id: context.pageId,
    module_id: context.moduleId,
    surface: context.surface,
    product_id: context.productId ?? null,
  };
}
