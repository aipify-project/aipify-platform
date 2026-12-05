import type { Metadata } from "next";
import KompisWebSalesChrome from "@/components/marketing/kompis-web-sales/KompisWebSalesChrome";
import PublicSafeBackLink from "@/components/marketing/PublicSafeBackLink";
import SupportIntakeForm from "@/components/marketing/SupportIntakeForm";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";
import { buildPublicSalesPartnerInterestPrefill } from "@/lib/marketing/public-platform/interest";
import { getSupportIntakeGateState } from "@/lib/support-intake";
import { buildHumanVerificationLabels } from "@/lib/system-notice/labels";

const SUPPORT_CANONICAL = "https://aipify.ai/contact/support";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await loadKompisWebSalesRouteContext();
  const dict = await getDictionary(locale, ["marketing"]);
  const t = createTranslator(dict);
  const intakeLive = getSupportIntakeGateState().live;
  return {
    title: t("marketing.supportIntake.title"),
    description: t(
      intakeLive
        ? "marketing.supportIntake.subtitle"
        : "marketing.supportIntake.subtitleInactive",
    ),
    robots: { index: true, follow: true },
    alternates: { canonical: SUPPORT_CANONICAL },
  };
}

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return null;
}

export default async function ContactSupportPage({ searchParams }: PageProps) {
  const { labels: salesLabels, appName, locale } = await loadKompisWebSalesRouteContext();
  const dict = await getDictionary(locale, ["marketing", "common"]);
  const t = createTranslator(dict);
  const intakeLive = getSupportIntakeGateState().live;
  const params = (await searchParams) ?? {};

  const interest = buildPublicSalesPartnerInterestPrefill({
    intent: firstParam(params.intent),
    module: firstParam(params.module),
    level: firstParam(params.level),
    capacity: firstParam(params.capacity),
    localeLabels: {
      subjectWithPackage: t("marketing.publicPlatform.salesPartner.interestSubjectPackage"),
      subjectGeneral: t("marketing.publicPlatform.salesPartner.interestSubjectGeneral"),
      messageWithPackage: t("marketing.publicPlatform.salesPartner.interestMessagePackage"),
      messageGeneral: t("marketing.publicPlatform.salesPartner.interestMessageGeneral"),
    },
  });

  const formLabels = {
    title: interest
      ? t("marketing.publicPlatform.salesPartner.interestFormTitle")
      : t("marketing.supportIntake.title"),
    subtitle: interest
      ? t("marketing.publicPlatform.salesPartner.interestFormSubtitle")
      : t(
          intakeLive
            ? "marketing.supportIntake.subtitle"
            : "marketing.supportIntake.subtitleInactive",
        ),
    name: t("marketing.supportIntake.name"),
    email: t("marketing.supportIntake.email"),
    subject: t("marketing.supportIntake.subject"),
    message: t("marketing.supportIntake.message"),
    submit: interest
      ? t("marketing.publicPlatform.salesPartner.interestSubmit")
      : t("marketing.supportIntake.submit"),
    submitting: t("marketing.supportIntake.submitting"),
    successCorePending: t("marketing.supportIntake.successCorePending"),
    temporaryUnavailable: t("marketing.supportIntake.temporaryUnavailable"),
    successSubmitted: t("marketing.supportIntake.successSubmitted"),
    successSubtitle: t("marketing.supportIntake.successSubtitle"),
    successNextStep: t("marketing.supportIntake.successNextStep"),
    errorGeneric: t("marketing.supportIntake.errorGeneric"),
    verificationRequired: t("marketing.supportIntake.verificationRequired"),
    privacy: t(intakeLive ? "marketing.supportIntake.privacy" : "marketing.supportIntake.privacyInactive"),
    nameRequired: t("marketing.supportIntake.nameRequired"),
    emailInvalid: t("marketing.supportIntake.emailInvalid"),
    subjectTooShort: t("marketing.supportIntake.subjectTooShort"),
    messageTooShort: t("marketing.supportIntake.messageTooShort"),
    referenceLabel: t("marketing.supportIntake.referenceLabel"),
  };

  return (
    <KompisWebSalesChrome
      labels={salesLabels}
      appName={appName}
      locale={locale}
      showTitle={false}
      contentMaxWidth={720}
    >
      <p className="kompis-web-sales-eyebrow">{appName}</p>
      <div className="mt-4">
        <SupportIntakeForm
          labels={formLabels}
          verificationLabels={buildHumanVerificationLabels(t)}
          intakeLive={intakeLive}
          defaults={
            interest
              ? { subject: interest.subject, message: interest.message }
              : undefined
          }
        />
      </div>
      <p style={{ marginTop: 28 }}>
        <PublicSafeBackLink
          label={salesLabels.start.back}
          className="kompis-web-sales-cta-quiet"
          fallbackHref={salesLabels.hrefs.home}
        />
      </p>
    </KompisWebSalesChrome>
  );
}
