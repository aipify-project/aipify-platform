/**
 * Public Aipify Seller (Growth Partner) application confirmation mail.
 * Reuses the existing Resend transport from Certified Sales Partner onboarding —
 * no parallel email engine.
 */
import {
  sendCspOnboardingEmail,
  isCspOnboardingEmailConfigured,
  checkCspOnboardingEmailRateLimit,
  type CspOnboardingEmailOutcome,
} from "@/lib/certified-sales-partner/onboarding-email";
import {
  resolveSellerAdminNotifyRecipients,
  type SellerAdminNotifyProgramKind,
} from "./admin-notify-settings";
import {
  isSuccessfulAdminNotification,
  recordSellerEmailDeliveryEvent,
  type SellerEmailDeliveryEvent,
} from "./delivery-history";
import { buildSellerApplicationAdminHref } from "./platform-notification";
import {
  isCustomerActiveLocale,
  type CustomerActiveLocale,
} from "@/lib/i18n/customer-active-locale-registry";
import { isBcp47LocaleTagFormat } from "@/lib/platform-kompis/locale-contract";

export const GP_SELLER_LOGIN_URL = "https://app.aipify.ai/login";
export const GP_SELLER_PANEL_URL = "https://app.aipify.ai/app/sales-partner";
export const GP_ACADEMY_URL = "https://app.aipify.ai/app/sales-partner/academy";
export const GP_SUPPORT_URL = "https://aipify.ai/contact";
export const GP_PROGRAM_URL = "https://aipify.ai/growth-partners";
export const GP_PLATFORM_SELLERS_URL = "https://app.aipify.ai/platform/sellers";
export const GP_EMAIL_FROM = "Aipify Group AS <partners@aipify.ai>";
export const GP_EMAIL_LOGO_URL =
  "https://aipify.ai/website-kompis/design-v1/brand/aipify-logo-light.png";

export type GpSellerEmailLocale = CustomerActiveLocale;

export type GpSellerEmailDeliveryOutcome = CspOnboardingEmailOutcome | "locale_unavailable";

export type GpSellerEmailKind =
  | "application_received"
  | "admin_new_application"
  | "application_approved"
  | "application_rejected"
  | "needs_information"
  | "welcome_seller"
  | "academy_onboarding"
  | "certification_completed"
  | "seller_access_activated"
  | "application_suspended"
  | "application_reactivated";

function mapSellerEmailLocaleAlias(base: string): string {
  if (base === "nb" || base === "nn") return "no";
  if (base === "ua") return "uk";
  return base;
}

/** Stored recipient locale. Missing or malformed tags stay empty; well-formed tags are preserved. */
export function resolveGpSellerEmailLocale(raw: string | null | undefined): string {
  const first = (raw ?? "").trim().toLowerCase().split(",")[0]?.trim() ?? "";
  const token = first.split(";")[0]?.trim() ?? "";
  if (!token) return "";
  const base = token.split("-")[0] ?? "";
  const mapped = mapSellerEmailLocaleAlias(base);
  if (isCustomerActiveLocale(mapped)) return mapped;
  if (isBcp47LocaleTagFormat(mapped)) return mapped;
  return "";
}

export function hasGpSellerEmailCopy(locale: string): locale is GpSellerEmailLocale {
  return isCustomerActiveLocale(locale);
}

type KindCopy = { subject: string; paragraphs: string[]; cta: string };

type LocaleCopy = {
  greeting: string;
  greetingAnonymous: string;
  statusLabel: string;
  statuses: { pending: string; approved: string; rejected: string };
  recruitingCompanyLabel: string;
  referenceLabel: string;
  nextStepsLabel: string;
  footerNote: string;
  supportLinkLabel: string;
  kinds: Record<GpSellerEmailKind, KindCopy>;
};

const en: LocaleCopy = {
  greeting: "Hello {name},",
  greetingAnonymous: "Hello,",
  statusLabel: "Application status",
  statuses: { pending: "Received — under review", approved: "Approved", rejected: "Not approved" },
  recruitingCompanyLabel: "Recruiting company",
  referenceLabel: "Application reference",
  nextStepsLabel: "What happens next",
  footerNote:
    "You receive this email because an Aipify seller application was submitted with this address. Selling rights are not granted until review and required certification are complete. Aipify works for you.",
  supportLinkLabel: "Customer service",
  kinds: {
    application_received: {
      subject: "We received your Aipify seller application",
      paragraphs: [
        "Thank you for applying to become an Aipify seller with Aipify Group AS.",
        "Your application is saved. We will review it and email you when the status changes. This is not an approval and does not activate selling rights or earnings.",
        "Sign in with the same account to follow the application. Complete any required profile details while it is reviewed. Selling rights stay closed until approval and the required certification are complete.",
      ],
      cta: "Open seller panel",
    },
    admin_new_application: {
      subject: "New Aipify seller application",
      paragraphs: [
        "A new public seller application is waiting for Platform review.",
        "Open Sellers administration to process the application. Personal details stay in the authorized Platform view.",
      ],
      cta: "Open Sellers administration",
    },
    application_approved: {
      subject: "Your Aipify seller application was approved",
      paragraphs: [
        "Congratulations, {name}! Your seller application has been approved.",
        "Welcome as a seller with {recruitingCompany}. We look forward to helping you get started. Your next step is to complete the required sales training and certification in Aipify Academy. Ask Buddy if you have questions.",
        "Approval alone does not grant selling rights or commission.",
      ],
      cta: "Continue to Academy",
    },
    application_rejected: {
      subject: "Update on your Aipify seller application",
      paragraphs: [
        "Thank you for your interest in becoming an Aipify seller.",
        "We cannot approve the application at this time. Contact customer service if you need clarification.",
      ],
      cta: "Contact customer service",
    },
    needs_information: {
      subject: "Additional information needed for your seller application",
      paragraphs: [
        "We need a little more information before we can continue reviewing your application.",
        "Sign in to the seller panel or reply to this email so we can follow up.",
      ],
      cta: "Open seller panel",
    },
    welcome_seller: {
      subject: "Welcome to the Aipify seller program",
      paragraphs: [
        "Welcome. Your seller membership is ready for onboarding.",
        "Start Academy training next. Selling rights activate only after the required certification gates are met.",
      ],
      cta: "Open seller panel",
    },
    academy_onboarding: {
      subject: "Start your Aipify Academy onboarding",
      paragraphs: [
        "Academy training is ready for you.",
        "Complete the required modules and certification before personal sales links and selling rights become available.",
      ],
      cta: "Open Academy",
    },
    certification_completed: {
      subject: "Certification completed",
      paragraphs: [
        "Congratulations. You completed the required certification.",
        "Authorized products and personal sales links become available according to your program eligibility.",
      ],
      cta: "Open seller panel",
    },
    seller_access_activated: {
      subject: "Seller access activated",
      paragraphs: [
        "Your seller access is active for authorized products.",
        "Use your personal sales links only for products you are certified and authorized to sell.",
      ],
      cta: "Open seller panel",
    },
    application_suspended: {
      subject: "Your Aipify seller access is suspended",
      paragraphs: [
        "Your seller access has been suspended.",
        "Selling rights and personal sales links stay closed while the suspension is active. Contact customer service if you need clarification.",
      ],
      cta: "Open seller panel",
    },
    application_reactivated: {
      subject: "Your Aipify seller access is restored",
      paragraphs: [
        "Your seller access has been restored after suspension.",
        "Complete any remaining certification before selling rights and personal sales links become available.",
      ],
      cta: "Open seller panel",
    },
  },
};

