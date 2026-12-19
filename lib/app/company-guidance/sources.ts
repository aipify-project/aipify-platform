export type CompanyGuidanceSource = {
  name: string;
  href: string;
  jurisdiction: string;
  language: string;
  lastChecked: string;
};

export type CompanyGuidanceCoverage = {
  country: string;
  covered: boolean;
  sources: CompanyGuidanceSource[];
};

const LAST_CHECKED = "2026-12-19";

const SOURCES: Record<string, CompanyGuidanceSource[]> = {
  NO: [
    {
      name: "Altinn",
      href: "https://www.altinn.no/",
      jurisdiction: "NO",
      language: "no",
      lastChecked: LAST_CHECKED,
    },
    {
      name: "Brønnøysund Register Centre",
      href: "https://www.brreg.no/",
      jurisdiction: "NO",
      language: "no",
      lastChecked: LAST_CHECKED,
    },
  ],
  SE: [
    {
      name: "Verksamt.se",
      href: "https://www.verksamt.se/",
      jurisdiction: "SE",
      language: "sv",
      lastChecked: LAST_CHECKED,
    },
    {
      name: "Bolagsverket",
      href: "https://bolagsverket.se/",
      jurisdiction: "SE",
      language: "sv",
      lastChecked: LAST_CHECKED,
    },
  ],
  DK: [
    {
      name: "Virk",
      href: "https://virk.dk/",
      jurisdiction: "DK",
      language: "da",
      lastChecked: LAST_CHECKED,
    },
  ],
  PL: [
    {
      name: "Biznes.gov.pl",
      href: "https://www.biznes.gov.pl/",
      jurisdiction: "PL",
      language: "pl",
      lastChecked: LAST_CHECKED,
    },
  ],
  GB: [
    {
      name: "GOV.UK set up a business",
      href: "https://www.gov.uk/set-up-business",
      jurisdiction: "GB",
      language: "en",
      lastChecked: LAST_CHECKED,
    },
  ],
  DE: [
    {
      name: "Existenzgründungsportal",
      href: "https://www.existenzgruendungsportal.de/",
      jurisdiction: "DE",
      language: "de",
      lastChecked: LAST_CHECKED,
    },
  ],
  ES: [
    {
      name: "Punto de Atención al Emprendedor",
      href: "https://paeelectronico.es/",
      jurisdiction: "ES",
      language: "es",
      lastChecked: LAST_CHECKED,
    },
  ],
  UA: [
    {
      name: "Diia",
      href: "https://diia.gov.ua/",
      jurisdiction: "UA",
      language: "uk",
      lastChecked: LAST_CHECKED,
    },
  ],
};

export function companyGuidanceCoverage(country: string | null): CompanyGuidanceCoverage {
  const code = (country ?? "").trim().toUpperCase();
  const sources = SOURCES[code] ?? [];
  return {
    country: code,
    covered: sources.length > 0,
    sources,
  };
}

export function companyGuidanceKompisQuery(input: {
  country: string | null;
  locale: string;
  companionName: string;
}): string {
  const country = (input.country ?? "").trim().toUpperCase();
  const coverage = companyGuidanceCoverage(country);
  const sourceNames = coverage.sources.map((source) => source.name).join(", ");
  if (input.locale === "no") {
    if (!country) {
      return "Jeg vurderer å starte bedrift. Gi generell informasjon og be meg velge land. Ikke registrer noe for meg.";
    }
    if (coverage.covered) {
      return `Jeg vurderer å starte bedrift i ${country}. Gi generell informasjon fra offisielle kilder${sourceNames ? ` som ${sourceNames}` : ""}. Ikke registrer noe for meg.`;
    }
    return `Jeg vurderer å starte bedrift i ${country}. Det finnes ikke godkjent lokal veiledning. Gi ærlig generell hjelp og be meg bruke offisielle kilder. Ikke registrer noe for meg.`;
  }
  if (!country) {
    return `I am considering starting a business. Give general information and ask me to choose a country. Do not register anything for me.`;
  }
  if (coverage.covered) {
    return `I am considering starting a business in ${country}. Give general information from official sources${sourceNames ? ` such as ${sourceNames}` : ""}. Do not register anything for me.`;
  }
  return `I am considering starting a business in ${country}. Approved local guidance is unavailable. Give honest general help and point me to official sources. Do not register anything for me.`;
}
