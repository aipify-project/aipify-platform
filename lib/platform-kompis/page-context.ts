import { getPlatformActiveNavId } from "@/lib/platform/nav-config";
import { getCustomerActiveNavId } from "@/lib/dashboard/nav-config";

export type PlatformKompisPageContext = {
  pathname: string;
  pageId: string;
  moduleId: string | null;
  surface: "platform" | "app" | "partners" | "sales_partner" | "public" | "unknown";
  /** Localized title is resolved in the UI layer — never send full DOM. */
  titleKey: string | null;
};

function normalizePath(pathname: string): string {
  const trimmed = pathname.trim();
  if (!trimmed) return "/";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function resolvePlatformKompisPageContext(pathname: string): PlatformKompisPageContext {
  const path = normalizePath(pathname);

  if (path.startsWith("/platform")) {
    const navId = getPlatformActiveNavId(path);
    return {
      pathname: path,
      pageId: navId ?? "platform",
      moduleId: navId,
      surface: "platform",
      titleKey: navId ? `platform.nav.${navId}` : null,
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
    };
  }

  if (path.startsWith("/platform/support")) {
    return {
      pathname: path,
      pageId: getPlatformActiveNavId(path) ?? "support",
      moduleId: "support",
      surface: "platform",
      titleKey: "platform.supportCenter.title",
    };
  }

  if (path.startsWith("/app/sales-partner") || path.startsWith("/app/growth-partner")) {
    return {
      pathname: path,
      pageId: path.startsWith("/app/sales-partner") ? "sales_partner" : "growth_partner",
      moduleId: path.startsWith("/app/sales-partner") ? "sales_partner" : "growth_partner",
      surface: path.startsWith("/app/sales-partner") ? "sales_partner" : "partners",
      titleKey: null,
    };
  }

  if (path.startsWith("/app")) {
    const navId = getCustomerActiveNavId(path);
    const titleKey =
      navId === "overview"
        ? "dashboard.nav.overview"
        : navId === "billing"
          ? "dashboard.nav.billing"
          : navId === "team"
            ? "dashboard.nav.team"
            : navId === "support"
              ? "dashboard.nav.support"
              : navId === "settings"
                ? "dashboard.nav.settings"
                : navId === "install"
                  ? "dashboard.nav.install"
                  : path.includes("/sales-partner")
                    ? "dashboard.nav.overview"
                    : null;
    return {
      pathname: path,
      pageId: navId ?? "app",
      moduleId: navId,
      surface: "app",
      titleKey,
    };
  }

  return {
    pathname: path,
    pageId: "public",
    moduleId: null,
    surface: "public",
    titleKey: null,
  };
}

/** Safe context payload for model / retrieval — no DOM, secrets, or raw DB rows. */
export function toSafePageContextPayload(context: PlatformKompisPageContext) {
  return {
    pathname: context.pathname,
    page_id: context.pageId,
    module_id: context.moduleId,
    surface: context.surface,
  };
}
