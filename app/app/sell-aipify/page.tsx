import Link from "next/link";
import { redirect } from "next/navigation";
import { Handshake } from "lucide-react";
import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { hubCommon } from "@/lib/app-portal/hubs/hub-copy";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { resolveSalesPartnerNavAccess } from "@/lib/sales-partner-commercial-product/license-nav-access";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";

export const dynamic = "force-dynamic";

/**
 * Fixed "Sell Aipify" entry — CTA follows authorized seller status.
 * Does not invent income guarantees or auto-enroll other programs.
 */
export default async function SellAipifyPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/login?next=/app/sell-aipify`);
  }

  const orgResult = await supabase.rpc("get_app_organization_context");
  const context = parseAppOrganizationContext(orgResult.data);
  const tenantId =
    context.state === "ready" ? context.customer_id ?? context.organization_id : null;
  const access = await resolveSalesPartnerNavAccess(supabase, user.id, tenantId);

  const title = t("customerApp.portalStructure.sellAipify.title");
  const description = t("customerApp.portalStructure.sellAipify.description");
  const body = t("customerApp.portalStructure.sellAipify.body");
  const kompisHint = t("customerApp.portalStructure.sellAipify.kompisHint");

  const cta =
    access.growthAuthorized || access.commercialAuthorized
      ? {
          href: FOUNDATION_NAV_BINDINGS.salesPartnerOverview,
          label: t("customerApp.portalStructure.sellAipify.openWorkspace"),
        }
      : {
          href: "/growth-partners",
          label: t("customerApp.portalStructure.sellAipify.apply"),
        };

  return (
    <div className={`${AppLayoutClasses.pagePaddingX} pb-10 pt-0`}>
      <div className={AppLayoutClasses.pageWidth}>
        <AppHubShell
          breadcrumbLabel={common.breadcrumb}
          breadcrumb={[
            { label: common.home, href: FOUNDATION_NAV_BINDINGS.appHome },
            { label: title },
          ]}
          eyebrow=""
          title={title}
          description={description}
        >
          <section className={`${AppLayoutClasses.card} space-y-4 p-6`}>
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                <Handshake aria-hidden className="h-5 w-5" />
              </span>
              <div className="min-w-0 space-y-3">
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">{body}</p>
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">{kompisHint}</p>
                <Link
                  href={cta.href}
                  className="inline-flex min-h-10 items-center rounded-[10px] bg-[var(--app-primary,#7C3AED)] px-4 text-sm font-medium text-white"
                >
                  {cta.label}
                </Link>
              </div>
            </div>
          </section>
        </AppHubShell>
      </div>
    </div>
  );
}