const no: LocaleCopy = {
  greeting: "Hei {name},",
  greetingAnonymous: "Hei,",
  statusLabel: "Søknadsstatus",
  statuses: { pending: "Mottatt — under behandling", approved: "Godkjent", rejected: "Ikke godkjent" },
  recruitingCompanyLabel: "Rekrutterende selskap",
  referenceLabel: "Søknadsreferanse",
  nextStepsLabel: "Hva skjer videre",
  footerNote:
    "Du får denne e-posten fordi en søknad om å bli Aipify-selger er sendt med denne adressen. Salgsrettigheter gis først etter vurdering og nødvendig sertifisering. Aipify works for you.",
  supportLinkLabel: "Kundeservice",
  kinds: {
    application_received: {
      subject: "Vi har mottatt selgersøknaden din",
      paragraphs: [
        "Takk for at du søkte om å bli selger for Aipify Group AS.",
        "Søknaden din er lagret. Vi vurderer den og sender e-post når status endres. Dette er ikke en godkjenning og aktiverer ikke salgsrettigheter eller inntekter.",
        "Logg inn med samme konto for å følge søknaden. Fullfør eventuelle påkrevde profilopplysninger mens den vurderes. Salgsrettigheter forblir stengt til godkjenning og nødvendig sertifisering er fullført.",
      ],
      cta: "Åpne Selgerpanelet",
    },
    admin_new_application: {
      subject: "Ny Aipify-selgersøknad",
      paragraphs: [
        "En ny offentlig selgersøknad venter på gjennomgang i Platform.",
        "Åpne Selgeradministrasjon for å behandle søknaden. Personlige detaljer finnes kun i den autoriserte Platform-visningen.",
      ],
      cta: "Åpne Selgeradministrasjon",
    },
    application_approved: {
      subject: "Selgersøknaden din er godkjent",
      paragraphs: [
        "Gratulerer, {name}! Din selgersøknad er godkjent.",
        "Velkommen som selger hos {recruitingCompany}. Vi gleder oss til å hjelpe deg med å komme i gang. Ditt neste steg er å gjennomføre nødvendig salgsopplæring og sertifisering i Aipify Academy. Spør gjerne Kompis om hjelp dersom du lurer på noe.",
        "Godkjenning alene gir ikke salgsrettigheter eller provisjon.",
      ],
      cta: "Fortsett til Academy",
    },
    application_rejected: {
      subject: "Oppdatering om selgersøknaden din",
      paragraphs: [
        "Takk for interessen for å bli Aipify-selger.",
        "Vi kan dessverre ikke godkjenne søknaden nå. Kontakt kundeservice hvis du trenger avklaring.",
      ],
      cta: "Kontakt kundeservice",
    },
    needs_information: {
      subject: "Vi trenger mer informasjon om selgersøknaden din",
      paragraphs: [
        "Vi trenger litt mer informasjon før vi kan fortsette behandlingen.",
        "Logg inn i Selgerpanelet, eller svar på denne e-posten, så følger vi opp.",
      ],
      cta: "Åpne Selgerpanelet",
    },
    welcome_seller: {
      subject: "Velkommen til Aipify-selgerprogrammet",
      paragraphs: [
        "Velkommen. Selgermedlemskapet ditt er klart for onboarding.",
        "Start Academy-opplæringen. Salgsrettigheter aktiveres først når nødvendige sertifiseringskrav er oppfylt.",
      ],
      cta: "Åpne Selgerpanelet",
    },
    academy_onboarding: {
      subject: "Start Academy-onboarding",
      paragraphs: [
        "Academy-opplæringen er klar for deg.",
        "Fullfør nødvendige moduler og sertifisering før personlige salgslenker og salgsrettigheter blir tilgjengelige.",
      ],
      cta: "Åpne Academy",
    },
    certification_completed: {
      subject: "Sertifisering fullført",
      paragraphs: [
        "Gratulerer. Du har fullført nødvendig sertifisering.",
        "Autoriserte produkter og personlige salgslenker blir tilgjengelige etter programmets regler.",
      ],
      cta: "Åpne Selgerpanelet",
    },
    seller_access_activated: {
      subject: "Selgertilgang aktivert",
      paragraphs: [
        "Selgertilgangen din er aktiv for autoriserte produkter.",
        "Bruk personlige salgslenker kun for produkter du er sertifisert og autorisert til å selge.",
      ],
      cta: "Åpne Selgerpanelet",
    },
    application_suspended: {
      subject: "Selgertilgangen din er suspendert",
      paragraphs: [
        "Selgertilgangen din er suspendert.",
        "Salgsrettigheter og personlige salgslenker forblir stengt mens suspensjonen gjelder. Kontakt kundeservice hvis du trenger avklaring.",
      ],
      cta: "Åpne Selgerpanelet",
    },
    application_reactivated: {
      subject: "Selgertilgangen din er gjenopprettet",
      paragraphs: [
        "Selgertilgangen din er gjenopprettet etter suspensjon.",
        "Fullfør eventuell gjenstående sertifisering før salgsrettigheter og personlige salgslenker blir tilgjengelige.",
      ],
      cta: "Åpne Selgerpanelet",
    },
  },
};

