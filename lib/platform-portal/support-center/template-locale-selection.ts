/**
 * Reply-template picker identity. One template key can exist in several locales.
 * The composer must select the locale row, then fall back to English, then any
 * other active row. Archived rows are never selected.
 */

export type LocaleSelectableTemplate = {
  id: string;
  locale: string;
  archived?: boolean;
  active?: boolean;
};

export function supportTemplateOptionValue(id: string, locale: string): string {
  return `${id}::${locale}`;
}

export function parseSupportTemplateOptionValue(
  value: string,
): { id: string; locale: string } | null {
  const index = value.lastIndexOf("::");
  if (index <= 0 || index >= value.length - 2) return null;
  return { id: value.slice(0, index), locale: value.slice(index + 2) };
}

function isActiveTemplate(template: LocaleSelectableTemplate): boolean {
  return template.archived !== true && template.active !== false;
}

export function findActiveSupportTemplate<T extends LocaleSelectableTemplate>(
  templates: readonly T[],
  id: string,
  locale: string,
): T | null {
  return (
    templates.find(
      (template) =>
        template.id === id && template.locale === locale && isActiveTemplate(template),
    ) ?? null
  );
}

/** Recipient locale, then English, then the first remaining active locale. */
export function fallbackActiveSupportTemplate<T extends LocaleSelectableTemplate>(
  templates: readonly T[],
  id: string,
  recipientLocale: string | null | undefined,
): T | null {
  const active = templates.filter(
    (template) => template.id === id && isActiveTemplate(template),
  );
  const preferred = recipientLocale
    ? active.find((template) => template.locale === recipientLocale)
    : undefined;
  if (preferred) return preferred;
  return active.find((template) => template.locale === "en") ?? active[0] ?? null;
}
