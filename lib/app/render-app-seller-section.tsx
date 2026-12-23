import type { ReactNode } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { CertifiedSalesPartnerWorkspacePanel } from "@/components/partners-portal/CertifiedSalesPartnerWorkspacePanel";
import {
  getCustomerAppDictionaryForSplits,
  getDictionary,
} from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { buildCspWorkspaceLabels } from "@/lib/partners-portal/csp-workspace-labels";

const APP_NS = "customerApp.salesPartnerCommercial.approvedSeller";

export async function renderAppSellerSection(input: {
  titleKey: string;
  subtitleKey: string;
  kompisQuery?: string;
  kompisLabel?: string;
  helpText?: string;
  hero?: ReactNode;
  children: (ctx: {
    locale: string;
    t: (key: string) => string;
    tApp: (key: string) => string;
  }) => ReactNode;
}) {
  const locale = await getLocale();
  const [appDict, partnersDict] = await Promise.all([
    getCustomerAppDictionaryForSplits(locale, ["portalStructure", "growthPartners"]),
    getDictionary(locale, ["partnersPortal"]),
  ]);
  const tApp = createTranslator(appDict);
  const t = createTranslator(partnersDict);
  const labels = buildCspWorkspaceLabels(
    t,
    "partnersPortal.certifiedSalesPartner.pages.leads.title",
    "partnersPortal.certifiedSalesPartner.pages.leads.subtitle",
  );
  labels.title = tApp(`${APP_NS}.${input.titleKey}`);
  labels.subtitle = tApp(`${APP_NS}.${input.subtitleKey}`);
  labels.loading = tApp(`${APP_NS}.workspaceLoading`);
  labels.notReadyTitle = tApp(`${APP_NS}.workspaceNotReadyTitle`);
  labels.notReadyBody = tApp(`${APP_NS}.workspaceNotReadyBody`);
  labels.errorTitle = tApp(`${APP_NS}.workspaceErrorTitle`);
  labels.unauthorizedTitle = tApp(`${APP_NS}.workspaceUnauthorizedTitle`);
  labels.unauthorizedBody = tApp(`${APP_NS}.workspaceUnauthorizedBody`);
  labels.notRegisteredTitle = tApp(`${APP_NS}.workspaceNotRegisteredTitle`);
  labels.notRegisteredBody = tApp(`${APP_NS}.workspaceNotRegisteredBody`);
  labels.applyCta = tApp(`${APP_NS}.workspaceApplyCta`);
  labels.pending.statuses.under_review = {
    ...labels.pending.statuses.under_review,
    title: tApp(`${APP_NS}.workspacePendingReviewTitle`),
    body: tApp(`${APP_NS}.workspacePendingReviewBody`),
    next: tApp(`${APP_NS}.workspacePendingNext`),
  };
  labels.pending.statuses.needs_information = {
    ...labels.pending.statuses.needs_information,
    title: tApp(`${APP_NS}.workspaceNeedsInfoTitle`),
    body: tApp(`${APP_NS}.workspaceNeedsInfoBody`),
    next: tApp(`${APP_NS}.workspaceNeedsInfoNext`),
  };
  labels.pending.statuses.rejected = {
    ...labels.pending.statuses.rejected,
    title: tApp(`${APP_NS}.workspaceRejectedTitle`),
    body: tApp(`${APP_NS}.workspaceRejectedBody`),
    next: tApp(`${APP_NS}.workspaceRejectedNext`),
  };
  labels.pending.statuses.suspended = {
    ...labels.pending.statuses.suspended,
    title: tApp(`${APP_NS}.workspaceSuspendedTitle`),
    body: tApp(`${APP_NS}.workspaceSuspendedBody`),
    next: tApp(`${APP_NS}.workspaceSuspendedNext`),
  };

  const askKompis = tApp("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-5">
      {input.hero ? (
        input.hero
      ) : (
        <>
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)]">
                {labels.title}
              </h1>
              <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
                {labels.subtitle}
              </p>
            </div>
            <HomeKompisHelpButton
              label={input.kompisLabel ?? askKompis}
              query={input.kompisQuery ?? `${askKompis}: ${labels.title}`}
            />
          </header>
          {input.helpText ? (
            <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
              {input.helpText}
            </p>
          ) : null}
        </>
      )}
      <CertifiedSalesPartnerWorkspacePanel labels={labels}>
        {input.children({ locale, t, tApp })}
      </CertifiedSalesPartnerWorkspacePanel>
    </div>
  );
}
