/**
 * Platform Admin Kompis answer policy — Platform/support workspaces only.
 * Must never be applied to APP / Growth Partner / Sales Partner / public asks.
 */

import { kompisFamilyName } from "@/lib/brand/kompis-buddy-display";
import { CORE_LOCALES, type CoreLocale, isCoreLocale } from "@/lib/i18n/config";

export type PlatformAdminAnswerLocale = CoreLocale;

const PLATFORM_ONLY_WORKSPACES = new Set(["platform", "support"]);

export function isPlatformAdminKompisWorkspace(workspace: string): boolean {
  return PLATFORM_ONLY_WORKSPACES.has(workspace);
}

/** Lightweight message-language detection for Platform answer preference. */
export function detectPlatformAdminMessageLocale(message: string): CoreLocale | null {
  const text = message.trim();
  if (!text) return null;

  if (
    /[ąćęłńóśźż]/i.test(text) ||
    /\b(jak|gdzie|proszę|użytkownik|instalacja|prowizj\w*)\b/i.test(text)
  ) {
    return "pl";
  }
  if (/[іїєґ]/i.test(text) || /\b(як|де|будь ласка|встанов|комісі\w*)\b/i.test(text)) {
    return "uk";
  }
  if (
    /\b(hur|hanterar|jag|vägledning|öppna|provision|provisionsats)\b/i.test(text) &&
    !/\b(hvor|jeg|provisjon|åpne|legger)\b/i.test(text)
  ) {
    return "sv";
  }
  if (
    /\b(hvor|hvordan|jeg|roller|åpne|veiledning|provisjon|legger|legge|inn)\b/i.test(text) ||
    (/[æøå]/i.test(text) && !/\b(hur|vägledning|öppna)\b/i.test(text))
  ) {
    // Danish cue: åbne / vejledning without Norwegian-only forms.
    if (/\b(åbne|vejledning|aftaler)\b/i.test(text) && !/\b(provisjon|åpne|kundeavtal)\b/i.test(text)) {
      return "da";
    }
    return "no";
  }
  if (/\b(hvordan|installerer|jeg|roller|åbne|vejledning)\b/i.test(text)) return "da";
  if (/\b(how|install|team|roles|open|where|commission)\b/i.test(text)) return "en";

  return null;
}

/**
 * Platform answer locale: respond in the language of the user's question.
 * Explicit requestedLocale still wins; UI locale is fallback when detection is inconclusive.
 * Conversation language may change turn-to-turn — each message is evaluated independently.
 */
export function resolvePlatformAdminAnswerLocale(input: {
  requestedLocale?: string | null;
  message: string;
  uiLocale: string;
}): PlatformAdminAnswerLocale {
  if (input.requestedLocale && isCoreLocale(input.requestedLocale)) {
    return input.requestedLocale;
  }
  const detected = detectPlatformAdminMessageLocale(input.message);
  if (detected) return detected;
  if (isCoreLocale(input.uiLocale)) return input.uiLocale;
  return "en";
}

export type PlatformAdminGuidanceIntent =
  | "team_roles"
  | "install_aipify"
  | "customer_agreements_licenses"
  | "seller_commission_rates"
  | null;

