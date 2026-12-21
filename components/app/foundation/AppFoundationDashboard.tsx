import Link from "next/link";
import {
  AppContentWidth,
  AppEmptyState,
  AppIconActionCard,
  AppIconStatusCard,
  AppWorkspaceHero,
} from "@/components/app/design";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { ACCOUNT_PROFILE_ROUTE } from "@/lib/app/account-profile";
import { bedriftHomeCardState, webHomeCardState } from "@/lib/app/foundation-product-card";
import type { FoundationAttentionItem } from "@/lib/app/foundation-home-attention";
import { CUSTOMER_CATALOG_ROUTE } from "@/lib/app-portal/customer-catalog/model";
import { catalogHref } from "@/lib/app-portal/customer-catalog/presentation";
import { AppVisualClasses } from "@/lib/design/app-visual-system";

export type AppFoundationDashboardLabels = {
  eyebrow: string;
  title: string;
  description: string;
  welcomeNamed: string;
  welcomePersonNamed: string;
  welcomeGeneric: string;
  greetingMorning: string;
  greetingAfternoon: string;
  greetingEvening: string;
  orgFallback: string;
  productsTitle: string;
  productsDescription: string;
  webTitle: string;
  webDescription: string;
  webUnavailable: string;
  webDataUnavailable: string;
  bedriftUnavailable: string;
  bedriftDataUnavailable: string;
  bedriftTitle: string;
  bedriftDescription: string;
  setupTitle: string;
  setupDescription: string;
  connectionTitle: string;
  connectionDescription: string;
  integrationsTitle: string;
  integrationsDescription: string;
  accountTitle: string;
  accountDescription: string;
  subscriptionTitle: string;
  subscriptionDescription: string;
  invoicesTitle: string;
  invoicesDescription: string;
  quickActionsTitle: string;
  quickActionsDescription: string;
  helpTitle: string;
  helpDescription: string;
  helpOpen: string;
  attentionTitle: string;
  attentionDescription: string;
  attentionEmpty: string;
  attentionEmptyTitle: string;
  attentionEmptyDescription: string;
  attentionEmptyCta: string;
  attentionConnectionNeedsSetup: string;
  attentionConnectionNeedsAction: string;
  attentionConnectionPending: string;
  openWeb: string;
  openBedrift: string;
  openBilling: string;
  openInvoices: string;
  openSubscription: string;
  openNotifications: string;
  openExplore: string;
  openHelp: string;
  productStore: string;
  myProfile: string;
  askKompis: string;
  customerService: string;
  pendingOrgLabel: string;
  statusAvailable: string;
  statusUnavailable: string;
  dataUnavailable: string;
  statusReady: string;
  exploreTitle: string;
  exploreDescription: string;
  loadErrorTitle: string;
  loadErrorDescription: string;
  retryLabel: string;
};

export type AppFoundationDashboardProps = {
  labels: AppFoundationDashboardLabels;
  organizationName: string | null;
  profileName: string | null;
  greetingPeriod: "morning" | "afternoon" | "evening";
  websiteKompisAvailable: boolean | null;
  kompisBedriftAvailable: boolean | null;
  planLabel: string | null;
  licenseStatusLabel: string | null;
  licenseStatusTone?: "emerald" | "amber" | "slate";
  attentionItems: FoundationAttentionItem[];
  helpHref: string;
  hideCustomerBillingActions?: boolean;
  pendingSellerApplication?: {
    title: string;
    body: string;
    cta: string;
    href: string;
    contextLabel: string;
  } | null;
  approvedSellerHome?: {
    title: string;
    body: string;
    cta: string;
    href: string;
    contextLabel: string;
  } | null;
};

function DashboardIcon({ path }: { path: string }) {
  return (
    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  );
}

function attentionTitle(
  labels: AppFoundationDashboardLabels,
  key: FoundationAttentionItem["titleKey"]
): string {
  if (key === "connectionNeedsSetup") return labels.attentionConnectionNeedsSetup;
  if (key === "connectionPending") return labels.attentionConnectionPending;
  return labels.attentionConnectionNeedsAction;
}

