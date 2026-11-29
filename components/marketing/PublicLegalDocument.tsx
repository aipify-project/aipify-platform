import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import type { PublicLegalDocumentView } from "@/lib/legal/public-policy";
import { PUBLIC_LEGAL_ROUTES } from "@/lib/legal/public-policy";

type Props = {
  document: PublicLegalDocumentView;
  relatedLabels: {
    privacy: string;
    terms: string;
    cookies: string;
    subscription: string;
    dpa: string;
  };
};

export default function PublicLegalDocument({ document, relatedLabels }: Props) {
  const related = (
    [
      ["privacy", relatedLabels.privacy, PUBLIC_LEGAL_ROUTES.privacy],
      ["terms", relatedLabels.terms, PUBLIC_LEGAL_ROUTES.terms],
      ["cookies", relatedLabels.cookies, PUBLIC_LEGAL_ROUTES.cookies],
      ["subscription", relatedLabels.subscription, PUBLIC_LEGAL_ROUTES.subscription],
      ["dpa", relatedLabels.dpa, PUBLIC_LEGAL_ROUTES.dpa],
    ] as const
  ).filter(([id]) => id !== document.id);

  return (
    <div className="space-y-8">
      {document.draftNotice ? (
        <p className="kompis-web-sales-hint" role="note" style={{ lineHeight: 1.65 }}>
          {document.draftNotice}
        </p>
      ) : null}
      {document.sections.map((section) => (
        <article key={section.title}>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 650, margin: 0 }}>{section.title}</h2>
          <p className="kompis-web-sales-hint" style={{ marginTop: 10, lineHeight: 1.65, whiteSpace: "pre-wrap" }}>
            {section.body}
          </p>
        </article>
      ))}
      <nav aria-label={document.title} className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {related.map(([id, label, href]) => (
          <a key={id} href={href} className="underline-offset-2 hover:underline">
            {label}
          </a>
        ))}
      </nav>
      <ProductOfAipifyFooter module="kompis_web" contentKey={`legal_${document.id}`} />
    </div>
  );
}