export function detectPlatformAdminGuidanceIntent(message: string): PlatformAdminGuidanceIntent {
  const q = message.toLowerCase();
  if (
    /\b(provisjon|provisjonssats\w*|commission\s*rates?|set\s+commission|provision\w*|prowizj\w*|комісі\w*)\b/i.test(
      q,
    ) ||
    /\b(legger?|legge|ange|sätt|set|inn)\b.+\b(provisjon|commission|provision)\b/i.test(q) ||
    /\b(where|hvor|gdzie|де|var|dónde).+\b(provisjon|commission|provision)\b/i.test(q)
  ) {
    return "seller_commission_rates";
  }
  if (
    /\b(agreements?|abonnement|kundeavtal\w*|customer agreements?|subscriptions?)\b/i.test(q) &&
    /\b(licenses?|lisens\w*|registry|register)\b/i.test(q)
  ) {
    return "customer_agreements_licenses";
  }
  // Inventory-style: "which agreements do we have with our customers?"
  if (
    /\b(hvilke|which|what|vilka|hvilke|jakie|які|qué)\b.+\b(avtal\w*|agreements?|abonnement|subscriptions?|kundeavtal\w*)\b/i.test(
      q,
    ) &&
    /\b(kunde\w*|customer\w*|klient\w*|client\w*|tenant\w*)\b/i.test(q)
  ) {
    return "customer_agreements_licenses";
  }
  if (
    /\b(where|hvor|gdzie|де|var|dónde)\b.+\b(agreements?|licenses?|lisens\w*|kundeavtal\w*|abonnement)\b/i.test(
      q,
    ) ||
    /\b(open|åpner?|öppna|åbne|otworzyć|відкрити|abrir).+\b(agreements?|licenses?|lisens\w*|kundeavtal\w*)\b/i.test(
      q,
    )
  ) {
    return "customer_agreements_licenses";
  }
  if (
    /\b(team\s*rolls?|teamrollers?|team\s*roles?|brukerrolls?|user\s*roles?|role\s*access|roller|roles)\b/i.test(
      q,
    ) ||
    /\b(hanterar|håndterer|manage).{0,40}\b(roll|role)/i.test(q)
  ) {
    return "team_roles";
  }
  if (
    /\b(install|installer|installerer|installerar|installation|installere)\b/i.test(q) &&
    /\b(aipify|kompis|buddy|platform)\b/i.test(q)
  ) {
    return "install_aipify";
  }
  if (/hvordan installerer jeg aipify/i.test(q) || /how (do i|to) install aipify/i.test(q)) {
    return "install_aipify";
  }
  return null;
}

type GuidanceCopy = {
  answer: string;
  sourceLabel: string;
  href: string;
};

const TEAM_ROLES_COPY: Record<string, GuidanceCopy> = {
  en: {
    answer:
      "On Platform Admin, operator role access is managed under Control and governance → Role access (`/platform/governance/role-access`). Customer organization team roles are managed inside each customer's APP under Settings → Team — not as APP Companion navigation. I can only guide authorized Platform routes here.",
    sourceLabel: "Platform role access",
    href: "/platform/governance/role-access",
  },
  no: {
    answer:
      "I Plattformadmin styres operatorroller under Kontroll og styring → Rolletilgang (`/platform/governance/role-access`). Kundens teamroller styres i kundens APP under Innstillinger → Team — ikke via APP Companion-navigasjon. Her veileder jeg kun autoriserte Plattform-ruter.",
    sourceLabel: "Plattform rolletilgang",
    href: "/platform/governance/role-access",
  },
  sv: {
    answer:
      "I Plattformsadmin hanteras operatorroller under Kontroll och styrning → Rollbehörighet (`/platform/governance/role-access`). Kundorganisationens teamroller hanteras i kundens APP under Inställningar → Team — inte via APP Companion-navigering. Här vägleder jag endast behöriga Plattforms-rutter.",
    sourceLabel: "Plattforms rollbehörighet",
    href: "/platform/governance/role-access",
  },
  da: {
    answer:
      "I Platformadmin styres operatorroller under Kontrol og styring → Rolleadgang (`/platform/governance/role-access`). Kundens teamroller styres i kundens APP under Indstillinger → Team — ikke via APP Companion-navigation. Her vejleder jeg kun autoriserede Platform-ruter.",
    sourceLabel: "Platform rolleadgang",
    href: "/platform/governance/role-access",
  },
  pl: {
    answer:
      "W Platform Admin dostęp ról operatora jest zarządzany w Kontrola i ład → Dostęp ról (`/platform/governance/role-access`). Role zespołu klienta są w APP klienta: Ustawienia → Zespół — nie przez nawigację APP Companion. Tutaj wskazuję tylko autoryzowane trasy Platformy.",
    sourceLabel: "Dostęp ról Platformy",
    href: "/platform/governance/role-access",
  },
  uk: {
    answer:
      "У Platform Admin доступ ролей оператора керується в Контроль і врядування → Доступ ролей (`/platform/governance/role-access`). Ролі команди клієнта — в APP клієнта: Налаштування → Команда, не через навігацію APP Companion. Тут я вказую лише авторизовані маршрути Platform.",
    sourceLabel: "Доступ ролей Platform",
    href: "/platform/governance/role-access",
  },
};

