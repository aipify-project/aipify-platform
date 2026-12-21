import type { Metadata } from "next";
import KompisWebSalesChrome from "@/components/marketing/kompis-web-sales/KompisWebSalesChrome";
import SupportGuestReplyForm from "@/components/marketing/SupportGuestReplyForm";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import {
  isPublicFooterEnabledLocale,
  type PublicFooterEnabledLocale,
} from "@/lib/i18n/public-locales";
import { parseKompisWebSalesLabels } from "@/lib/marketing/kompis-web-sales/labels";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";
import { resolveSupportEmailCopyLocale } from "@/lib/platform-portal/support-center/email-copy";
import {
  SUPPORT_GUEST_REPLY_CORE_APPLIED,
  lookupSupportGuestReplySession,
} from "@/lib/platform-portal/support-center/guest-reply-portal";
import { isOpaqueSupportGuestReplyToken } from "@/lib/platform-portal/support-center/guest-reply-token";
import { createClient } from "@/lib/supabase/server";

type PageProps = { params: Promise<{ token: string }> };

async function resolveGuestReplyLocale(token: string): Promise<PublicFooterEnabledLocale> {
  const { locale } = await loadKompisWebSalesRouteContext();
  if (!isOpaqueSupportGuestReplyToken(token) || !SUPPORT_GUEST_REPLY_CORE_APPLIED) {
    return locale;
  }
  try {
    const rpc = await createClient();
    const session = await lookupSupportGuestReplySession({ token, rpc });
    if (!session.ok) return locale;
    const hinted = resolveSupportEmailCopyLocale(session.localeHint);
    return hinted && isPublicFooterEnabledLocale(hinted) ? hinted : locale;
  } catch {
    return locale;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { token } = await params;
  const locale = await resolveGuestReplyLocale(token);
  const dict = await getDictionary(locale, ["marketing"]);
  const t = createTranslator(dict);
  return {
    title: t("marketing.guestReply.title"),
    robots: { index: false, follow: false },
  };
}

export default async function SupportGuestReplyPage({ params }: PageProps) {
  const { token } = await params;
  const pageLocale = await resolveGuestReplyLocale(token);
  const { appName } = await loadKompisWebSalesRouteContext();
  const dict = await getDictionary(pageLocale, ["common", "marketing"]);
  const t = createTranslator(dict);
  const salesLabels = parseKompisWebSalesLabels(
    (dict.marketing ?? {}) as Parameters<typeof parseKompisWebSalesLabels>[0],
    pageLocale,
  );

  const formLabels = {
    title: t("marketing.guestReply.title"),
    subtitle: t("marketing.guestReply.subtitle"),
    ticketLabel: t("marketing.guestReply.ticketLabel"),
    message: t("marketing.guestReply.message"),
    submit: t("marketing.guestReply.submit"),
    submitting: t("marketing.guestReply.submitting"),
    success: t("marketing.guestReply.success"),
    errorGeneric: t("marketing.guestReply.errorGeneric"),
    errorUnavailable: t("marketing.guestReply.errorUnavailable"),
    errorExpired: t("marketing.guestReply.errorExpired"),
    messageTooShort: t("marketing.guestReply.messageTooShort"),
    noteSecureWeb: t("marketing.guestReply.noteSecureWeb"),
  };

  const valid = isOpaqueSupportGuestReplyToken(token);

  return (
    <KompisWebSalesChrome
      labels={salesLabels}
      appName={appName}
      locale={pageLocale}
      showTitle={false}
      contentMaxWidth={720}
      showFinalPromo={false}
    >
      <div className="mt-6">
        {valid ? (
          <SupportGuestReplyForm token={token} labels={formLabels} />
        ) : (
          <div className="space-y-3">
            <h1 className="text-2xl font-semibold text-slate-900">{formLabels.title}</h1>
            <p className="text-sm text-slate-600" role="alert">
              {formLabels.errorUnavailable}
            </p>
          </div>
        )}
      </div>
    </KompisWebSalesChrome>
  );
}