const COPY: Record<GpSellerEmailLocale, LocaleCopy> = {
  en,
  no,
  sv: { ...en, statuses: { pending: "Mottagen — under behandling", approved: "Godkänd", rejected: "Inte godkänd" }, greeting: "Hej {name},", greetingAnonymous: "Hej,", statusLabel: "Ansökningsstatus", referenceLabel: "Ansökningsreferens", recruitingCompanyLabel: "Rekryterande bolag", nextStepsLabel: "Nästa steg", footerNote: "Du får det här mejlet för att en Aipify-säljaransökan skickades med den här adressen. Säljrättigheter ges först efter granskning och obligatorisk certifiering. Aipify works for you.", supportLinkLabel: "Kundservice", kinds: { ...en.kinds, application_received: { subject: "Vi har tagit emot din Aipify-säljaransökan", paragraphs: ["Tack för att du ansöker om att bli säljare för Aipify Group AS.", "Ansökan är sparad. Vi granskar den och mejlar dig när status ändras. Detta är inte ett godkännande och aktiverar inte säljrättigheter eller intäkter.", "Logga in med samma konto för att följa ansökan. Komplettera nödvändiga profiluppgifter medan den granskas. Säljrättigheter förblir stängda tills godkännande och obligatorisk certifiering är klara."], cta: "Öppna säljarpanelen" }, admin_new_application: { subject: "Ny Aipify-säljaransökan", paragraphs: ["En ny offentlig säljaransökan väntar på Platform-granskning.", "Öppna säljaradministrationen för att behandla ansökan."], cta: "Öppna säljaradministration" }, application_approved: { subject: "Din säljaransökan är godkänd", paragraphs: ["Grattis, {name}! Din säljaransökan är godkänd.", "Välkommen som säljare hos {recruitingCompany}. Vi ser fram emot att hjälpa dig att komma igång. Nästa steg är att genomföra nödvändig säljutbildning och certifiering i Aipify Academy. Fråga gärna Kompis om du undrar över något.", "Godkännande ensamt ger inga säljrättigheter eller provision."], cta: "Fortsätt till Academy" }, needs_information: { subject: "Vi behöver mer information om din säljaransökan", paragraphs: ["Vi behöver lite mer information innan vi kan fortsätta granskningen.", "Logga in i säljarpanelen eller svara på det här mejlet så följer vi upp."], cta: "Öppna säljarpanelen" }, application_rejected: { subject: "Uppdatering om din säljaransökan", paragraphs: ["Tack för intresset för att bli Aipify-säljare.", "Vi kan tyvärr inte godkänna ansökan just nu. Kontakta kundservice om du behöver förtydligande."], cta: "Kontakta kundservice" }, application_suspended: { subject: "Din Aipify-säljartillgång är avstängd", paragraphs: ["Din säljartillgång är avstängd.", "Försäljningsrättigheter och personliga säljlänkar förblir stängda medan avstängningen gäller. Kontakta kundservice om du behöver förtydligande."], cta: "Öppna säljarpanelen" }, application_reactivated: { subject: "Din Aipify-säljartillgång är återställd", paragraphs: ["Din säljartillgång har återställts efter avstängning.", "Slutför eventuell kvarvarande certifiering innan säljrättigheter och personliga säljlänkar blir tillgängliga."], cta: "Öppna säljarpanelen" }, welcome_seller: { subject: "Välkommen till Aipify-säljarprogrammet", paragraphs: ["Välkommen. Ditt säljmedlemskap är klart för onboarding.", "Starta Academy-utbildningen. Säljrättigheter aktiveras först när nödvändiga certifieringskrav är uppfyllda."], cta: "Öppna säljarpanelen" }, academy_onboarding: { subject: "Starta Academy-onboarding", paragraphs: ["Academy-utbildningen är klar för dig.", "Slutför nödvändiga moduler och certifiering innan personliga säljlänkar och säljrättigheter blir tillgängliga."], cta: "Öppna Academy" }, certification_completed: { subject: "Certifiering slutförd", paragraphs: ["Grattis. Du har slutfört nödvändig certifiering.", "Auktoriserade produkter och personliga säljlänkar blir tillgängliga enligt programmets regler."], cta: "Öppna säljarpanelen" }, seller_access_activated: { subject: "Säljåtkomst aktiverad", paragraphs: ["Din säljåtkomst är aktiv för auktoriserade produkter.", "Använd personliga säljlänkar endast för produkter du är certifierad och auktoriserad att sälja."], cta: "Öppna säljarpanelen" } } },
  da: { ...en, statuses: { pending: "Modtaget — under behandling", approved: "Godkendt", rejected: "Ikke godkendt" }, greeting: "Hej {name},", greetingAnonymous: "Hej,", statusLabel: "Ansøgningsstatus", referenceLabel: "Ansøgningsreference", recruitingCompanyLabel: "Rekrutterende virksomhed", nextStepsLabel: "Hvad sker der nu", footerNote: "Du får denne e-mail, fordi en Aipify-sælgeransøgning er sendt med denne adresse. Salgsrettigheder gives først efter vurdering og påkrævet certificering. Aipify works for you.", supportLinkLabel: "Kundeservice", kinds: { ...en.kinds, application_received: { subject: "Vi har modtaget din Aipify-sælgeransøgning", paragraphs: ["Tak fordi du søger om at blive sælger for Aipify Group AS.", "Ansøgningen er gemt. Vi vurderer den og sender e-mail, når status ændres. Dette er ikke en godkendelse og aktiverer ikke salgsrettigheder eller indtjening.", "Log ind med samme konto for at følge ansøgningen. Udfyld nødvendige profiloplysninger, mens den vurderes. Salgsrettigheder forbliver lukket, indtil godkendelse og påkrævet certificering er fuldført."], cta: "Åbn sælgerpanelet" }, admin_new_application: { subject: "Ny Aipify-sælgeransøgning", paragraphs: ["En ny offentlig sælgeransøgning venter på Platform-gennemgang.", "Åbn sælgeradministrationen for at behandle ansøgningen."], cta: "Åbn sælgeradministration" }, application_approved: { subject: "Din sælgeransøgning er godkendt", paragraphs: ["Tillykke, {name}! Din sælgeransøgning er godkendt.", "Velkommen som sælger hos {recruitingCompany}. Vi glæder os til at hjælpe dig i gang. Dit næste skridt er at gennemføre den nødvendige salgstræning og certificering i Aipify Academy. Spørg gerne Kompis, hvis du er i tvivl om noget.", "Godkendelse alene giver ikke salgsrettigheder eller provision."], cta: "Fortsæt til Academy" }, needs_information: { subject: "Vi har brug for mere information om din sælgeransøgning", paragraphs: ["Vi har brug for lidt mere information, før vi kan fortsætte vurderingen.", "Log ind i sælgerpanelet, eller svar på denne e-mail, så følger vi op."], cta: "Åbn sælgerpanelet" }, application_rejected: { subject: "Opdatering om din sælgeransøgning", paragraphs: ["Tak for interessen for at blive Aipify-sælger.", "Vi kan desværre ikke godkende ansøgningen nu. Kontakt kundeservice, hvis du har brug for afklaring."], cta: "Kontakt kundeservice" }, application_suspended: { subject: "Din Aipify-sælgeradgang er suspenderet", paragraphs: ["Din sælgeradgang er suspenderet.", "Salgsrettigheder og personlige salgslinks forbliver lukket, mens suspensionen gælder. Kontakt kundeservice, hvis du har brug for afklaring."], cta: "Åbn sælgerpanelet" }, application_reactivated: { subject: "Din Aipify-sælgeradgang er genoprettet", paragraphs: ["Din sælgeradgang er genoprettet efter suspension.", "Fuldfør eventuel resterende certificering, før salgsrettigheder og personlige salgslinks bliver tilgængelige."], cta: "Åbn sælgerpanelet" }, welcome_seller: { subject: "Velkommen til Aipify-sælgerprogrammet", paragraphs: ["Velkommen. Dit sælgermedlemskab er klar til onboarding.", "Start Academy-træningen. Salgsrettigheder aktiveres først, når de nødvendige certificeringskrav er opfyldt."], cta: "Åbn sælgerpanelet" }, academy_onboarding: { subject: "Start Academy-onboarding", paragraphs: ["Academy-træningen er klar til dig.", "Fuldfør nødvendige moduler og certificering, før personlige salgslinks og salgsrettigheder bliver tilgængelige."], cta: "Åbn Academy" }, certification_completed: { subject: "Certificering fuldført", paragraphs: ["Tillykke. Du har fuldført den nødvendige certificering.", "Autoriserede produkter og personlige salgslinks bliver tilgængelige efter programmets regler."], cta: "Åbn sælgerpanelet" }, seller_access_activated: { subject: "Sælgeradgang aktiveret", paragraphs: ["Din sælgeradgang er aktiv for autoriserede produkter.", "Brug personlige salgslinks kun for produkter, du er certificeret og autoriseret til at sælge."], cta: "Åbn sælgerpanelet" } } },
  pl: { ...en, statuses: { pending: "Otrzymany — w trakcie rozpatrywania", approved: "Zatwierdzony", rejected: "Niezatwierdzony" }, greeting: "Witaj {name},", greetingAnonymous: "Witaj,", statusLabel: "Status wniosku", referenceLabel: "Numer referencyjny wniosku", recruitingCompanyLabel: "Firma rekrutująca", nextStepsLabel: "Co dalej", footerNote: "Otrzymujesz tę wiadomość, ponieważ złożono wniosek o status sprzedawcy Aipify z tym adresem. Prawa sprzedaży przyznawane są dopiero po weryfikacji i wymaganej certyfikacji. Aipify works for you.", supportLinkLabel: "Obsługa klienta", kinds: { ...en.kinds, application_received: { subject: "Otrzymaliśmy Twój wniosek o status sprzedawcy Aipify", paragraphs: ["Dziękujemy za zainteresowanie sprzedażą produktów Aipify Group AS.", "Wniosek został zapisany. Przejrzymy go i wyślemy e-mail po zmianie statusu. To nie jest zatwierdzenie i nie aktywuje praw sprzedaży ani zarobków.", "Zaloguj się tym samym kontem, aby śledzić wniosek. Uzupełnij wymagane dane profilu podczas weryfikacji. Prawa sprzedaży pozostają zamknięte do zatwierdzenia i wymaganej certyfikacji."], cta: "Otwórz panel sprzedawcy" }, admin_new_application: { subject: "Nowy wniosek sprzedawcy Aipify", paragraphs: ["Nowy publiczny wniosek sprzedawcy czeka na przegląd w Platformie.", "Otwórz administrację sprzedawców, aby przetworzyć wniosek."], cta: "Otwórz administrację sprzedawców" }, application_approved: { subject: "Twój wniosek sprzedawcy został zatwierdzony", paragraphs: ["Gratulacje, {name}! Twój wniosek sprzedawcy został zatwierdzony.", "Witamy jako sprzedawcę w {recruitingCompany}. Chętnie pomożemy Ci zacząć. Kolejnym krokiem jest ukończenie wymaganego szkolenia sprzedażowego i certyfikacji w Aipify Academy. Zapytaj Buddy, jeśli masz pytania.", "Samo zatwierdzenie nie przyznaje praw sprzedaży ani prowizji."], cta: "Przejdź do Academy" }, needs_information: { subject: "Potrzebujemy więcej informacji o Twoim wniosku sprzedawcy", paragraphs: ["Potrzebujemy trochę więcej informacji, zanim będziemy mogli kontynuować weryfikację.", "Zaloguj się do panelu sprzedawcy albo odpowiedz na tę wiadomość, a zajmiemy się sprawą."], cta: "Otwórz panel sprzedawcy" }, application_rejected: { subject: "Aktualizacja Twojego wniosku sprzedawcy", paragraphs: ["Dziękujemy za zainteresowanie zostaniem sprzedawcą Aipify.", "Nie możemy teraz zatwierdzić wniosku. Skontaktuj się z obsługą klienta, jeśli potrzebujesz wyjaśnienia."], cta: "Skontaktuj się z obsługą klienta" }, application_suspended: { subject: "Twój dostęp sprzedawcy Aipify został zawieszony", paragraphs: ["Twój dostęp sprzedawcy został zawieszony.", "Prawa sprzedaży i osobiste linki sprzedażowe pozostają zamknięte, dopóki zawieszenie obowiązuje. Skontaktuj się z obsługą klienta, jeśli potrzebujesz wyjaśnienia."], cta: "Otwórz panel sprzedawcy" }, application_reactivated: { subject: "Twój dostęp sprzedawcy Aipify został przywrócony", paragraphs: ["Twój dostęp sprzedawcy został przywrócony po zawieszeniu.", "Dokończ pozostałą certyfikację, zanim prawa sprzedaży i osobiste linki sprzedażowe staną się dostępne."], cta: "Otwórz panel sprzedawcy" }, welcome_seller: { subject: "Witamy w programie sprzedawców Aipify", paragraphs: ["Witamy. Twoje członkostwo sprzedawcy jest gotowe do onboardingu.", "Rozpocznij szkolenie Academy. Prawa sprzedaży aktywują się dopiero po spełnieniu wymaganych warunków certyfikacji."], cta: "Otwórz panel sprzedawcy" }, academy_onboarding: { subject: "Rozpocznij onboarding Academy", paragraphs: ["Szkolenie Academy jest dla Ciebie gotowe.", "Ukończ wymagane moduły i certyfikację, zanim osobiste linki sprzedażowe i prawa sprzedaży staną się dostępne."], cta: "Otwórz Academy" }, certification_completed: { subject: "Certyfikacja ukończona", paragraphs: ["Gratulacje. Ukończyłeś wymaganą certyfikację.", "Autoryzowane produkty i osobiste linki sprzedażowe stają się dostępne zgodnie z zasadami programu."], cta: "Otwórz panel sprzedawcy" }, seller_access_activated: { subject: "Dostęp sprzedawcy aktywowany", paragraphs: ["Twój dostęp sprzedawcy jest aktywny dla autoryzowanych produktów.", "Używaj osobistych linków sprzedażowych tylko dla produktów, do których masz certyfikację i autoryzację sprzedaży."], cta: "Otwórz panel sprzedawcy" } } },
  uk: { ...en, statuses: { pending: "Отримано — на розгляді", approved: "Схвалено", rejected: "Не схвалено" }, greeting: "Вітаємо, {name}!", greetingAnonymous: "Вітаємо!", statusLabel: "Статус заявки", referenceLabel: "Номер заявки", recruitingCompanyLabel: "Компанія, що наймає", nextStepsLabel: "Що далі", footerNote: "Ви отримали цей лист, бо з вашою адресою подано заявку на статус продавця Aipify. Права продажу надаються лише після перевірки та обов’язкової сертифікації. Aipify works for you.", supportLinkLabel: "Підтримка клієнтів", kinds: { ...en.kinds, application_received: { subject: "Ми отримали вашу заявку продавця Aipify", paragraphs: ["Дякуємо за інтерес стати продавцем Aipify Group AS.", "Заявку збережено. Ми розглянемо її й надішлемо лист після зміни статусу. Це не схвалення і не активує права продажу чи дохід.", "Увійдіть тим самим обліковим записом, щоб стежити за заявкою. Заповніть потрібні дані профілю, поки її розглядають. Права продажу залишаються закритими до схвалення та обов’язкової сертифікації."], cta: "Відкрити панель продавця" }, admin_new_application: { subject: "Нова заявка продавця Aipify", paragraphs: ["Нова публічна заявка продавця очікує перегляду в Platform.", "Відкрийте адміністрування продавців, щоб опрацювати заявку."], cta: "Відкрити адміністрування продавців" }, application_approved: { subject: "Вашу заявку продавця схвалено", paragraphs: ["Вітаємо, {name}! Вашу заявку продавця схвалено.", "Ласкаво просимо як продавця до {recruitingCompany}. Ми раді допомогти вам розпочати. Наступний крок — пройти необхідне навчання з продажу та сертифікацію в Aipify Academy. Запитайте Buddy, якщо виникнуть запитання.", "Саме схвалення не надає прав продажу чи комісії."], cta: "Продовжити в Academy" }, needs_information: { subject: "Нам потрібна додаткова інформація щодо вашої заявки продавця", paragraphs: ["Нам потрібно трохи більше інформації, перш ніж ми зможемо продовжити розгляд.", "Увійдіть у панель продавця або дайте відповідь на цей лист, і ми продовжимо."], cta: "Відкрити панель продавця" }, application_rejected: { subject: "Оновлення щодо вашої заявки продавця", paragraphs: ["Дякуємо за інтерес стати продавцем Aipify.", "Наразі ми не можемо схвалити заявку. Зверніться до служби підтримки клієнтів, якщо потрібне уточнення."], cta: "Звернутися до служби підтримки клієнтів" }, application_suspended: { subject: "Ваш доступ продавця Aipify призупинено", paragraphs: ["Ваш доступ продавця призупинено.", "Права продажу та особисті посилання для продажу залишаються закритими, поки діє призупинення. Зверніться до служби підтримки клієнтів, якщо потрібне уточнення."], cta: "Відкрити панель продавця" }, application_reactivated: { subject: "Ваш доступ продавця Aipify відновлено", paragraphs: ["Ваш доступ продавця відновлено після призупинення.", "Завершіть залишкову сертифікацію, перш ніж стануть доступними права продажу та особисті посилання для продажу."], cta: "Відкрити панель продавця" }, welcome_seller: { subject: "Ласкаво просимо до програми продавців Aipify", paragraphs: ["Ласкаво просимо. Ваше членство продавця готове до онбордингу.", "Почніть навчання в Academy. Права продажу активуються лише після виконання обов’язкових вимог сертифікації."], cta: "Відкрити панель продавця" }, academy_onboarding: { subject: "Почніть онбординг Academy", paragraphs: ["Навчання Academy готове для вас.", "Завершіть обов’язкові модулі та сертифікацію, перш ніж стануть доступними особисті посилання для продажу та права продажу."], cta: "Відкрити Academy" }, certification_completed: { subject: "Сертифікацію завершено", paragraphs: ["Вітаємо. Ви завершили обов’язкову сертифікацію.", "Авторизовані продукти та особисті посилання для продажу стають доступними за правилами програми."], cta: "Відкрити панель продавця" }, seller_access_activated: { subject: "Доступ продавця активовано", paragraphs: ["Ваш доступ продавця активний для авторизованих продуктів.", "Використовуйте особисті посилання для продажу лише для продуктів, на які ви сертифіковані та уповноважені продавати."], cta: "Відкрити панель продавця" } } },
  es: { ...en, statuses: { pending: "Recibida — en revisión", approved: "Aprobada", rejected: "No aprobada" }, greeting: "Hola {name},", greetingAnonymous: "Hola,", statusLabel: "Estado de la solicitud", referenceLabel: "Referencia de solicitud", recruitingCompanyLabel: "Empresa reclutadora", nextStepsLabel: "Próximos pasos", footerNote: "Recibes este correo porque se envió una solicitud de vendedor Aipify con esta dirección. Los derechos de venta se conceden solo tras la revisión y la certificación requerida. Aipify works for you.", supportLinkLabel: "Atención al cliente", kinds: { ...en.kinds, application_received: { subject: "Hemos recibido tu solicitud de vendedor Aipify", paragraphs: ["Gracias por solicitar convertirte en vendedor de Aipify Group AS.", "Tu solicitud está guardada. La revisaremos y te escribiremos cuando cambie el estado. Esto no es una aprobación y no activa derechos de venta ni ingresos.", "Inicia sesión con la misma cuenta para seguir la solicitud. Completa los datos de perfil necesarios mientras se revisa. Los derechos de venta permanecen cerrados hasta la aprobación y la certificación requerida."], cta: "Abrir panel de vendedor" }, admin_new_application: { subject: "Nueva solicitud de vendedor Aipify", paragraphs: ["Una nueva solicitud pública de vendedor espera revisión en Platform.", "Abre la administración de vendedores para procesarla."], cta: "Abrir administración de vendedores" }, application_approved: { subject: "Tu solicitud de vendedor ha sido aprobada", paragraphs: ["¡Enhorabuena, {name}! Tu solicitud de vendedor ha sido aprobada.", "Bienvenido como vendedor en {recruitingCompany}. Nos alegra ayudarte a empezar. El siguiente paso es completar la formación comercial y la certificación necesarias en Aipify Academy. Pregunta a Buddy si tienes alguna duda.", "La aprobación por sí sola no concede derechos de venta ni comisión."], cta: "Continuar a Academy" }, needs_information: { subject: "Necesitamos más información sobre tu solicitud de vendedor", paragraphs: ["Necesitamos un poco más de información antes de poder continuar la revisión.", "Inicia sesión en el panel de vendedor o responde a este correo y haremos el seguimiento."], cta: "Abrir panel de vendedor" }, application_rejected: { subject: "Actualización de tu solicitud de vendedor", paragraphs: ["Gracias por tu interés en convertirte en vendedor de Aipify.", "No podemos aprobar la solicitud en este momento. Contacta con atención al cliente si necesitas una aclaración."], cta: "Contactar con atención al cliente" }, application_suspended: { subject: "Tu acceso de vendedor de Aipify se ha suspendido", paragraphs: ["Tu acceso de vendedor se ha suspendido.", "Los derechos de venta y los enlaces personales de venta permanecen cerrados mientras la suspensión esté activa. Contacta con atención al cliente si necesitas una aclaración."], cta: "Abrir panel de vendedor" }, application_reactivated: { subject: "Tu acceso de vendedor de Aipify se ha restablecido", paragraphs: ["Tu acceso de vendedor se ha restablecido después de la suspensión.", "Completa cualquier certificación pendiente antes de que los derechos de venta y los enlaces personales de venta estén disponibles."], cta: "Abrir panel de vendedor" }, welcome_seller: { subject: "Bienvenido al programa de vendedores de Aipify", paragraphs: ["Bienvenido. Tu membresía de vendedor está lista para el onboarding.", "Empieza la formación de Academy. Los derechos de venta se activan solo cuando se cumplen los requisitos de certificación."], cta: "Abrir panel de vendedor" }, academy_onboarding: { subject: "Empieza el onboarding de Academy", paragraphs: ["La formación de Academy está lista para ti.", "Completa los módulos y la certificación requeridos antes de que los enlaces personales de venta y los derechos de venta estén disponibles."], cta: "Abrir Academy" }, certification_completed: { subject: "Certificación completada", paragraphs: ["Enhorabuena. Has completado la certificación requerida.", "Los productos autorizados y los enlaces personales de venta quedan disponibles según las reglas del programa."], cta: "Abrir panel de vendedor" }, seller_access_activated: { subject: "Acceso de vendedor activado", paragraphs: ["Tu acceso de vendedor está activo para productos autorizados.", "Usa tus enlaces personales de venta solo para productos para los que estás certificado y autorizado a vender."], cta: "Abrir panel de vendedor" } } },
};