const AGREEMENTS_LICENSES_COPY: Record<string, GuidanceCopy> = {
  en: {
    answer:
      "Customer agreements are under Sales and finance → Customer agreements — open that panel for the live inventory.\n\nLicenses are managed under Modules → License registry.",
    sourceLabel: "Customer agreements",
    href: "/platform/subscriptions",
  },
  no: {
    answer:
      "Kundeavtaler finner du under Salg og økonomi → Kundeavtaler — åpne den flaten for den aktive oversikten.\n\nLisenser administreres under Moduler → Lisensregister.",
    sourceLabel: "Kundeavtaler",
    href: "/platform/subscriptions",
  },
  sv: {
    answer:
      "Kundavtal finns under Försäljning och ekonomi → Kundavtal — öppna den ytan för den aktuella översikten.\n\nLicenser hanteras under Moduler → Licensregister.",
    sourceLabel: "Kundavtal",
    href: "/platform/subscriptions",
  },
  da: {
    answer:
      "Kundeaftaler findes under Salg og økonomi → Kundeaftaler — åbn den flade for den aktive oversigt.\n\nLicenser administreres under Moduler → Licensregister.",
    sourceLabel: "Kundeaftaler",
    href: "/platform/subscriptions",
  },
  pl: {
    answer:
      "Umowy klientów są w Sprzedaż i finanse → Umowy klientów — otwórz ten panel, aby zobaczyć aktualny wykaz.\n\nLicencje zarządzasz w Moduły → Rejestr licencji.",
    sourceLabel: "Umowy klientów",
    href: "/platform/subscriptions",
  },
  uk: {
    answer:
      "Угоди клієнтів — у Продажі та фінанси → Угоди клієнтів. Відкрийте цю панель для актуального переліку.\n\nЛіцензіями керуйте в Модулі → Реєстр ліцензій.",
    sourceLabel: "Угоди клієнтів",
    href: "/platform/subscriptions",
  },
  es: {
    answer:
      "Los acuerdos de clientes están en Ventas y finanzas → Acuerdos de clientes — abre ese panel para el inventario en vivo.\n\nLas licencias se gestionan en Módulos → Registro de licencias.",
    sourceLabel: "Acuerdos de clientes",
    href: "/platform/subscriptions",
  },
};

const COMMISSION_RATES_COPY: Record<string, GuidanceCopy> = {
  en: {
    answer:
      "Seller commission rates are configured under Sellers → Commission rates (`/platform/sellers/commission-rates`). Open that Platform panel to enter and maintain rates. Commission payout status is under Sellers → Commissions.",
    sourceLabel: "Commission rates",
    href: "/platform/sellers/commission-rates",
  },
  no: {
    answer:
      "Provisjonssatser for selgere konfigureres under Selgere → Provisjonssatser (`/platform/sellers/commission-rates`). Åpne den Plattform-flaten for å legge inn og vedlikeholde satser. Provisjonsstatus og utbetalinger ligger under Selgere → Provisjoner.",
    sourceLabel: "Provisjonssatser",
    href: "/platform/sellers/commission-rates",
  },
  sv: {
    answer:
      "Säljarprovisions satser konfigureras under Säljare → Provisionssatser (`/platform/sellers/commission-rates`). Öppna den Plattformsytan för att ange och underhålla satser. Provisionsstatus finns under Säljare → Provisioner.",
    sourceLabel: "Provisionssatser",
    href: "/platform/sellers/commission-rates",
  },
  da: {
    answer:
      "Provisionsatser for sælgere konfigureres under Sælgere → Provisionsatser (`/platform/sellers/commission-rates`). Åbn den Platform-flade for at indtaste og vedligeholde satser. Provisionsstatus findes under Sælgere → Provisioner.",
    sourceLabel: "Provisionsatser",
    href: "/platform/sellers/commission-rates",
  },
  pl: {
    answer:
      "Stawki prowizji sprzedawców konfigurujesz w Sprzedawcy → Stawki prowizji (`/platform/sellers/commission-rates`). Otwórz ten panel Platformy, aby wprowadzić i utrzymywać stawki. Status prowizji jest w Sprzedawcy → Prowizje.",
    sourceLabel: "Stawki prowizji",
    href: "/platform/sellers/commission-rates",
  },
  uk: {
    answer:
      "Ставки комісії продавців налаштовуються в Продавці → Ставки комісії (`/platform/sellers/commission-rates`). Відкрийте цю панель Platform, щоб ввести й підтримувати ставки. Статус комісій — у Продавці → Комісії.",
    sourceLabel: "Ставки комісії",
    href: "/platform/sellers/commission-rates",
  },
  es: {
    answer:
      "Las tasas de comisión de vendedores se configuran en Vendedores → Tasas de comisión (`/platform/sellers/commission-rates`). Abre ese panel de Platform para introducir y mantener tasas. El estado de comisiones está en Vendedores → Comisiones.",
    sourceLabel: "Tasas de comisión",
    href: "/platform/sellers/commission-rates",
  },
};

