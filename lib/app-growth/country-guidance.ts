/**
 * Official start-business guidance by self-selected ISO country.
 * Never guess country from UI locale. No invented fees, timelines, or legal advice.
 */

export type CountryGuidanceSource = {
  name: string;
  href: string;
  checkedOn: string;
};

export type CountryGuidance = {
  country: string | null;
  covered: boolean;
  sources: CountryGuidanceSource[];
};

const CHECKED_ON = "2026-12-19";

const GUIDANCE: Record<string, CountryGuidanceSource[]> = {
  NO: [
    { name: "Altinn", href: "https://www.altinn.no/", checkedOn: CHECKED_ON },
    {
      name: "Brønnøysundregistrene",
      href: "https://www.brreg.no/",
      checkedOn: CHECKED_ON,
    },
  ],
  SE: [
    { name: "Verksamt.se", href: "https://www.verksamt.se/", checkedOn: CHECKED_ON },
    { name: "Bolagsverket", href: "https://bolagsverket.se/", checkedOn: CHECKED_ON },
  ],
  DE: [
    {
      name: "Existenzgründungsportal",
      href: "https://www.existenzgruendungsportal.de/",
      checkedOn: CHECKED_ON,
    },
  ],
  DK: [{ name: "Virk", href: "https://virk.dk/", checkedOn: CHECKED_ON }],
  PL: [{ name: "Biznes.gov.pl", href: "https://www.biznes.gov.pl/", checkedOn: CHECKED_ON }],
  GB: [
    {
      name: "GOV.UK",
      href: "https://www.gov.uk/set-up-business",
      checkedOn: CHECKED_ON,
    },
  ],
  UA: [
    {
      name: "Diia",
      href: "https://diia.gov.ua/",
      checkedOn: CHECKED_ON,
    },
  ],
  ES: [
    {
      name: "Administracion.gob.es",
      href: "https://administracion.gob.es/",
      checkedOn: CHECKED_ON,
    },
  ],
};

export function normalizeCountryCode(value: string | null | undefined): string | null {
  const code = (value ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

export function resolveCountryGuidance(
  selfSelectedCountry: string | null | undefined,
): CountryGuidance {
  const country = normalizeCountryCode(selfSelectedCountry);
  if (!country) {
    return { country: null, covered: false, sources: [] };
  }
  const sources = GUIDANCE[country] ?? [];
  return { country, covered: sources.length > 0, sources };
}

export function countryGuidanceKompisQuery(country: string | null): string {
  if (country === "NO") {
    return "Hvordan kan jeg undersøke å starte enkeltpersonforetak eller annen virksomhet i Norge?";
  }
  if (country) {
    return `How can I find official information about starting a business in ${country}?`;
  }
  return "How can I find official information about starting a business in my country?";
}
