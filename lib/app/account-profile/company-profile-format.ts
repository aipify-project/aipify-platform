export function cleanCompanyText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function cleanCompanyWebsite(value: unknown): string | null {
  const trimmed = cleanCompanyText(value);
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:")) return null;
  return trimmed;
}

/** Internal seed placeholders must not appear as a real customer address. */
export function isCompanyAddressPlaceholderValue(value: string | null | undefined): boolean {
  const text = (value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  if (!text) return false;
  if (text === "pending" || text === "0000" || text === "0000 pending") return true;
  if (/^0+\s+pending$/.test(text)) return true;
  if (text.includes("address pending") || text.includes("billing address pending")) return true;
  return false;
}

export function cleanCompanyAddressPart(value: string | null | undefined): string | null {
  const text = cleanCompanyText(value);
  if (!text || isCompanyAddressPlaceholderValue(text)) return null;
  return text;
}

export function localizedCountryName(country: string | null | undefined, locale: string): string | null {
  const raw = cleanCompanyAddressPart(country);
  if (!raw) return null;
  const code = raw.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return raw;
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function formatCompanyAddressLines(
  input: {
    street: string | null;
    postalCode: string | null;
    city: string | null;
    country: string | null;
  },
  locale = "en",
): string | null {
  const line1 = cleanCompanyAddressPart(input.street);
  const line2 =
    [cleanCompanyAddressPart(input.postalCode), cleanCompanyAddressPart(input.city)]
      .filter(Boolean)
      .join(" ")
      .trim() || null;
  const line3 = localizedCountryName(input.country, locale);
  const lines = [line1, line2, line3].filter(Boolean);
  return lines.length > 0 ? lines.join("\n") : null;
}

export function companyWebsiteHref(website: string | null): string | null {
  const value = cleanCompanyWebsite(website);
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(value)) return `https://${value}`;
  return null;
}
