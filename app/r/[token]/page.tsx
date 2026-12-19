import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { LOCALE_COOKIE } from "@/lib/i18n/config";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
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
  openProduct: string;
};

function resolveLocale(cookieLocale: string | undefined, acceptLanguage: string | null): string {
  const fromCookie = cookieLocale?.trim().toLowerCase();
  if (fromCookie && ["en", "no", "sv", "da", "pl", "uk", "es"].includes(fromCookie)) return fromCookie;
  const primary = String(acceptLanguage ?? "")
    .split(",")[0]
    ?.trim()
    .toLowerCase()
    .slice(0, 2);
  if (primary && ["en", "no", "sv", "da", "pl", "uk", "es"].includes(primary)) return primary;
  return "en";
}

function fallbackCopy(locale: string): PublicReferralCopy {
  if (locale === "no") {
    return {
      title: "Produkter fra Aipify",
      subtitle: "Velg produktet som passer. Priser vises uten provisjon.",
      chooseProduct: "Tilgjengelige produkter",
      unavailableTitle: "Lenken er ikke tilgjengelig",
      unavailableBody: "Denne personlige henvisningslenken er ugyldig eller ikke lenger aktiv.",
      openProduct: "Se produkt",
    };
  }
  return {
    title: "Products from Aipify",
    subtitle: "Choose the product that fits. Prices are shown without commission.",
    chooseProduct: "Available products",
    unavailableTitle: "Link unavailable",
    unavailableBody: "This personal referral link is invalid or no longer active.",
    openProduct: "View product",
  };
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
    query.lang ?? cookieStore.get(LOCALE_COOKIE)?.value,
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

  if (kind === "merchant_referral") {
    const merchantCards = await listPublicMerchantReferralProducts(token);
    const fallback = fallbackCopy(locale);
    if (merchantCards.length === 0) {
      return (
        <main className="min-h-screen bg-[#F7F6F3] px-4 py-16 sm:px-6 lg:px-8">
          <div className={`${AppLayoutClasses.pageWidth} mx-auto max-w-2xl space-y-3`}>
            <h1 className="text-2xl font-semibold text-slate-900">{fallback.unavailableTitle}</h1>
            <p className="text-sm text-slate-600">{fallback.unavailableBody}</p>
          </div>
        </main>
      );
    }
    return (
      <main className="min-h-screen bg-[#F7F6F3] px-4 py-12 sm:px-6 lg:px-8">
        <div className={`${AppLayoutClasses.pageWidth} mx-auto space-y-8`}>
          <header className="space-y-2">
            <h1 className="text-3xl font-semibold text-slate-900">{fallback.chooseProduct}</h1>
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
                    {fallback.openProduct}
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

  const fallback = fallbackCopy(locale);
  let labels = fallback;
  try {
    const dict = await getCustomerAppDictionaryForSplits(locale as "en", ["growthPartners"]);
    const section = (
      dict as {
        customerApp?: {
          salesPartnerCommercial?: { publicReferral?: Partial<PublicReferralCopy> };
        };
      }
    ).customerApp?.salesPartnerCommercial?.publicReferral;
    if (section) {
      labels = {
        title: String(section.title ?? fallback.title),
        subtitle: String(section.subtitle ?? fallback.subtitle),
        chooseProduct: String(section.chooseProduct ?? fallback.chooseProduct),
        unavailableTitle: String(section.unavailableTitle ?? fallback.unavailableTitle),
        unavailableBody: String(section.unavailableBody ?? fallback.unavailableBody),
        openProduct: String(section.openProduct ?? fallback.openProduct),
      };
    }
  } catch {
    labels = fallback;
  }

  if (cards.length === 0) {
    return (
      <main className="min-h-screen bg-[#F7F6F3] px-4 py-16 sm:px-6 lg:px-8">
        <div className={`${AppLayoutClasses.pageWidth} mx-auto max-w-2xl space-y-3`}>
          <h1 className="text-2xl font-semibold text-slate-900">{labels.unavailableTitle}</h1>
          <p className="text-sm text-slate-600">{labels.unavailableBody}</p>
        </div>
      </main>
    );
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
