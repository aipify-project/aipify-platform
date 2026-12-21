import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { isValidLocale, LOCALE_COOKIE, type Locale } from "@/lib/i18n/config";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { resolvePersonalSalesLocale } from "@/lib/personal-sales-page/locale";
import { createClient } from "@/lib/supabase/server";
import {
  CSP_SESSION_COOKIE,
  newCspSessionKey,
} from "@/lib/certified-sales-partner/public-capture";
import {
  buildCspPublicReferralProductCards,
  classifyPublicReferralToken,
} from "@/lib/certified-sales-partner/public-referral-overview";
import { resolvePublicCspReferral } from "@/lib/certified-sales-partner/public-csp-referral";
import { listPublicMerchantReferralProducts } from "@/lib/sales-partner-commercial-product/public-merchant-referral";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Aipify",
};

const COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

type PublicReferralCopy = {
  title: string;
  subtitle: string;
  chooseProduct: string;
  unavailableTitle: string;
  unavailableBody: string;
  unavailableHome: string;
  merchantTitle: string;
  merchantSubtitle: string;
  openProduct: string;
  originalLanguage: string;
};

function resolveLocale(
  queryLang: string | undefined,
  cookieLocale: string | undefined,
  acceptLanguage: string | null,
): string {
  return resolvePersonalSalesLocale({
    queryLang,
    cookieLocale,
    acceptLanguage,
  });
}

function fallbackCopy(locale: string): PublicReferralCopy | null {
  if (locale === "no") {
    return {
      title: "Produkter fra Aipify",
      subtitle: "Velg produktet som passer. Priser vises uten provisjon.",
      chooseProduct: "Tilgjengelige produkter",
      unavailableTitle: "Denne salgslenken er ikke tilgjengelig",
      unavailableBody: "Denne salgslenken er ugyldig eller ikke lenger aktiv.",
      unavailableHome: "Tilbake til Aipify",
      merchantTitle: "Produkter fra dette selskapet",
      merchantSubtitle: "Velg et publisert produkt. Provisjonsdetaljer vises ikke her.",
      openProduct: "Se produkt",
      originalLanguage: "Originalspråk",
    };
  }
  if (locale === "en") {
    return {
      title: "Products from Aipify",
      subtitle: "Choose the product that fits. Prices are shown without commission.",
      chooseProduct: "Available products",
      unavailableTitle: "This sales link is not available",
      unavailableBody: "This sales link is invalid or no longer active.",
      unavailableHome: "Back to Aipify",
      merchantTitle: "Products from this company",
      merchantSubtitle: "Choose a published product. Commission details are not shown here.",
      openProduct: "View product",
      originalLanguage: "Original language",
    };
  }
  return null;
}

function completeCopy(section: Partial<PublicReferralCopy> | undefined): PublicReferralCopy | null {
  if (!section) return null;
  const keys: (keyof PublicReferralCopy)[] = [
    "title",
    "subtitle",
    "chooseProduct",
    "unavailableTitle",
    "unavailableBody",
    "unavailableHome",
    "merchantTitle",
    "merchantSubtitle",
    "openProduct",
  ];
  const copy = {} as PublicReferralCopy;
  for (const key of keys) {
    const value = section[key];
    if (typeof value !== "string" || value.trim().length === 0) return null;
    copy[key] = value;
  }
  return copy;
}

async function loadPublicReferralCopy(locale: string): Promise<PublicReferralCopy | null> {
  if (!locale) return null;
  const base = locale.split("-")[0]?.toLowerCase() ?? "";
  const dictionaryLocale = isValidLocale(locale)
    ? locale
    : isValidLocale(base)
      ? base
      : "";
  if (!dictionaryLocale) return null;
  const fallback = fallbackCopy(dictionaryLocale);
  try {
    const dict = await getCustomerAppDictionaryForSplits(dictionaryLocale as Locale, [
      "growthPartners",
      "portalStructure",
    ]);
    const section = (
      dict as {
        customerApp?: {
          salesPartnerCommercial?: { publicReferral?: Partial<PublicReferralCopy> };
          portalStructure?: { knowledge?: { originalMarked?: string } };
        };
      }
    ).customerApp;
    const chrome = completeCopy(section?.salesPartnerCommercial?.publicReferral) ?? fallback;
    if (!chrome) return null;
    const originalLanguage = String(
      section?.portalStructure?.knowledge?.originalMarked ?? chrome.originalLanguage ?? "",
    ).trim();
    if (!originalLanguage) return null;
    return { ...chrome, originalLanguage };
  } catch {
    return fallback;
  }
}

