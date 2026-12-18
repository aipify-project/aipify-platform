import Link from "next/link";
import { Activity, Headphones, Megaphone, Mail, Newspaper, Settings2 } from "lucide-react";
import { SellerAdminNotifySettingsPanel } from "@/components/platform/communications/SellerAdminNotifySettingsPanel";
import { PlatformPageFrame } from "@/components/platform/PlatformPageFrame";
import { PlatformLayoutClasses } from "@/lib/design";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import {
  COMMUNICATIONS_HUB_LINKS,
  parseCommunicationsHubTab,
  type CommunicationsHubTab,
} from "@/lib/platform/communications-hub";

/**
 * Communications hub — Overview + compact tabs linking existing Support /
 * Email Studio / Control Center / Language Center. Not a duplicate sidebar.
 */
export default async function PlatformCommunicationsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);
  const params = searchParams ? await searchParams : {};
  const activeTab = parseCommunicationsHubTab(params.tab);

  const cards = [
    {
      href: "/platform/communications/email-studio",
      title: t("platform.communications.cards.emailStudio.title"),
      description: t("platform.communications.cards.emailStudio.description"),
      cta: t("platform.communications.cards.emailStudio.cta"),
      icon: Mail,
    },
    {
      href: "/platform/communications/email-studio#newsletter",
      title: t("platform.communications.cards.newsletter.title"),
      description: t("platform.communications.cards.newsletter.description"),
      cta: t("platform.communications.cards.newsletter.cta"),
      icon: Newspaper,
    },
    {
      href: "/platform/communications/announcement-center",
      title: t("platform.communications.cards.announcements.title"),
      description: t("platform.communications.cards.announcements.description"),
      cta: t("platform.communications.cards.announcements.cta"),
      icon: Megaphone,
    },
    {
      href: "/platform/communications/website-kompis-plans",
      title: t("platform.communications.cards.planMessages.title"),
      description: t("platform.communications.cards.planMessages.description"),
      cta: t("platform.communications.cards.planMessages.cta"),
      icon: Mail,
    },
    {
      href: "/platform/communications/email-studio#marketing-center",
      title: t("platform.communications.cards.marketing.title"),
      description: t("platform.communications.cards.marketing.description"),
      cta: t("platform.communications.cards.marketing.cta"),
      icon: Megaphone,
    },
    {
      href: "/platform/support",
      title: t("platform.communications.cards.support.title"),
      description: t("platform.communications.cards.support.description"),
      cta: t("platform.communications.cards.support.cta"),
      icon: Headphones,
    },
    {
      href: "/platform/control-center?tab=activity",
      title: t("platform.communications.cards.controlCenter.title"),
      description: t("platform.communications.cards.controlCenter.description"),
      cta: t("platform.communications.cards.controlCenter.cta"),
      icon: Activity,
    },
    {
      href: "/platform/language-center",
      title: t("platform.communications.cards.language.title"),
      description: t("platform.communications.cards.language.description"),
      cta: t("platform.communications.cards.language.cta"),
      icon: Settings2,
    },
  ] as const;

  return (
    <PlatformPageFrame>
      <div className={PlatformLayoutClasses.pageHeader}>
        <h1 className={PlatformLayoutClasses.pageTitle}>{t("platform.communications.title")}</h1>
        <p className={PlatformLayoutClasses.pageSubtitle}>
          {t("platform.communications.subtitle")}
        </p>
        <p className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-5 py-4 text-sm text-slate-800">
          {t("platform.communications.notSupportInbox")}
        </p>
      </div>

      <nav
        className="mt-6 flex flex-wrap gap-2"
        aria-label={t("platform.communications.hub.navLabel")}
      >
        {COMMUNICATIONS_HUB_LINKS.map((link) => {
          const selected = activeTab === link.tab;
          const href =
            link.tab === "overview"
              ? "/platform/communications?tab=overview"
              : link.href;
          return (
            <Link
              key={link.tab}
              href={href}
              className={`inline-flex h-11 items-center rounded-lg border px-3 text-sm font-medium transition ${
                selected
                  ? "border-green-600 bg-white text-green-800 ring-2 ring-green-600/30"
                  : "border-slate-200 bg-white text-slate-800 hover:border-[#7C3AED]/40"
              }`}
              aria-current={selected ? "page" : undefined}
            >
              {t(link.labelKey)}
            </Link>
          );
        })}
      </nav>

      <p className="mt-3 text-sm text-slate-600">
        {hubHint(t, activeTab)}
      </p>

      {activeTab === "settings" ? (
        <div className="mt-8 space-y-6">
          <SellerAdminNotifySettingsPanel
            labels={{
              title: t("platform.communications.sellerAdminNotify.title"),
              subtitle: t("platform.communications.sellerAdminNotify.subtitle"),
              configured: t("platform.communications.sellerAdminNotify.configured"),
              notConfigured: t("platform.communications.sellerAdminNotify.notConfigured"),
              recipientCount: t("platform.communications.sellerAdminNotify.recipientCount"),
              sourceLabel: t("platform.communications.sellerAdminNotify.sourceLabel"),
              sourcePlatform: t("platform.communications.sellerAdminNotify.sourcePlatform"),
              sourceNone: t("platform.communications.sellerAdminNotify.sourceNone"),
              note: t("platform.communications.sellerAdminNotify.note"),
              ownerConfirm: t("platform.communications.sellerAdminNotify.ownerConfirm"),
              retry: t("platform.communications.sellerAdminNotify.retry"),
              loading: t("platform.communications.sellerAdminNotify.loading"),
              error: t("platform.communications.sellerAdminNotify.error"),
              sellersLink: t("platform.communications.sellerAdminNotify.sellersLink"),
              sellersLinkHref: "/platform/sellers",
            }}
          />
          <Link
            href="/platform/language-center"
            className={`${PlatformLayoutClasses.card} block transition hover:border-sky-200 hover:shadow-md`}
          >
            <h2 className="text-lg font-semibold text-slate-900">
              {t("platform.communications.cards.language.title")}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {t("platform.communications.cards.language.description")}
            </p>
            <span className="mt-4 inline-block text-sm font-medium text-sky-700">
              {t("platform.communications.cards.language.cta")} →
            </span>
          </Link>
        </div>
      ) : (
        <div className={`${PlatformLayoutClasses.navCardGrid} mt-8`}>
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className={`${PlatformLayoutClasses.card} block transition hover:border-sky-200 hover:shadow-md`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-800 ring-1 ring-sky-100">
                  <Icon className="h-5 w-5" aria-hidden="true" strokeWidth={1.75} />
                </span>
                <h2 className="mt-4 text-lg font-semibold text-slate-900">{card.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{card.description}</p>
                <span className="mt-4 inline-block text-sm font-medium text-sky-700">
                  {card.cta} →
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </PlatformPageFrame>
  );
}

function hubHint(
  t: (key: string) => string,
  tab: CommunicationsHubTab,
): string {
  const link = COMMUNICATIONS_HUB_LINKS.find((row) => row.tab === tab);
  return link ? t(link.descriptionKey) : t("platform.communications.hub.overviewHint");
}
