/**
 * Reply-template picker identity. One template key can exist in several locales.
 * The composer selects the recipient locale row only. Missing locale copy stays
 * unavailable. Archived rows are never selected.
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

/** Recipient locale only. Missing copy does not fall back to English or another locale. */
export function fallbackActiveSupportTemplate<T extends LocaleSelectableTemplate>(
  templates: readonly T[],
  id: string,
  recipientLocale: string | null | undefined,
): T | null {
  if (!recipientLocale) return null;
  return findActiveSupportTemplate(templates, id, recipientLocale);
}
