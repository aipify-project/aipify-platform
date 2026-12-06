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
    <div className="kompis-web-sales-legal-doc space-y-9">
      {document.draftNotice ? (
        <p className="kompis-web-sales-legal-note" role="note">
          {document.draftNotice}
        </p>
      ) : null}
      {document.sections.map((section) => (
        <article key={section.title} className="kompis-web-sales-legal-section">
          <h2 className="kompis-web-sales-legal-heading">{section.title}</h2>
          <p className="kompis-web-sales-legal-body">{section.body}</p>
        </article>
      ))}
      <nav aria-label={document.title} className="kompis-web-sales-legal-related">
        {related.map(([id, label, href]) => (
          <a key={id} href={href}>
            {label}
          </a>
        ))}
      </nav>
      <ProductOfAipifyFooter module="kompis_web" contentKey={`legal_${document.id}`} />
    </div>
  );
}
