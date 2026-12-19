import { notFound } from "next/navigation";
import { PublicSellerApplicationDetailPanel } from "@/components/platform/sellers/PublicSellerApplicationDetailPanel";
import { PlatformSellersHubShell } from "@/components/platform/sellers/PlatformSellersHubShell";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { isPublicSellerProfileId } from "@/lib/platform/public-seller-application-review";
import { buildPublicSellerApplicationsLabels } from "@/lib/platform/public-seller-applications-labels";
import { buildPlatformSellersHubLabels } from "@/lib/platform/sellers-hub-labels";

export default async function PlatformPublicSellerApplicationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isPublicSellerProfileId(id)) notFound();

  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  return (
    <PlatformSellersHubShell labels={buildPlatformSellersHubLabels(t)}>
      <div className="w-full px-6 py-6 lg:px-8">
        <PublicSellerApplicationDetailPanel
          profileId={id}
          locale={locale}
          labels={buildPublicSellerApplicationsLabels(t)}
        />
      </div>
    </PlatformSellersHubShell>
  );
}
