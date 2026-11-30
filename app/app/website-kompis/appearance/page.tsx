import Link from "next/link";
import { AppIconActionCard } from "@/components/app/design";
import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { HubFeatureIcon, type HubFeatureIconKind } from "@/components/app/hubs/HubFeatureIcon";
import { DesignPackExploreCta } from "@/components/app/website-kompis/DesignPackExploreCta";
import { WebsiteKompisAppearanceDesignSubnav } from "@/components/app/website-kompis/WebsiteKompisAppearanceDesignSubnav";
import { WebsiteKompisAppearanceEditor } from "@/components/app/website-kompis/WebsiteKompisAppearanceEditor";
import { WebsiteKompisSiteScopeNav } from "@/components/app/website-kompis/WebsiteKompisSiteScopeNav";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { hubCommon, hubT } from "@/lib/app-portal/hubs/hub-copy";
import {
  formatHubContextLine,
  resolveHubWorkspaceContext,
} from "@/lib/app-portal/hubs/resolve-workspace-context";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppPageDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import {
  WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE,
  appearanceAccentLabelKey,
  projectAppearanceForAppPreview,
  readWebsiteKompisAppearanceSettings,
  resolveWebsiteKompisAppearanceWriterGate,
  type WebsiteKompisAppearanceAccentToken,
} from "@/lib/website-kompis-appearance";
import { resolveWebsiteKompisSiteContextForRequest } from "@/lib/website-kompis-site-context";

type PageProps = {
  searchParams?: Promise<{ site?: string; installId?: string }>;
};

/**
 * Kompis Web appearance — Core writer only when activation env is set.
 * Public-chain visitor bind stays blocked until separate freeze YES.
 */