export type GpSellerEmailVars = {
  name?: string | null;
  recruitingCompany?: string | null;
  applicationReference?: string | null;
  reason?: string | null;
  status?: "pending" | "approved" | "rejected" | null;
  ctaUrl?: string | null;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function cleanText(value: string | null | undefined, max: number): string {
  return (value ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
}

function ctaUrlForKind(kind: GpSellerEmailKind): string {
  if (kind === "admin_new_application") return GP_PLATFORM_SELLERS_URL;
  if (kind === "application_rejected") return GP_SUPPORT_URL;
  if (kind === "academy_onboarding" || kind === "application_approved") return GP_ACADEMY_URL;
  if (kind === "needs_information") return GP_SELLER_PANEL_URL;
  return GP_SELLER_PANEL_URL;
}

export function renderGpSellerConfirmationEmail(
  kind: GpSellerEmailKind,
  localeRaw: string | null | undefined,
  vars: GpSellerEmailVars = {},
): { subject: string; html: string; text: string } {
  const locale = resolveGpSellerEmailLocale(localeRaw);
  if (!hasGpSellerEmailCopy(locale)) {
    throw new Error("locale_unavailable");
  }
  const copy = COPY[locale];
  const kindCopy = copy.kinds[kind];
  const name = cleanText(vars.name, 120);
  const greeting = name ? copy.greeting.replace("{name}", name) : copy.greetingAnonymous;
  const recruiting = cleanText(vars.recruitingCompany, 200) || "Aipify Group AS";
  const reference = cleanText(vars.applicationReference, 40);
  const statusKey = vars.status ?? (kind === "application_approved" ? "approved" : kind === "application_rejected" ? "rejected" : "pending");
  const statusLine = `${copy.statusLabel}: ${copy.statuses[statusKey]}`;
  const url = cleanText(vars.ctaUrl, 2000) || ctaUrlForKind(kind);
  const reason = cleanText(vars.reason, 1000);
  const interpolate = (value: string) =>
    value
      .replaceAll("{name}", name || "")
      .replaceAll("{recruitingCompany}", recruiting)
      .replaceAll("Congratulations, !", "Congratulations!")
      .replaceAll("Gratulerer, !", "Gratulerer!")
      .replaceAll("Grattis, !", "Grattis!")
      .replaceAll("Tillykke, !", "Tillykke!")
      .replaceAll("Gratulacje, !", "Gratulacje!")
      .replaceAll("Вітаємо, !", "Вітаємо!")
      .replaceAll("¡Enhorabuena, !", "¡Enhorabuena!")
      .replace(/\s{2,}/g, " ")
      .trim();
  const paragraphs = kindCopy.paragraphs.map(interpolate);
  const showGreeting = kind !== "application_approved";

  const metaLines = [
    `${copy.recruitingCompanyLabel}: ${recruiting}`,
    ...(reference ? [`${copy.referenceLabel}: ${reference}`] : []),
    statusLine,
  ];

  const htmlParts = [
    ...(showGreeting ? [`<p style="margin:0 0 16px">${escapeHtml(greeting)}</p>`] : []),
    ...paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`),
    `<p style="margin:0 0 16px;padding:12px 16px;background:#F7F6F3;border-left:3px solid #7C3AED">${metaLines.map((l) => escapeHtml(l)).join("<br>")}</p>`,
    ...(reason
      ? [`<p style="margin:0 0 16px"><strong>${escapeHtml(copy.nextStepsLabel)}</strong><br>${escapeHtml(reason)}</p>`]
      : []),
    `<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 20px;background:#7C3AED;color:#FFFFFF;text-decoration:none;border-radius:8px;font-weight:600">${escapeHtml(kindCopy.cta)}</a></p>`,
    `<p style="margin:24px 0 0;font-size:12px;color:#6B7280">${escapeHtml(copy.footerNote)}<br>Aipify Group AS · <a href="${GP_SUPPORT_URL}" style="color:#7C3AED">${escapeHtml(copy.supportLinkLabel)}</a></p>`,
  ];

  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#F7F6F3;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1F2937"><div style="max-width:560px;margin:0 auto;padding:32px;background:#FFFFFF;border-radius:12px"><div style="margin:0 0 24px;text-align:left"><img src="${GP_EMAIL_LOGO_URL}" alt="Aipify" width="140" height="36" style="display:block;border:0;height:36px;width:auto" /></div><h1 style="margin:0 0 20px;font-size:20px">${escapeHtml(kindCopy.subject)}</h1>${htmlParts.join("")}</div></body></html>`;

  const text = [
    ...(showGreeting ? [greeting, ""] : []),
    ...paragraphs.flatMap((p) => [p, ""]),
    ...metaLines,
    "",
    ...(reason ? [`${copy.nextStepsLabel}: ${reason}`, ""] : []),
    `${kindCopy.cta}: ${url}`,
    "",
    copy.footerNote,
    "Aipify Group AS",
    GP_SUPPORT_URL,
  ].join("\n");

  return { subject: kindCopy.subject, html, text };
}

export async function deliverGpSellerConfirmationEmail(input: {
  kind: GpSellerEmailKind;
  to: string;
  locale?: string | null;
  vars?: GpSellerEmailVars;
  idempotencyKey?: string;
}): Promise<{ outcome: GpSellerEmailDeliveryOutcome; providerId?: string }> {
  if (!isCspOnboardingEmailConfigured()) return { outcome: "not_configured" };
  // Per-kind buckets — do not collapse approval/rejection/welcome into one admin alias.
  if (!checkCspOnboardingEmailRateLimit(`gp_${input.kind}`, input.to).allowed) {
    return { outcome: "rate_limited" };
  }
  try {
    const rendered = renderGpSellerConfirmationEmail(input.kind, input.locale, input.vars);
    const result = await sendCspOnboardingEmail({
      to: input.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      idempotencyKey: input.idempotencyKey,
    });
    return result.status === "accepted"
      ? { outcome: "accepted", ...(result.providerId ? { providerId: result.providerId } : {}) }
      : { outcome: result.status };
  } catch (error) {
    if (error instanceof Error && error.message === "locale_unavailable") {
      return { outcome: "locale_unavailable" };
    }
    return { outcome: "failed" };
  }
}

/** @deprecated Prefer resolveSellerAdminNotifyRecipients — kept for CSP-compatible callers. */
export function resolveGpAdminNotifyEmails(
  raw: string | undefined = process.env.CSP_ADMIN_NOTIFY_EMAILS ?? process.env.GP_SELLER_ADMIN_NOTIFY_EMAILS,
): string[] {
  return resolveSellerAdminNotifyRecipients({
    programKind: "aipify_public",
    platformCommunicationCenterRaw: raw,
  }).emails;
}

export async function notifyGpAdminsOfNewApplication(input: {
  applicationReference: string;
  displayName: string | null;
  country: string | null;
  locale?: string | null;
  programKind?: SellerAdminNotifyProgramKind;
  recruitingCompanyNotifyEmails?: string[] | string | null;
  recruitingCompanyName?: string | null;
}): Promise<{
  outcome: GpSellerEmailDeliveryOutcome | "no_recipients";
  recipientCount: number;
  source: "platform_communication_center" | "recruiting_company_settings" | "none";
  adminOk: boolean;
  history: SellerEmailDeliveryEvent[];
}> {
  const programKind = input.programKind ?? "aipify_public";
  const resolution = resolveSellerAdminNotifyRecipients({
    programKind,
    recruitingCompanyNotifyEmails: input.recruitingCompanyNotifyEmails,
  });
  const recipients = resolution.emails;
  if (recipients.length === 0) {
    const history = [
      recordSellerEmailDeliveryEvent({
        kind: "admin_new_application",
        status: "no_recipients",
        idempotencyKey: `gp-admin_new_application-${input.applicationReference}-none`,
        recipientCount: 0,
      }),
    ];
    return {
      outcome: "no_recipients",
      recipientCount: 0,
      source: resolution.source,
      adminOk: false,
      history,
    };
  }

  const applicant = (input.displayName ?? "").trim().slice(0, 120);
  const country = (input.country ?? "").trim().toUpperCase().slice(0, 2) || null;
  const reason = [
    applicant ? `Applicant: ${applicant}` : null,
    country ? `Country: ${country}` : null,
    input.applicationReference ? `Reference: ${input.applicationReference}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const adminHref = `https://app.aipify.ai${buildSellerApplicationAdminHref(input.applicationReference)}`;
  const recruiting =
    (input.recruitingCompanyName ?? "").trim().slice(0, 200) ||
    (programKind === "aipify_public" ? "Aipify Group AS" : "Recruiting company");
  const adminLocale = resolveGpSellerEmailLocale(input.locale);
  if (!hasGpSellerEmailCopy(adminLocale)) {
    const history = [
      recordSellerEmailDeliveryEvent({
        kind: "admin_new_application",
        status: "locale_unavailable",
        idempotencyKey: `gp-admin_new_application-${input.applicationReference}-locale`,
        recipientCount: recipients.length,
      }),
    ];
    return {
      outcome: "locale_unavailable",
      recipientCount: recipients.length,
      source: resolution.source,
      adminOk: false,
      history,
    };
  }

  let worst: GpSellerEmailDeliveryOutcome = "accepted";
  const history: SellerEmailDeliveryEvent[] = [];
  for (const to of recipients) {
    const idempotencyKey = `gp-admin_new_application-${input.applicationReference}-${to}`;
    const { outcome, providerId } = await deliverGpSellerConfirmationEmail({
      kind: "admin_new_application",
      to,
      locale: adminLocale,
      vars: {
        recruitingCompany: recruiting,
        applicationReference: input.applicationReference,
        reason,
        status: "pending",
        ctaUrl: adminHref,
      },
      idempotencyKey,
    });
    history.push(
      recordSellerEmailDeliveryEvent({
        kind: "admin_new_application",
        status: outcome,
        idempotencyKey,
        recipientCount: 1,
        providerId,
      }),
    );
    if (outcome === "not_configured") {
      return {
        outcome: "not_configured",
        recipientCount: recipients.length,
        source: resolution.source,
        adminOk: false,
        history,
      };
    }
    if (outcome === "failed") worst = "failed";
    else if (outcome === "locale_unavailable" && worst === "accepted") worst = "locale_unavailable";
    else if (outcome === "rate_limited" && worst === "accepted") worst = "rate_limited";
  }
  return {
    outcome: worst,
    recipientCount: recipients.length,
    source: resolution.source,
    adminOk: isSuccessfulAdminNotification(worst, recipients.length),
    history,
  };
}
