import type { Metadata } from "next";
import KompisWebSalesChrome from "@/components/marketing/kompis-web-sales/KompisWebSalesChrome";
import SupportGuestReplyForm from "@/components/marketing/SupportGuestReplyForm";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";
import { isOpaqueSupportGuestReplyToken } from "@/lib/platform-portal/support-center/guest-reply-token";

export const metadata: Metadata = {
  title: "Aipify Support reply",
  robots: { index: false, follow: false },
};

type PageProps = { params: Promise<{ token: string }> };

export default async function SupportGuestReplyPage({ params }: PageProps) {
  const { token } = await params;
  const { labels: salesLabels, appName, locale } = await loadKompisWebSalesRouteContext();
  const dict = await getDictionary(locale, ["marketing"]);
  const t = createTranslator(dict);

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
      locale={locale}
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