export default async function WebsiteKompisAppearancePage({ searchParams }: PageProps) {
  const locale = await getLocale();
  const dict = await getCustomerAppPageDictionary(locale, {
    splits: ["portalStructure"],
    namespaces: ["branding"],
  });
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const ctx = await resolveHubWorkspaceContext();
  const gate = resolveWebsiteKompisAppearanceWriterGate();
  const params = (await searchParams) ?? {};
  const requestedSite = typeof params.site === "string" ? params.site : params.installId;

  const supabase = await createClient();
  const siteContext = await resolveWebsiteKompisSiteContextForRequest(
    supabase,
    requestedSite ?? null,
  );

  let appearanceRead = await readWebsiteKompisAppearanceSettings();
  if (gate.writerLive) {
    appearanceRead = await readWebsiteKompisAppearanceSettings(supabase);
  }

  const writerLive = gate.writerLive && appearanceRead.kind === "available";
  const writerUnavailable = !writerLive;
  const preview = projectAppearanceForAppPreview(
    appearanceRead.kind === "available" ? appearanceRead.settings : null,
  );
  const bindBlocked = preview.bindStatus !== "visitor_bound";
  const accentLabel = (token: WebsiteKompisAppearanceAccentToken) =>
    hubT(t, `web.${appearanceAccentLabelKey(token)}`);

  const cards: Array<{
    href: string;
    title: string;
    description: string;
    tone: "purple" | "lavender" | "blue" | "slate";
    icon: HubFeatureIconKind;
  }> = [
    {
      href: `${FOUNDATION_NAV_BINDINGS.kompisWebConnection}?section=domains`,
      title: t("customerApp.portalStructure.nav.kompisWebConnection"),
      description: hubT(t, "web.appearanceInstallChromeCard"),
      tone: "lavender",
      icon: "connection",
    },
    {
      href: FOUNDATION_NAV_BINDINGS.kompisWebFaq,
      title: t("customerApp.portalStructure.nav.kompisWebFaq"),
      description: hubT(t, "web.appearanceFaqCard"),
      tone: "blue",
      icon: "faq",
    },
    {
      href: FOUNDATION_NAV_BINDINGS.supportTickets,
      title: t("customerApp.portalStructure.nav.supportTickets"),
      description: hubT(t, "web.appearanceSupportCard"),
      tone: "slate",
      icon: "messages",
    },
  ];

  return (
    <AppHubShell
      breadcrumbLabel={common.breadcrumb}
      breadcrumb={[
        {
          label: t("customerApp.portalStructure.navGroups.kompisWeb"),
          href: FOUNDATION_NAV_BINDINGS.kompisWebDashboard,
        },
        {
          label: t("customerApp.portalStructure.nav.kompisWebSettings"),
          href: FOUNDATION_NAV_BINDINGS.kompisWebSettings,
        },
        { label: t("customerApp.portalStructure.nav.kompisWebAppearance") },
      ]}
      eyebrow={t("customerApp.portalStructure.nav.kompisWebSettings")}
      title={t("customerApp.portalStructure.nav.kompisWebAppearance")}
      description={t("customerApp.portalStructure.webHub.appearanceDescription")}
      contextLabel={formatHubContextLine(common, ctx)}
      status={
        writerUnavailable
          ? { label: hubT(t, "web.appearanceWriterUnavailable"), tone: "amber" }
          : bindBlocked
            ? { label: hubT(t, "web.appearanceVisitorBindBlocked"), tone: "amber" }
            : { label: common.statusReady, tone: "emerald" }
      }
    >
      <div className={`${AppLayoutClasses.pageWidth} space-y-6`}>
        <WebsiteKompisAppearanceDesignSubnav
          active="appearance"
          siteQuery={siteContext.selectedInstallId}
          labels={{
            appearance: t("customerApp.portalStructure.nav.kompisWebAppearance"),
            designStudio: hubT(t, "web.designStudioTitle"),
            ariaLabel: t("customerApp.portalStructure.nav.kompisWebSettings"),
          }}
        />
        {siteContext.sites.length > 0 ? (
          <WebsiteKompisSiteScopeNav
            label={t("customerApp.portalStructure.webHub.siteScopeLabel")}
            hint={t("customerApp.portalStructure.webHub.siteScopeHint")}
            basePath={FOUNDATION_NAV_BINDINGS.kompisWebAppearance}
            sites={siteContext.sites.map((site) => ({
              installId: site.installId,
              domain: site.domain,
            }))}
            selectedInstallId={siteContext.selectedInstallId}
            workspaceNote={
              siteContext.sites.length > 1
                ? t("customerApp.portalStructure.webHub.appearanceSiteWorkspaceNote")
                : null
            }
          />
        ) : null}
        {bindBlocked ? (
          <section
            className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-4 text-sm leading-relaxed text-[var(--app-text)]"
            role="status"
            aria-live="polite"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-amber-900/70">
              {hubT(t, "web.appearanceConfigStatusLabel")}
            </p>
            <h2 className="mt-1 text-base font-semibold text-[var(--app-text)]">
              {hubT(t, "web.appearanceVisitorBindBlockedTitle")}
            </h2>
            <p className="mt-2 text-[var(--app-text-muted)]">
              {hubT(t, "web.appearanceVisitorBindBlockedBody")}
            </p>
            <div className="mt-3">
              <DesignPackExploreCta label={hubT(t, "web.designStudioBuyDesignPack")} />
            </div>
          </section>
        ) : null}

        {writerUnavailable ? (
          <section
            className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-4 text-sm leading-relaxed text-[var(--app-text)]"
            role="status"
            aria-live="polite"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-amber-900/70">
              {hubT(t, "web.appearanceConfigStatusLabel")}
            </p>
            <h2 className="mt-1 text-base font-semibold text-[var(--app-text)]">
              {hubT(t, "web.appearanceWriterUnavailableTitle")}
            </h2>
            <p className="mt-2 text-[var(--app-text-muted)]">
              {hubT(t, "web.appearanceWriterUnavailableBody")}
            </p>
            <p className="mt-2 text-[var(--app-text-muted)]">
              {hubT(t, "web.appearanceWriterBlockedBody")}
            </p>
            <p className="mt-2 text-[var(--app-text-muted)]">
              <span className="font-medium text-[var(--app-text)]">
                {hubT(t, "web.appearanceWriterStatusUnavailable")}
              </span>
              {" — "}
              {hubT(t, "web.appearanceCandidateReadyNote")}
            </p>
            <div className="mt-3">
              <DesignPackExploreCta label={hubT(t, "web.designStudioBuyDesignPack")} />
            </div>
          </section>
        ) : (
          <WebsiteKompisAppearanceEditor
            initial={appearanceRead.kind === "available" ? appearanceRead.settings : null}
            defaults={{
              accentToken: preview.accentToken,
              welcomeMessage: preview.welcomeMessage,
            }}
            writerLive={writerLive}
            publishLive={WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE}
            labels={{
              accentLabel: hubT(t, "web.appearancePreviewAccentLabel"),
              welcomeLabel: hubT(t, "web.appearancePreviewWelcomeLabel"),
              brandingFixedLabel: hubT(t, "web.appearanceBrandingFixedLabel"),
              productOfAipify: t("branding.productOfAipify"),
              save: hubT(t, "web.appearanceEditorSave"),
              publish: hubT(t, "web.appearanceEditorPublish"),
              reload: hubT(t, "web.appearanceEditorReload"),
              saving: hubT(t, "web.appearanceEditorSaving"),
              publishing: hubT(t, "web.appearanceEditorPublishing"),
              saved: hubT(t, "web.appearanceEditorSaved"),
              publishBlocked: hubT(t, "web.appearancePublishBlocked"),
              errorGeneric: hubT(t, "web.appearanceEditorError"),
              welcomePlaceholder: hubT(t, "web.appearanceEditorWelcomePlaceholder"),
              previewTitle: hubT(t, "web.appearanceLivePreviewTitle"),
              previewDesktop: hubT(t, "web.appearancePreviewDesktop"),
              previewMobile: hubT(t, "web.appearancePreviewMobile"),
              widgetPreview: {
                productOfAipify: t("branding.productOfAipify"),
                welcomeFallback: hubT(t, "web.appearanceEditorWelcomePlaceholder"),
                sampleVisitorQuestion: hubT(t, "web.appearancePreviewSampleQuestion"),
                sampleReply: hubT(t, "web.appearancePreviewSampleReply"),
                previewNote: hubT(t, "web.appearancePreviewAppOnlyNote"),
              },
              accentLabels: {
                companion_purple: accentLabel("companion_purple"),
                soft_indigo: accentLabel("soft_indigo"),
                slate: accentLabel("slate"),
              },
            }}
          />
        )}

        <p
          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-4 py-3 text-sm leading-relaxed text-[var(--app-text-muted)]"
          role="note"
        >
          {hubT(t, "web.appearanceHonestNote")}
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <AppIconActionCard
              key={card.href}
              href={card.href}
              title={card.title}
              description={card.description}
              tone={card.tone}
              icon={<HubFeatureIcon kind={card.icon} />}
            />
          ))}
        </div>
        <p className="text-sm text-[var(--app-text-muted)]">
          <Link
            href={FOUNDATION_NAV_BINDINGS.kompisWebSettings}
            className="rounded font-medium text-[var(--app-primary)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            {t("customerApp.portalStructure.nav.kompisWebSettings")}
          </Link>
        </p>
      </div>
    </AppHubShell>
  );
}
