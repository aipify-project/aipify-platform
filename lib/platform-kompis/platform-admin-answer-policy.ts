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

  if (/[ąćęłńóśźż]/i.test(text) || /\b(jak|gdzie|proszę|użytkownik|instalacja)\b/i.test(text)) {
    return "pl";
  }
  if (/[іїєґ]/i.test(text) || /\b(як|де|будь ласка|встанов)\b/i.test(text)) {
    return "uk";
  }
  if (
    /\b(hur|hanterar|jag|roller|installation|installerar|öppna|vägledning)\b/i.test(text) ||
    /[äöå]/i.test(text)
  ) {
    // Swedish vs Norwegian/Danish: prefer sv on strong Swedish cues.
    if (/\b(hur|hanterar|jag|vägledning|öppna|roller)\b/i.test(text)) return "sv";
  }
  if (/\b(hvordan|installerer|jeg|roller|åpne|veiledning)\b/i.test(text)) return "no";
  if (/\b(hvordan|installerer|jeg|roller|åbne|vejledning)\b/i.test(text)) return "da";
  if (/\b(how|install|team|roles|open|where)\b/i.test(text)) return "en";

  return null;
}

/**
 * Platform answer locale: selected workspace UI locale is authoritative.
 * Explicit request still wins; message-language detection must not override UI locale
 * (prevents mixed-language answers when the operator asks in another language).
 */
export function resolvePlatformAdminAnswerLocale(input: {
  requestedLocale?: string | null;
  message: string;
  uiLocale: string;
}): PlatformAdminAnswerLocale {
  if (input.requestedLocale && isCoreLocale(input.requestedLocale)) {
    return input.requestedLocale;
  }
  if (isCoreLocale(input.uiLocale)) return input.uiLocale;
  const detected = detectPlatformAdminMessageLocale(input.message);
  if (detected) return detected;
  return "en";
}

export type PlatformAdminGuidanceIntent =
  | "team_roles"
  | "install_aipify"
  | "customer_agreements_licenses"
  | null;

export function detectPlatformAdminGuidanceIntent(message: string): PlatformAdminGuidanceIntent {
  const q = message.toLowerCase();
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
      "Live customer agreements are listed under Sales and finance → Customer agreements — open that panel for the authorized inventory. I do not invent agreement rows in chat.\n\nTo manage licenses, go to Modules → License registry.",
    sourceLabel: "Customer agreements",
    href: "/platform/subscriptions",
  },
  no: {
    answer:
      "Aktive kundeavtaler ligger under Salg og økonomi → Kundeavtaler — åpne den flaten for den autoriserte oversikten. Jeg lager ikke avtalerader i chatten.\n\nFor å administrere lisenser, gå til Moduler → Lisensregister.",
    sourceLabel: "Kundeavtaler",
    href: "/platform/subscriptions",
  },
  sv: {
    answer:
      "Aktuella kundavtal finns under Försäljning och ekonomi → Kundavtal — öppna den ytan för den behöriga översikten. Jag hittar inte på avtalsrader i chatten.\n\nFör att hantera licenser, gå till Moduler → Licensregister.",
    sourceLabel: "Kundavtal",
    href: "/platform/subscriptions",
  },
  da: {
    answer:
      "Aktive kundeaftaler findes under Salg og økonomi → Kundeaftaler — åbn den flade for den autoriserede oversigt. Jeg opfinder ikke aftalerækker i chatten.\n\nFor at administrere licenser, gå til Moduler → Licensregister.",
    sourceLabel: "Kundeaftaler",
    href: "/platform/subscriptions",
  },
  pl: {
    answer:
      "Aktualne umowy klientów są w Sprzedaż i finanse → Umowy klientów — otwórz ten panel, aby zobaczyć autoryzowany wykaz. Nie wymyślam wierszy umów na czacie.\n\nAby zarządzać licencjami, przejdź do Moduły → Rejestr licencji.",
    sourceLabel: "Umowy klientów",
    href: "/platform/subscriptions",
  },
  uk: {
    answer:
      "Актуальні угоди клієнтів — у Продажі та фінанси → Угоди клієнтів. Відкрийте цю панель для авторизованого переліку; я не вигадую рядки угод у чаті.\n\nЩоб керувати ліцензіями, перейдіть до Модулі → Реєстр ліцензій.",
    sourceLabel: "Угоди клієнтів",
    href: "/platform/subscriptions",
  },
  es: {
    answer:
      "Los acuerdos de clientes en vivo están en Ventas y finanzas → Acuerdos de clientes — abre ese panel para el inventario autorizado. No invento filas de acuerdos en el chat.\n\nPara gestionar licencias, ve a Módulos → Registro de licencias.",
    sourceLabel: "Acuerdos de clientes",
    href: "/platform/subscriptions",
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
      return `Aktive kundeavtaler ligger under ${salesFinance} → ${agreements} — åpne den flaten for den autoriserte oversikten. Jeg lager ikke avtalerader i chatten.\n\nFor å administrere lisenser, gå til ${modules} → ${licenses}.`;
    case "sv":
      return `Aktuella kundavtal finns under ${salesFinance} → ${agreements} — öppna den ytan för den behöriga översikten. Jag hittar inte på avtalsrader i chatten.\n\nFör att hantera licenser, gå till ${modules} → ${licenses}.`;
    case "da":
      return `Aktive kundeaftaler findes under ${salesFinance} → ${agreements} — åbn den flade for den autoriserede oversigt. Jeg opfinder ikke aftalerækker i chatten.\n\nFor at administrere licenser, gå til ${modules} → ${licenses}.`;
    case "pl":
      return `Aktualne umowy klientów są w ${salesFinance} → ${agreements} — otwórz ten panel, aby zobaczyć autoryzowany wykaz. Nie wymyślam wierszy umów na czacie.\n\nAby zarządzać licencjami, przejdź do ${modules} → ${licenses}.`;
    case "uk":
      return `Актуальні угоди клієнтів — у ${salesFinance} → ${agreements}. Відкрийте цю панель для авторизованого переліку; я не вигадую рядки угод у чаті.\n\nЩоб керувати ліцензіями, перейдіть до ${modules} → ${licenses}.`;
    case "es":
      return `Los acuerdos de clientes en vivo están en ${salesFinance} → ${agreements} — abre ese panel para el inventario autorizado. No invento filas de acuerdos en el chat.\n\nPara gestionar licencias, ve a ${modules} → ${licenses}.`;
    default:
      return `Live customer agreements are listed under ${salesFinance} → ${agreements} — open that panel for the authorized inventory. I do not invent agreement rows in chat.\n\nTo manage licenses, go to ${modules} → ${licenses}.`;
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
    salesFinance: string;
    agreements: string;
    modules: string;
    licenses: string;
  };
}): {
  answer: string;
  sources: Array<{ id: string; label: string; kind: string; href?: string }>;
  actionKeys: string[];
} {
  if (input.intent === "customer_agreements_licenses") {
    const copy = copyForLocale(AGREEMENTS_LICENSES_COPY, input.answerLocale);
    const labels = input.menuLabels;
    const answer = labels
      ? formatAgreementsLicensesAnswer(input.answerLocale, labels)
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
