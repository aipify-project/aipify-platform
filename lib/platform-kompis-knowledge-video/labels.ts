import type {
  KompisKnowledgeVideoSource,
  KompisKnowledgeVideoStatus,
} from "./types";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";

type Locale = "en" | "no" | "sv" | "da" | "pl" | "uk";

const STATUS_LABELS: Record<KompisKnowledgeVideoStatus, Record<Locale, string>> = {
  draft: {
    en: "Draft",
    no: "Utkast",
    sv: "Utkast",
    da: "Kladde",
    pl: "Szkic",
    uk: "Чернетка",
  },
  preview: {
    en: "Preview",
    no: "Forhåndsvisning",
    sv: "Förhandsvisning",
    da: "Forhåndsvisning",
    pl: "Podgląd",
    uk: "Перегляд",
  },
  published_internal: {
    en: "Published (internal)",
    no: "Publisert (internt)",
    sv: "Publicerad (internt)",
    da: "Publiceret (internt)",
    pl: "Opublikowano (wewnętrznie)",
    uk: "Опубліковано (внутрішньо)",
  },
  published_public: {
    en: "Published (public)",
    no: "Publisert (offentlig)",
    sv: "Publicerad (offentligt)",
    da: "Publiceret (offentligt)",
    pl: "Opublikowano (publicznie)",
    uk: "Опубліковано (публічно)",
  },
  archived: {
    en: "Archived",
    no: "Arkivert",
    sv: "Arkiverad",
    da: "Arkiveret",
    pl: "Zarchiwizowano",
    uk: "Архівовано",
  },
  rejected: {
    en: "Rejected",
    no: "Avvist",
    sv: "Avvisad",
    da: "Afvist",
    pl: "Odrzucono",
    uk: "Відхилено",
  },
};

const SOURCE_LABELS: Record<KompisKnowledgeVideoSource, Record<Locale, string>> = {
  youtube_id: {
    en: "YouTube ID",
    no: "YouTube-ID",
    sv: "YouTube-ID",
    da: "YouTube-ID",
    pl: "ID YouTube",
    uk: "ID YouTube",
  },
  upload_mp4: {
    en: "MP4 upload",
    no: "MP4-opplasting",
    sv: "MP4-uppladdning",
    da: "MP4-upload",
    pl: "Przesyłanie MP4",
    uk: "Завантаження MP4",
  },
};

function resolveLocale(locale: string | undefined): Locale {
  if (locale === "no" || locale === "sv" || locale === "da" || locale === "pl" || locale === "uk") {
    return locale;
  }
  return "en";
}

export function labelKompisKnowledgeVideoStatus(
  status: KompisKnowledgeVideoStatus,
  locale?: string,
): string {
  return STATUS_LABELS[status][resolveLocale(locale)];
}

export function labelKompisKnowledgeVideoSource(
  source: KompisKnowledgeVideoSource,
  locale?: string,
): string {
  return SOURCE_LABELS[source][resolveLocale(locale)];
}

/** Prefer i18n `platform.platformKompis.audiences.*` in UI; this is a safe fallback. */
export function labelKompisKnowledgeVideoAudienceFallback(
  audience: PlatformKompisAudience,
  locale?: string,
): string {
  const loc = resolveLocale(locale);
  const map: Record<PlatformKompisAudience, Record<Locale, string>> = {
    public_aipify: {
      en: "Public (Aipify)",
      no: "Offentlig (Aipify)",
      sv: "Offentlig (Aipify)",
      da: "Offentlig (Aipify)",
      pl: "Publiczne (Aipify)",
      uk: "Публічне (Aipify)",
    },
    platform_admin: {
      en: "Platform",
      no: "Plattform",
      sv: "Plattform",
      da: "Platform",
      pl: "Platforma",
      uk: "Платформа",
    },
    app_customer: {
      en: "APP customer",
      no: "APP-kunde",
      sv: "APP-kund",
      da: "APP-kunde",
      pl: "Klient APP",
      uk: "Клієнт APP",
    },
    growth_partner: {
      en: "Growth Partner",
      no: "Growth Partner",
      sv: "Growth Partner",
      da: "Growth Partner",
      pl: "Growth Partner",
      uk: "Growth Partner",
    },
    merchant_sales_partner: {
      en: "Merchant sales partner",
      no: "Merchant-salgspartner",
      sv: "Merchant-försäljningspartner",
      da: "Merchant-salgspartner",
      pl: "Partner sprzedaży merchant",
      uk: "Партнер продажу merchant",
    },
    platform_support: {
      en: "Support",
      no: "Support",
      sv: "Support",
      da: "Support",
      pl: "Wsparcie",
      uk: "Підтримка",
    },
  };
  return map[audience][loc];
}