function UnavailableReferral({ labels }: { labels: PublicReferralCopy }) {
  return (
    <main className="min-h-screen bg-[#F7F6F3] px-4 py-16 sm:px-6 lg:px-8">
      <div className={`${AppLayoutClasses.pageWidth} mx-auto max-w-2xl space-y-4`}>
        <h1 className="text-2xl font-semibold text-slate-900">{labels.unavailableTitle}</h1>
        <p className="text-sm text-slate-600">{labels.unavailableBody}</p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[#7C3AED] px-4 text-sm font-semibold text-white"
        >
          {labels.unavailableHome}
        </Link>
      </div>
    </main>
  );
}

/**
 * General personal referral: /r/{token}
 * CSP codes → public product overview (no private rates). Product CTAs use /p/{token}/{product}.
 * Growth Partner slugs → existing public resolve + redirect (compatible with /p/{slug}).
 * Invalid → safe unavailable (no open redirect, no internal ids).
 */
export default async function PublicReferralTokenPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ channel?: string; lang?: string }>;
}) {
  const { token: rawToken } = await params;
  const query = await searchParams;
  const token = rawToken.trim().toLowerCase();
  const kind = classifyPublicReferralToken(token);

  if (kind === "invalid") notFound();

  const cookieStore = await cookies();
  const headerStore = await headers();
  const locale = resolveLocale(
    query.lang,
    cookieStore.get(LOCALE_COOKIE)?.value,
    headerStore.get("accept-language"),
  );

  if (kind === "growth_partner") {
    const supabase = await createClient();
    const { data: resolved, error } = await supabase.rpc("resolve_growth_partner_public_link", {
      p_slug: token,
    });
    if (error || !resolved || (resolved as { found?: boolean }).found !== true) {
      notFound();
    }
    const channel = (query.channel ?? "referral_link").trim() || "referral_link";
    redirect(`/p/${encodeURIComponent(token)}?channel=${encodeURIComponent(channel)}`);
  }

  const labels = await loadPublicReferralCopy(locale);
  if (!labels) notFound();

  if (kind === "merchant_referral") {
    const merchantCards = await listPublicMerchantReferralProducts(token);
    if (merchantCards.length === 0) {
      return <UnavailableReferral labels={labels} />;
    }
    return (
      <main className="min-h-screen bg-[#F7F6F3] px-4 py-12 sm:px-6 lg:px-8">
        <div className={`${AppLayoutClasses.pageWidth} mx-auto space-y-8`}>
          <header className="space-y-2">
            <h1 className="text-3xl font-semibold text-slate-900">{labels.merchantTitle}</h1>
            <p className="max-w-2xl text-sm text-slate-600">{labels.merchantSubtitle}</p>
          </header>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {merchantCards.map((card) => (
              <li key={card.productKey}>
                <article className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  {card.imagePath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={card.imagePath}
                      alt=""
                      className="mb-4 h-28 w-full rounded-xl object-cover bg-slate-50"
                    />
                  ) : null}
                  <h3 className="text-base font-semibold text-[#7C3AED]">{card.title}</h3>
                  <Link
                    href={card.href}
                    className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    {labels.openProduct}
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </main>
    );
  }

  const channel = (query.channel ?? "referral_link").trim() || "referral_link";
  const resolvedCsp = await resolvePublicCspReferral(token);
  const cards = resolvedCsp.ok
    ? buildCspPublicReferralProductCards({
        code: token,
        channel,
        locale,
        allowedProductKeys: resolvedCsp.productKeys,
      })
    : [];

  if (cards.length === 0) {
    return <UnavailableReferral labels={labels} />;
  }

  const sessionExisting = cookieStore.get(CSP_SESSION_COOKIE)?.value;
  const sessionKey =
    typeof sessionExisting === "string" && sessionExisting.length >= 8
      ? sessionExisting
      : newCspSessionKey();
  try {
    cookieStore.set(CSP_SESSION_COOKIE, sessionKey, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: COOKIE_MAX_AGE,
      path: "/",
    });
  } catch {
    // Cookie mutation may be blocked in some render paths — product /p/ capture still sets session.
  }

  return (
    <main className="min-h-screen bg-[#F7F6F3] px-4 py-12 sm:px-6 lg:px-8">
      <div className={`${AppLayoutClasses.pageWidth} mx-auto space-y-8`}>
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold text-slate-900">{labels.title}</h1>
          <p className="max-w-2xl text-sm text-slate-600">{labels.subtitle}</p>
        </header>
        <section className="space-y-4" aria-label={labels.chooseProduct}>
          <h2 className="text-lg font-semibold text-slate-800">{labels.chooseProduct}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => (
              <li key={card.productKey}>
                <article className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  {card.imagePath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={card.imagePath}
                      alt=""
                      className="mb-4 h-28 w-full rounded-xl object-cover bg-slate-50"
                    />
                  ) : null}
                  <h3 className="text-base font-semibold text-[#7C3AED]">{card.title}</h3>
                  <p className="mt-2 flex-1 text-sm text-slate-600">{card.description}</p>
                  {card.descriptionUsedFallback ? (
                    <p className="mt-2 text-xs text-slate-500">{labels.originalLanguage}</p>
                  ) : null}
                  <Link
                    href={card.href}
                    className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    {labels.openProduct}
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
