import type { PublicLegalDocumentView } from "@/lib/legal/public-policy";
import { PUBLIC_LEGAL_ROUTES } from "@/lib/legal/public-policy";

type Props = {
  document: PublicLegalDocumentView;
  locale: string;
  relatedLabels: {
    privacy: string;
    terms: string;
    cookies: string;
    subscription: string;
    dpa: string;
  };
};

function withPublicLocale(path: string, locale: string): string {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}lang=${encodeURIComponent(locale)}`;
}

export default function PublicLegalDocument({ document, locale, relatedLabels }: Props) {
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
          <a key={id} href={withPublicLocale(href, locale)}>
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
}
