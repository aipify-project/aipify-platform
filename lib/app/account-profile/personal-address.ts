/**
 * Personal mailing address for APP profile — stored in auth user_metadata
 * until a dedicated Core table is approved. Never invent values.
 */

export type PersonalAddressDraft = {
  street: string;
  postalCode: string;
  city: string;
  country: string;
};

export type PersonalAddressRecord = PersonalAddressDraft & {
  confirmedAt: string | null;
};

const META_KEY = "personal_address";
const CONFIRMED_KEY = "personal_address_confirmed_at";

export function parsePersonalAddressMetadata(metadata: Record<string, unknown>): PersonalAddressRecord {
  const raw = metadata[META_KEY];
  const confirmed =
    typeof metadata[CONFIRMED_KEY] === "string" ? (metadata[CONFIRMED_KEY] as string).trim() || null : null;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { street: "", postalCode: "", city: "", country: "", confirmedAt: confirmed };
  }
  const o = raw as Record<string, unknown>;
  return {
    street: typeof o.street === "string" ? o.street.trim() : "",
    postalCode: typeof o.postalCode === "string" ? o.postalCode.trim() : "",
    city: typeof o.city === "string" ? o.city.trim() : "",
    country: typeof o.country === "string" ? o.country.trim().toUpperCase() : "",
    confirmedAt: confirmed,
  };
}

export function formatPersonalAddressLines(addr: PersonalAddressDraft): string | null {
  const street = addr.street.trim();
  const postal = addr.postalCode.trim();
  const city = addr.city.trim();
  const country = addr.country.trim().toUpperCase();
  const line2 = [postal, city].filter(Boolean).join(" ");
  const parts = [street, line2, country].filter(Boolean);
  return parts.length > 0 ? parts.join("\n") : null;
}

export function isPersonalAddressComplete(addr: PersonalAddressDraft): boolean {
  return (
    addr.street.trim().length >= 2 &&
    addr.postalCode.trim().length >= 2 &&
    addr.city.trim().length >= 2 &&
    /^[A-Z]{2}$/.test(addr.country.trim().toUpperCase())
  );
}

export function personalAddressMetadataPatch(
  addr: PersonalAddressDraft,
  confirmComplete: boolean,
): Record<string, unknown> {
  const normalized: PersonalAddressDraft = {
    street: addr.street.trim(),
    postalCode: addr.postalCode.trim(),
    city: addr.city.trim(),
    country: addr.country.trim().toUpperCase(),
  };
  const patch: Record<string, unknown> = {
    [META_KEY]: normalized,
  };
  if (confirmComplete && isPersonalAddressComplete(normalized)) {
    patch[CONFIRMED_KEY] = new Date().toISOString();
  } else if (!confirmComplete) {
    patch[CONFIRMED_KEY] = null;
  }
  return patch;
}