const INSTALL_COPY: Record<string, GuidanceCopy> = {
  en: {
    answer:
      "For Platform operators, customer installations are overseen at Installations (`/platform/installations`) and Install Engine (`/platform/install-engine`). This is not a visitor install of public Website Kompis. Use those authorized Platform routes to review installation status — do not publish draft FAQ knowledge from this chat.",
    sourceLabel: "Platform installations",
    href: "/platform/installations",
  },
  no: {
    answer:
      "For Plattform-operatorer overvåkes kundeinstallasjoner under Installasjoner (`/platform/installations`) og Install Engine (`/platform/install-engine`). Dette er ikke en publikum-installasjon av Website Kompis. Bruk disse autoriserte Plattform-rutene for status — ikke publiser utkast-FAQ fra denne chatten.",
    sourceLabel: "Plattform installasjoner",
    href: "/platform/installations",
  },
  sv: {
    answer:
      "För Plattformsoperatorer övervakas kundinstallationer under Installationer (`/platform/installations`) och Install Engine (`/platform/install-engine`). Detta är inte en publik installation av Website Kompis. Använd dessa behöriga Plattforms-rutter för status — publicera inte utkast-FAQ från den här chatten.",
    sourceLabel: "Plattforms installationer",
    href: "/platform/installations",
  },
  da: {
    answer:
      "For Platform-operatorer overvåges kundeinstallationer under Installationer (`/platform/installations`) og Install Engine (`/platform/install-engine`). Dette er ikke en offentlig installation af Website Kompis. Brug disse autoriserede Platform-ruter til status — publicér ikke kladde-FAQ fra denne chat.",
    sourceLabel: "Platform installationer",
    href: "/platform/installations",
  },
  pl: {
    answer:
      "Dla operatorów Platform instalacje klientów są nadzorowane w Instalacje (`/platform/installations`) oraz Install Engine (`/platform/install-engine`). To nie jest publiczna instalacja Website Kompis. Użyj tych autoryzowanych tras Platformy — nie publikuj szkiców FAQ z tego czatu.",
    sourceLabel: "Instalacje Platformy",
    href: "/platform/installations",
  },
  uk: {
    answer:
      "Для операторів Platform встановлення клієнтів контролюються в Встановлення (`/platform/installations`) та Install Engine (`/platform/install-engine`). Це не публічне встановлення Website Kompis. Використовуйте ці авторизовані маршрути — не публікуйте чернетки FAQ з цього чату.",
    sourceLabel: "Встановлення Platform",
    href: "/platform/installations",
  },
};

function formatAgreementsLicensesAnswer(
  locale: string,
  labels: {
    salesFinance: string;
    agreements: string;
    modules: string;
    licenses: string;
  },
): string {
  const { salesFinance, agreements, modules, licenses } = labels;
  switch (locale) {
    case "no":
      return `Kundeavtaler finner du under ${salesFinance} → ${agreements} — åpne den flaten for den aktive oversikten.\n\nLisenser administreres under ${modules} → ${licenses}.`;
    case "sv":
      return `Kundavtal finns under ${salesFinance} → ${agreements} — öppna den ytan för den aktuella översikten.\n\nLicenser hanteras under ${modules} → ${licenses}.`;
    case "da":
      return `Kundeaftaler findes under ${salesFinance} → ${agreements} — åbn den flade for den aktive oversigt.\n\nLicenser administreres under ${modules} → ${licenses}.`;
    case "pl":
      return `Umowy klientów są w ${salesFinance} → ${agreements} — otwórz ten panel, aby zobaczyć aktualny wykaz.\n\nLicencje zarządzasz w ${modules} → ${licenses}.`;
    case "uk":
      return `Угоди клієнтів — у ${salesFinance} → ${agreements}. Відкрийте цю панель для актуального переліку.\n\nЛіцензіями керуйте в ${modules} → ${licenses}.`;
    case "es":
      return `Los acuerdos de clientes están en ${salesFinance} → ${agreements} — abre ese panel para el inventario en vivo.\n\nLas licencias se gestionan en ${modules} → ${licenses}.`;
    default:
      return `Customer agreements are under ${salesFinance} → ${agreements} — open that panel for the live inventory.\n\nLicenses are managed under ${modules} → ${licenses}.`;
  }
}