export function AppFoundationDashboard({
  labels,
  organizationName,
  profileName,
  greetingPeriod,
  websiteKompisAvailable,
  kompisBedriftAvailable,
  planLabel,
  licenseStatusLabel,
  licenseStatusTone = "slate",
  attentionItems,
  helpHref,
  hideCustomerBillingActions = false,
  pendingSellerApplication = null,
  approvedSellerHome = null,
}: AppFoundationDashboardProps) {
  const greeting =
    greetingPeriod === "morning"
      ? labels.greetingMorning
      : greetingPeriod === "afternoon"
        ? labels.greetingAfternoon
        : labels.greetingEvening;

  const person = profileName?.trim() || null;
  const org = organizationName?.trim() || null;
  const welcome = person
    ? labels.welcomePersonNamed.replace("{name}", person).replace("{greeting}", greeting)
    : org
      ? labels.welcomeNamed.replace("{organization}", org)
      : labels.welcomeGeneric;

  const webCard = webHomeCardState(websiteKompisAvailable);
  const bedriftCard = bedriftHomeCardState(kompisBedriftAvailable);
  const webStatus =
    webCard === "open"
      ? { label: labels.statusAvailable, tone: "emerald" as const }
      : webCard === "unavailable"
        ? { label: labels.statusUnavailable, tone: "amber" as const }
        : { label: labels.dataUnavailable, tone: "slate" as const };
  const bedriftStatus =
    bedriftCard === "open"
      ? { label: labels.statusAvailable, tone: "emerald" as const }
      : bedriftCard === "unavailable"
        ? { label: labels.statusUnavailable, tone: "slate" as const }
        : { label: labels.dataUnavailable, tone: "slate" as const };

  const sellerHomeCard = pendingSellerApplication ?? approvedSellerHome;
  const contextBits = sellerHomeCard
    ? [sellerHomeCard.contextLabel]
    : [org || labels.orgFallback, planLabel].filter(Boolean);
  const attentionCtaHref =
    webCard === "open"
      ? FOUNDATION_NAV_BINDINGS.kompisWebConnection
      : CUSTOMER_CATALOG_ROUTE;

  return (
    <AppContentWidth className="relative">
      <div className="relative z-[1] space-y-8">
        <AppWorkspaceHero
          eyebrow={labels.eyebrow}
          title={labels.title}
          description={welcome}
          contextLabel={contextBits.join(" · ")}
          status={
            licenseStatusLabel
              ? { label: licenseStatusLabel, tone: licenseStatusTone }
              : { label: labels.dataUnavailable, tone: "slate" }
          }
        />

        {sellerHomeCard ? (
          <section
            className={`rounded-2xl border p-5 ${
              pendingSellerApplication
                ? "border-amber-200 bg-amber-50"
                : "border-[color:var(--aipify-border)] bg-white"
            }`}
            role="status"
          >
            <h2
              className={`text-base font-semibold ${
                pendingSellerApplication ? "text-amber-950" : "text-[color:var(--aipify-text-primary)]"
              }`}
            >
              {sellerHomeCard.title}
            </h2>
            <p
              className={`mt-2 text-sm ${
                pendingSellerApplication ? "text-amber-900" : "text-[color:var(--aipify-text-secondary)]"
              }`}
            >
              {sellerHomeCard.body}
            </p>
            <Link
              href={sellerHomeCard.href}
              className="mt-4 inline-flex rounded-[var(--app-radius-md)] bg-[image:var(--app-primary-gradient)] px-4 py-2 text-sm font-medium text-white"
            >
              {sellerHomeCard.cta}
            </Link>
          </section>
        ) : null}

        <section className="space-y-3" aria-labelledby="foundation-quick-heading">
          <div>
            <h2 id="foundation-quick-heading" className="text-lg font-semibold text-aipify-text">
              {labels.quickActionsTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-aipify-text-secondary">
              {labels.quickActionsDescription}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {webCard === "open" ? (
              <Link
                href={FOUNDATION_NAV_BINDINGS.kompisWebDashboard}
                className="inline-flex rounded-[var(--app-radius-md)] bg-[image:var(--app-primary-gradient)] px-4 py-2 text-sm font-medium text-white transition hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                {labels.openWeb}
              </Link>
            ) : null}
            {bedriftCard === "open" ? (
              <Link
                href={FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard}
                className="inline-flex rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                {labels.openBedrift}
              </Link>
            ) : null}
            {hideCustomerBillingActions ? null : (
              <>
                <Link
                  href={FOUNDATION_NAV_BINDINGS.accountSubscription}
                  className="inline-flex rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  {labels.openSubscription}
                </Link>
                <Link
                  href={FOUNDATION_NAV_BINDINGS.accountInvoices}
                  className="inline-flex rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  {labels.openInvoices}
                </Link>
              </>
            )}
            <Link
              href={CUSTOMER_CATALOG_ROUTE}
              className="inline-flex rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.productStore}
            </Link>
            <Link
              href={ACCOUNT_PROFILE_ROUTE}
              className="inline-flex rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.myProfile}
            </Link>
            <HomeKompisHelpButton label={labels.askKompis} />
            <Link
              href={FOUNDATION_NAV_BINDINGS.supportTickets}
              className="inline-flex rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.customerService}
            </Link>
          </div>
        </section>

        <section className="space-y-3" aria-labelledby="foundation-attention-heading">
          <div>
            <h2 id="foundation-attention-heading" className="text-lg font-semibold text-[var(--app-text)]">
              {labels.attentionTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--app-text-muted)]">
              {labels.attentionDescription}
            </p>
          </div>
          {attentionItems.length > 0 ? (
            <ul className="space-y-2">
              {attentionItems.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className={`${AppVisualClasses.card} flex items-center justify-between gap-3 transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]`}
                  >
                    <span className="text-sm font-medium text-[var(--app-text)]">
                      {attentionTitle(labels, item.titleKey)}
                    </span>
                    <span className="text-sm text-[var(--app-primary)]" aria-hidden="true">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : sellerHomeCard || webCard === "unknown" || bedriftCard === "unknown" ? null : (
            <AppEmptyState
              variant="compact"
              title={labels.attentionEmptyTitle}
              description={labels.attentionEmptyDescription}
              actionHref={attentionCtaHref}
              actionLabel={labels.attentionEmptyCta}
            />
          )}
        </section>

        <section className="space-y-3" aria-labelledby="foundation-products-heading">
          <div>
            <h2 id="foundation-products-heading" className="text-lg font-semibold text-aipify-text">
              {labels.productsTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-aipify-text-secondary">
              {labels.productsDescription}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {webCard === "open" ? (
              <AppIconActionCard
                href={FOUNDATION_NAV_BINDINGS.kompisWebDashboard}
                title={labels.webTitle}
                description={labels.webDescription}
                tone="purple"
                statusLabel={webStatus.label}
                statusTone={webStatus.tone}
                icon={
                  <DashboardIcon path="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
                }
              />
            ) : webCard === "unavailable" ? (
              <AppIconActionCard
                href={catalogHref({ product: "kompis_web" })}
                title={labels.webTitle}
                description={labels.webUnavailable}
                tone="lavender"
                statusLabel={labels.statusUnavailable}
                statusTone="amber"
                icon={
                  <DashboardIcon path="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
                }
              />
            ) : (
              <AppIconStatusCard
                title={labels.webTitle}
                description={labels.webDataUnavailable}
                tone="slate"
                statusLabel={labels.dataUnavailable}
                statusTone="slate"
                icon={
                  <DashboardIcon path="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
                }
              />
            )}
            <AppIconActionCard
              href={CUSTOMER_CATALOG_ROUTE}
              title={labels.productStore}
              description={labels.exploreDescription}
              tone="lavender"
              icon={
                <DashboardIcon path="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
              }
            />
            {bedriftCard === "open" ? (
              <AppIconActionCard
                href={FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard}
                title={labels.bedriftTitle}
                description={labels.bedriftDescription}
                tone="blue"
                statusLabel={labels.statusAvailable}
                statusTone="emerald"
                icon={
                  <DashboardIcon path="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" />
                }
              />
            ) : bedriftCard === "unavailable" ? (
              <AppIconActionCard
                href={catalogHref({ product: "kompis_bedrift" })}
                title={labels.bedriftTitle}
                description={labels.bedriftUnavailable}
                tone="blue"
                statusLabel={labels.statusUnavailable}
                statusTone="slate"
                icon={
                  <DashboardIcon path="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" />
                }
              />
            ) : (
              <AppIconStatusCard
                title={labels.bedriftTitle}
                description={labels.bedriftDataUnavailable}
                tone="slate"
                statusLabel={labels.dataUnavailable}
                statusTone="slate"
                icon={
                  <DashboardIcon path="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" />
                }
              />
            )}
          </div>
        </section>

        {webCard === "open" || bedriftCard === "open" ? (
        <section className="space-y-3" aria-labelledby="foundation-setup-heading">
          <div>
            <h2 id="foundation-setup-heading" className="text-lg font-semibold text-aipify-text">
              {labels.setupTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-aipify-text-secondary">
              {labels.setupDescription}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {webCard === "open" ? (
              <AppIconActionCard
                href={FOUNDATION_NAV_BINDINGS.kompisWebConnection}
                title={labels.connectionTitle}
                description={labels.connectionDescription}
                tone="lavender"
                icon={
                  <DashboardIcon path="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
                }
              />
            ) : null}
            {webCard === "open" || bedriftCard === "open" ? (
            <AppIconActionCard
              href={FOUNDATION_NAV_BINDINGS.accountIntegrations}
              title={labels.integrationsTitle}
              description={labels.integrationsDescription}
              tone="blue"
              icon={
                <DashboardIcon path="M14.25 6.087c0-.355.186-.676.401-.959.221-.29.349-.634.349-1.003 0-1.036-1.007-1.875-2.25-1.875s-2.25.84-2.25 1.875c0 .369.128.713.349 1.003.215.283.401.604.401.959v0a.64.64 0 01-.657.643 48.39 48.39 0 01-4.163-.3 4.126 4.126 0 00-3.208 1.326A48.39 48.39 0 003 9.75c0 .369.128.713.349 1.003.215.283.401.604.401.959v0a.64.64 0 01-.657.643 48.39 48.39 0 01-4.163-.3" />
              }
            />
            ) : null}
          </div>
        </section>
        ) : webCard === "unknown" || bedriftCard === "unknown" ? (
        <section className="space-y-3" aria-labelledby="foundation-setup-heading">
          <div>
            <h2 id="foundation-setup-heading" className="text-lg font-semibold text-aipify-text">
              {labels.setupTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-aipify-text-secondary">
              {labels.setupDescription}
            </p>
          </div>
          <AppIconStatusCard
            title={labels.connectionTitle}
            description={labels.dataUnavailable}
            tone="slate"
            statusLabel={labels.dataUnavailable}
            statusTone="slate"
            icon={
              <DashboardIcon path="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
            }
          />
        </section>
        ) : null}

        {hideCustomerBillingActions ? null : (
        <section className="space-y-3" aria-labelledby="foundation-account-heading">
          <div>
            <h2 id="foundation-account-heading" className="text-lg font-semibold text-aipify-text">
              {labels.accountTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-aipify-text-secondary">
              {labels.accountDescription}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className={`${AppVisualClasses.card} flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}>
              <div className="min-w-0 space-y-1">
                <h3 className="text-base font-semibold text-[var(--app-text)]">{labels.subscriptionTitle}</h3>
                <p className="text-sm leading-relaxed text-[var(--app-text-muted)]">
                  {labels.subscriptionDescription}
                </p>
                <p className="text-sm text-[var(--app-text)]">
                  {[planLabel, licenseStatusLabel].filter(Boolean).join(" · ") || labels.dataUnavailable}
                </p>
              </div>
              <Link
                href={FOUNDATION_NAV_BINDINGS.accountSubscription}
                className="inline-flex shrink-0 rounded-[var(--app-radius-md)] bg-[image:var(--app-primary-gradient)] px-4 py-2 text-sm font-medium text-white transition hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                {labels.openSubscription}
              </Link>
            </div>
            <div className={`${AppVisualClasses.card} flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}>
              <div className="min-w-0 space-y-1">
                <h3 className="text-base font-semibold text-[var(--app-text)]">{labels.invoicesTitle}</h3>
                <p className="text-sm leading-relaxed text-[var(--app-text-muted)]">
                  {labels.invoicesDescription}
                </p>
              </div>
              <Link
                href={FOUNDATION_NAV_BINDINGS.accountInvoices}
                className="inline-flex shrink-0 rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                {labels.openInvoices}
              </Link>
            </div>
          </div>
        </section>
        )}

        <section className="space-y-3" aria-labelledby="foundation-help-heading">
          <div>
            <h2 id="foundation-help-heading" className="text-lg font-semibold text-aipify-text">
              {labels.helpTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-aipify-text-secondary">
              {labels.helpDescription}
            </p>
          </div>
          <div className={`${AppVisualClasses.card} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
            <p className="text-sm text-[var(--app-text-muted)]">{labels.helpOpen}</p>
            <div className="flex flex-wrap gap-2">
              <HomeKompisHelpButton label={labels.askKompis} />
              <Link
                href={helpHref}
                className="inline-flex rounded-[var(--app-radius-md)] border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-medium text-[var(--app-text)] transition hover:bg-[var(--app-soft-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                {labels.openHelp}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </AppContentWidth>
  );
}
