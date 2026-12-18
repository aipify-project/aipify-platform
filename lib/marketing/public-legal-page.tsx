import type { Metadata } from "next";
import KompisWebLegalShell from "@/components/marketing/kompis-web-sales/KompisWebLegalShell";
import PublicLegalDocument from "@/components/marketing/PublicLegalDocument";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";
import { loadPublicLegalDictionary, loadPublicLegalDocument } from "@/lib/legal/load-public-policy";
import type { PublicLegalDocumentId } from "@/lib/legal/public-policy";

export async function generatePublicLegalMetadata(
  id: PublicLegalDocumentId,
): Promise<Metadata> {
  const { locale } = await loadKompisWebSalesRouteContext();
  const document = await loadPublicLegalDocument(locale, id);
  return {
    title: document.title,
    description: document.metaDescription,
    robots: { index: true, follow: true },
    alternates: { canonical: document.canonical },
  };
}

export async function PublicLegalRoutePage({ id }: { id: PublicLegalDocumentId }) {
  const { labels, appName, locale } = await loadKompisWebSalesRouteContext();
  const document = await loadPublicLegalDocument(locale, id);
  const legal = await loadPublicLegalDictionary(locale);
  const footer = (legal.footer ?? {}) as {
    cookies?: string;
    subscriptionPolicy?: string;
    dpa?: string;
  };

  return (
    <KompisWebLegalShell
      labels={labels}
      appName={appName}
      locale={locale}
      title={document.title}
      subtitle={document.updated}
    >
      <PublicLegalDocument
        document={document}
        locale={locale}
        relatedLabels={{
          privacy: labels.footer.privacy,
          terms: labels.footer.terms,
          cookies: footer.cookies ?? "Cookies",
          subscription: footer.subscriptionPolicy ?? "Subscription",
          dpa: footer.dpa ?? "DPA",
        }}
      />
    </KompisWebLegalShell>
  );
}