function formatCommissionRatesAnswer(
  locale: string,
  labels?: { sellers: string; commissionRates: string; commissions: string },
): string {
  const sellers = labels?.sellers ?? "Sellers";
  const rates = labels?.commissionRates ?? "Commission rates";
  const commissions = labels?.commissions ?? "Commissions";
  switch (locale) {
    case "no":
      return `Provisjonssatser konfigureres under ${sellers} → ${rates} (\`/platform/sellers/commission-rates\`). Åpne den flaten for å legge inn og vedlikeholde satser. Provisjonsstatus ligger under ${sellers} → ${commissions}.`;
    case "sv":
      return `Provisionssatser konfigureras under ${sellers} → ${rates} (\`/platform/sellers/commission-rates\`). Öppna den ytan för att ange och underhålla satser. Provisionsstatus finns under ${sellers} → ${commissions}.`;
    case "da":
      return `Provisionsatser konfigureres under ${sellers} → ${rates} (\`/platform/sellers/commission-rates\`). Åbn den flade for at indtaste og vedligeholde satser. Provisionsstatus findes under ${sellers} → ${commissions}.`;
    case "pl":
      return `Stawki prowizji konfigurujesz w ${sellers} → ${rates} (\`/platform/sellers/commission-rates\`). Otwórz ten panel, aby wprowadzić i utrzymywać stawki. Status prowizji jest w ${sellers} → ${commissions}.`;
    case "uk":
      return `Ставки комісії налаштовуються в ${sellers} → ${rates} (\`/platform/sellers/commission-rates\`). Відкрийте цю панель, щоб ввести й підтримувати ставки. Статус комісій — у ${sellers} → ${commissions}.`;
    case "es":
      return `Las tasas de comisión se configuran en ${sellers} → ${rates} (\`/platform/sellers/commission-rates\`). Abre ese panel para introducir y mantener tasas. El estado de comisiones está en ${sellers} → ${commissions}.`;
    default:
      return `Seller commission rates are configured under ${sellers} → ${rates} (\`/platform/sellers/commission-rates\`). Open that panel to enter and maintain rates. Commission payout status is under ${sellers} → ${commissions}.`;
  }
}

function copyForLocale(
  table: Record<string, GuidanceCopy>,
  locale: string,
): GuidanceCopy {
  if (isCoreLocale(locale) && locale in table) return table[locale]!;
  if ((CORE_LOCALES as readonly string[]).includes(locale) && locale in table) {
    return table[locale]!;
  }
  return table.en!;
}

export function buildPlatformAdminGuidanceAnswer(input: {
  intent: Exclude<PlatformAdminGuidanceIntent, null>;
  answerLocale: string;
  /** Optional localized menu labels — when provided, replace English defaults. */
  menuLabels?: {
    salesFinance?: string;
    agreements?: string;
    modules?: string;
    licenses?: string;
    sellers?: string;
    commissionRates?: string;
    commissions?: string;
  };
}): {
  answer: string;
  sources: Array<{ id: string; label: string; kind: string; href?: string }>;
  actionKeys: string[];
} {
  if (input.intent === "customer_agreements_licenses") {
    const copy = copyForLocale(AGREEMENTS_LICENSES_COPY, input.answerLocale);
    const labels = input.menuLabels;
    const answer =
      labels?.salesFinance && labels.agreements && labels.modules && labels.licenses
        ? formatAgreementsLicensesAnswer(input.answerLocale, {
            salesFinance: labels.salesFinance,
            agreements: labels.agreements,
            modules: labels.modules,
            licenses: labels.licenses,
          })
        : copy.answer;
    return {
      answer,
      sources: [
        {
          id: "/platform/subscriptions",
          label: labels?.agreements ?? copy.sourceLabel,
          kind: "platform_route",
          href: "/platform/subscriptions",
        },
        {
          id: "/platform/licenses",
          label: labels?.licenses ?? "License registry",
          kind: "platform_route",
          href: "/platform/licenses",
        },
      ],
      actionKeys: ["platform.subscriptions", "platform.licenses"],
    };
  }

  if (input.intent === "seller_commission_rates") {
    const copy = copyForLocale(COMMISSION_RATES_COPY, input.answerLocale);
    const labels = input.menuLabels;
    const answer = formatCommissionRatesAnswer(input.answerLocale, {
      sellers: labels?.sellers ?? "Sellers",
      commissionRates: labels?.commissionRates ?? copy.sourceLabel,
      commissions: labels?.commissions ?? "Commissions",
    });
    return {
      answer,
      sources: [
        {
          id: "/platform/sellers/commission-rates",
          label: labels?.commissionRates ?? copy.sourceLabel,
          kind: "platform_route",
          href: "/platform/sellers/commission-rates",
        },
        {
          id: "/platform/sellers/commissions",
          label: labels?.commissions ?? "Commissions",
          kind: "platform_route",
          href: "/platform/sellers/commissions",
        },
      ],
      actionKeys: ["platform.sellersCommissionRates", "platform.commissions"],
    };
  }

  const copy =
    input.intent === "team_roles"
      ? copyForLocale(TEAM_ROLES_COPY, input.answerLocale)
      : copyForLocale(INSTALL_COPY, input.answerLocale);
  return {
    answer: copy.answer,
    sources: [
      {
        id: copy.href,
        label: copy.sourceLabel,
        kind: "platform_route",
        href: copy.href,
      },
    ],
    actionKeys:
      input.intent === "team_roles"
        ? ["platform.superRoleAccess"]
        : ["platform.installations", "platform.installEngine"],
  };
}

