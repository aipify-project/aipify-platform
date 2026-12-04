/**
 * Locale-aware quota unit labels for Product Center catalog surfaces.
 * Internal unit keys stay English (`answers`); UI never shows the raw key.
 */

const UNIT_BY_LOCALE: Record<string, Record<string, string>> = {
  answers: {
    en: "answers",
    no: "svar",
    sv: "svar",
    da: "svar",
    pl: "odpowiedzi",
    uk: "відповідей",
    es: "respuestas",
  },
  sellers: {
    en: "sellers",
    no: "selgere",
    sv: "säljare",
    da: "sælgere",
    pl: "sprzedawców",
    uk: "продавців",
    es: "vendedores",
  },
  seats: {
    en: "seats",
    no: "plasser",
    sv: "platser",
    da: "pladser",
    pl: "miejsc",
    uk: "місць",
    es: "plazas",
  },
  employees: {
    en: "employees",
    no: "ansatte",
    sv: "anställda",
    da: "medarbejdere",
    pl: "pracowników",
    uk: "працівників",
    es: "empleados",
  },
  websites: {
    en: "websites",
    no: "nettsteder",
    sv: "webbplatser",
    da: "websteder",
    pl: "witryn",
    uk: "сайтів",
    es: "sitios",
  },
};

const UNIT_ALIASES: Record<string, keyof typeof UNIT_BY_LOCALE> = {
  answer: "answers",
  answers: "answers",
  seller: "sellers",
  sellers: "sellers",
  active_seller: "sellers",
  active_sellers: "sellers",
  seat: "seats",
  seats: "seats",
  employee: "employees",
  employees: "employees",
  website: "websites",
  websites: "websites",
  sites: "websites",
};

/** Resolve a storage unit key (e.g. `answers`) to a customer-facing label. */
export function localizeQuotaUnit(unit: string | null | undefined, locale: string): string | null {
  if (!unit) return null;
  const key = unit.trim().toLowerCase();
  const canonical = UNIT_ALIASES[key];
  if (!canonical) {
    // Never surface raw snake_case / technical codes to customers.
    if (/^[a-z]+(_[a-z0-9]+)+$/.test(key)) return null;
    return unit;
  }
  const base = locale.split("-")[0]?.toLowerCase() ?? "en";
  return UNIT_BY_LOCALE[canonical][base] ?? UNIT_BY_LOCALE[canonical].en;
}

/** True when the variant has a positive customer price on any billed interval. */
export function variantHasPaidCustomerPrice(variant: {
  monthlyPrice: { amountMajor: number | null } | null;
  yearlyPrice: { amountMajor: number | null } | null;
  oneTimePrice?: { amountMajor: number | null } | null;
}): boolean {
  const amounts = [
    variant.monthlyPrice?.amountMajor,
    variant.yearlyPrice?.amountMajor,
    variant.oneTimePrice?.amountMajor,
  ];
  return amounts.some((amount) => typeof amount === "number" && Number.isFinite(amount) && amount > 0);
}