/** Detect APP-portal / customer-shell copy that must not answer Platform questions. */
export function looksLikeAppPortalGuidance(answer: string): boolean {
  const text = answer.trim();
  if (!text) return false;
  return (
    /\bOpen Billing\b|\bOpen Subscription\b|\{planLabel\}|\{planKey\}/i.test(text) ||
    /\bAPP portal\b|\bAPP-portalen\b|\bcustomer APP\b|\b\/app\/(billing|subscription|license)\b/i.test(
      text,
    ) ||
    /\bAipify Companion from the Intelligence section\b/i.test(text) ||
    /\bin your (customer )?APP\b/i.test(text) ||
    /\bBusiness Packs\b/i.test(text) ||
    /\bi APP-portalen\b|\bi kundens APP\b|\bi din APP\b/i.test(text) ||
    /\bteamstyring, fakturering, sikkerhet og integrasjoner\b/i.test(text)
  );
}

/** Detect Platform Admin operator copy that must not answer customer APP questions. */
export function looksLikePlatformAdminGuidance(answer: string): boolean {
  const text = answer.trim();
  if (!text) return false;
  return (
    /\/platform\/(sellers|subscriptions|governance|customers|installations|impact|updates)\b/i.test(
      text,
    ) ||
    /\bPlatform Admin\b|\bPlattformadmin\b|\bPlattformsadmin\b|\bPlatformadmin\b/i.test(text) ||
    /\bSelgere\s*→\s*Provisjonssatser\b|\bSellers\s*→\s*Commission rates\b/i.test(text) ||
    /\bControl and governance\b|\bKontroll og styring\b|\bKundeavtaler\b/i.test(text) ||
    /\boperator role access\b|\boperatorroller\b/i.test(text)
  );
}

/**
 * Rewrite obsolete APP Companion / Intelligence menu language for Platform answers only.
 * Does not mutate shared customerApp corpora.
 */
export function adaptPlatformAdminAnswerTerminology(
  answer: string,
  locale: string,
): string {
  if (!answer.trim()) return answer;
  const name = kompisFamilyName(locale);
  return answer
    .replace(/Åpne Aipify Companion fra Intelligence-seksjonen/gi, `Åpne ${name} i Plattform-hodet`)
    .replace(/Öppna Aipify Companion från Intelligence-sektionen/gi, `Öppna ${name} i Plattformshuvudet`)
    .replace(/Open Aipify Companion from the Intelligence section/gi, `Open ${name} from the Platform header`)
    .replace(/Intelligence\s*→\s*Aipify Companion/gi, `Platform header → ${name}`)
    .replace(/Intelligence-seksjonen/gi, "Plattform-navigasjonen")
    .replace(/Intelligence-sektionen/gi, "Plattformsnavigeringen")
    .replace(/Intelligence section/gi, "Platform navigation")
    .replace(/\bAipify Companion\b/g, name)
    .replace(/\bIntelligence\s*→/gi, "Platform →");
}
