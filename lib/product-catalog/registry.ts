import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import type { CanonicalProductDefinition, ProductCatalogLocaleCode } from "./types";

function copy(
  title: string,
  tagline: string,
  description: string,
  localeApproved = true
): CanonicalProductDefinition["copy"][ProductCatalogLocaleCode] {
  return { title, tagline, description, localeApproved };
}

/**
 * Canonical Aipify products — single identity for APP Store + Sales Partner catalog.
 * Channel publication is merged at runtime with Core CSP rows (SALE) and registry defaults (APP).
 */
export const CANONICAL_PRODUCT_REGISTRY: readonly CanonicalProductDefinition[] = [
  {
    productKey: "kompis_web",
    sku: "AIP-KOMPIS-WEB",
    category: "kompis",
    defaultAppPublished: true,
    defaultSaleEligible: true,
    moduleKey: "website_kompis",
    openHref: FOUNDATION_NAV_BINDINGS.kompisWebDashboard,
    logoSrc: "/brand/kompis-web-product-visual.svg",
    heroImagePath: "/brand/kompis-web-product-visual.svg",
    accent: "violet",
    letter: "W",
    copy: {
      en: copy(
        "Kompis Web",
        "Website answers from approved content",
        "Aipify helps your business give visitors faster access to information from your own website, based on approved and available content."
      ),
      no: copy(
        "Kompis Web",
        "Nettstedssvar fra godkjent innhold",
        "Aipify hjelper bedriften din med å gi besøkende raskere tilgang til informasjon fra eget nettsted, basert på godkjent og tilgjengelig innhold."
      ),
      sv: copy(
        "Kompis Web",
        "Webbsvar från godkänt innehåll",
        "Aipify hjälper ditt företag att ge besökare snabbare tillgång till information från den egna webbplatsen, baserat på godkänt och tillgängligt innehåll."
      ),
      da: copy(
        "Kompis Web",
        "Hjemmesidesvar fra godkendt indhold",
        "Aipify hjælper din virksomhed med at give besøgende hurtigere adgang til information fra jeres eget website, baseret på godkendt og tilgængeligt indhold."
      ),
      pl: copy(
        "Kompis Web",
        "Odpowiedzi witryny z zatwierdzonych treści",
        "Aipify pomaga Twojej firmie szybciej udostępniać odwiedzającym informacje z własnej witryny na podstawie zatwierdzonych i dostępnych treści."
      ),
      uk: copy(
        "Kompis Web",
        "Відповіді сайту зі схваленого вмісту",
        "Aipify допомагає вашому бізнесу швидше надавати відвідувачам інформацію з власного сайту на основі схваленого та доступного вмісту."
      ),
      es: copy(
        "Kompis Web",
        "Respuestas del sitio desde contenido aprobado",
        "Aipify ayuda a tu empresa a dar a los visitantes un acceso más rápido a la información de tu propio sitio web, basada en contenido aprobado y disponible."
      ),
    },
  },
  {
    productKey: "kompis_bedrift",
    sku: "AIP-KOMPIS-BEDRIFT",
    category: "kompis",
    defaultAppPublished: true,
    defaultSaleEligible: true,
    moduleKey: "kompis_bedrift",
    openHref: FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard,
    logoSrc: "/brand/kompis-bedrift-product-visual.svg",
    heroImagePath: "/brand/kompis-bedrift-product-visual.svg",
    accent: "indigo",
    letter: "B",
    copy: {
      en: copy(
        "Kompis Bedrift",
        "Approved internal knowledge for teams",
        "Aipify helps your organisation make approved internal knowledge easier to find, share, and use across the team."
      ),
      no: copy(
        "Kompis Bedrift",
        "Godkjent intern kunnskap for team",
        "Aipify hjelper organisasjonen din med å gjøre godkjent intern kunnskap enklere å finne, dele og bruke i teamet."
      ),
      sv: copy(
        "Kompis Bedrift",
        "Godkänd intern kunskap för team",
        "Aipify hjälper din organisation att göra godkänd intern kunskap lättare att hitta, dela och använda i teamet."
      ),
      da: copy(
        "Kompis Bedrift",
        "Godkendt intern viden til teams",
        "Aipify hjælper din organisation med at gøre godkendt intern viden lettere at finde, dele og bruge i teamet."
      ),
      pl: copy(
        "Kompis Bedrift",
        "Zatwierdzona wiedza wewnętrzna dla zespołów",
        "Aipify pomaga Twojej organizacji ułatwić znajdowanie, udostępnianie i używanie zatwierdzonej wiedzy wewnętrznej w zespole."
      ),
      uk: copy(
        "Kompis Bedrift",
        "Схвалені внутрішні знання для команд",
        "Aipify допомагає вашій організації зробити схвалені внутрішні знання доступнішими для пошуку, обміну та використання в команді."
      ),
      es: copy(
        "Kompis Bedrift",
        "Conocimiento interno aprobado para equipos",
        "Aipify ayuda a tu organización a facilitar el acceso, el intercambio y el uso del conocimiento interno aprobado en el equipo."
      ),
    },
  },
  {
    productKey: "sales_partner_commercial",
    sku: "AIP-SALES-PARTNER",
    category: "platform",
    defaultAppPublished: true,
    defaultSaleEligible: false,
    moduleKey: "sales_partner_commercial",
    openHref: "/app/store/sales-partner",
    logoSrc: "/brand/sales-partner-product-visual.svg",
    heroImagePath: "/brand/sales-partner-product-visual.svg",
    accent: "emerald",
    letter: "P",
    copy: {
      en: copy(
        "Sales Partner",
        "White-label seller program for your company",
        "Aipify Sales Partner lets your company run its own seller program with capacity packages, branding, materials, and commissions. Purchase stays closed until payment gates are confirmed."
      ),
      no: copy(
        "Sales Partner",
        "White-label-selgerprogram for bedriften",
        "Aipify Sales Partner lar bedriften din drive eget selgerprogram med kapasitetspakker, merkevare, materiell og provisjon. Kjøp forblir stengt til betalingsgater er bekreftet."
      ),
      sv: copy(
        "Sales Partner",
        "White-label-säljarprogram för ditt företag",
        "Aipify Sales Partner låter ditt företag driva ett eget säljarprogram med kapacitetspaket, varumärke, material och provision. Köp förblir stängt tills betalningsgrindar bekräftas."
      ),
      da: copy(
        "Sales Partner",
        "White-label-sælgerprogram til din virksomhed",
        "Aipify Sales Partner lader din virksomhed drive sit eget sælgerprogram med kapacitetspakker, branding, materialer og provision. Køb forbliver lukket, indtil betalingsgates er bekræftet."
      ),
      pl: copy(
        "Sales Partner",
        "Program sprzedawców white-label dla firmy",
        "Aipify Sales Partner pozwala firmie prowadzić własny program sprzedawców z pakietami pojemności, brandingiem, materiałami i prowizjami. Zakup pozostaje zamknięty do potwierdzenia bramek płatności."
      ),
      uk: copy(
        "Sales Partner",
        "White-label програма продавців для компанії",
        "Aipify Sales Partner дає змогу компанії вести власну програму продавців із пакетами місткості, брендингом, матеріалами та комісіями. Купівля залишається закритою до підтвердження платіжних шлюзів."
      ),
      es: copy(
        "Sales Partner",
        "Programa de vendedores white-label para tu empresa",
        "Aipify Sales Partner permite a tu empresa operar su propio programa de vendedores con paquetes de capacidad, marca, materiales y comisiones. La compra permanece cerrada hasta confirmar las puertas de pago."
      ),
    },
  },
  {
    productKey: "design_pack",
    sku: "AIP-DESIGN-PACK",
    category: "addons",
    /**
     * Registry fallback listing only when Core APP channel is unavailable.
     * Purchase stays closed until Agent 1 Stripe bind + checkout YES;
     * Core publish_app / site-scoped entitlement remain authoritative.
     */
    defaultAppPublished: true,
    defaultSaleEligible: true,
    moduleKey: "kompis_design_studio",
    openHref: "/app/website-kompis/design-studio",
    logoSrc: "/brand/design-pack-product-visual.svg",
    heroImagePath: "/brand/design-pack-product-visual.svg",
    accent: "violet",
    letter: "D",
    copy: {
      en: copy(
        "Aipify Design Pack",
        "Premium themes for Kompis Web — per website",
        "Unlock premium visitor themes for an active Kompis Web website after confirmed payment. Standard themes stay free. This add-on requires Kompis Web and is licensed per website."
      ),
      no: copy(
        "Aipify Design Pack",
        "Premiumtemaer for Kompis Web — per nettsted",
        "Lås opp premium besøkstemaer for et aktivt Kompis Web-nettsted etter bekreftet betaling. Standardtemaer forblir gratis. Dette tillegget krever Kompis Web og lisensieres per nettsted."
      ),
      sv: copy(
        "Aipify Design Pack",
        "Premiumteman för Kompis Web — per webbplats",
        "Lås upp premiumteman för besökare på en aktiv Kompis Web-webbplats efter bekräftad betalning. Standardteman förblir gratis. Tillägget kräver Kompis Web och licensieras per webbplats."
      ),
      da: copy(
        "Aipify Design Pack",
        "Premiumtemaer til Kompis Web — pr. website",
        "Lås premium besøgstemaer op for et aktivt Kompis Web-website efter bekræftet betaling. Standardtemaer forbliver gratis. Tilføjelsen kræver Kompis Web og licenseres pr. website."
      ),
      pl: copy(
        "Aipify Design Pack",
        "Motywy premium Kompis Web — per witryna",
        "Odblokuj motywy premium dla odwiedzających na aktywnej witrynie Kompis Web po potwierdzonej płatności. Motywy standardowe pozostają darmowe. Dodatek wymaga Kompis Web i jest licencjonowany per witryna."
      ),
      uk: copy(
        "Aipify Design Pack",
        "Преміум-теми Kompis Web — на сайт",
        "Розблокуйте преміум-теми для відвідувачів активного сайту Kompis Web після підтвердженої оплати. Стандартні теми залишаються безкоштовними. Додаток потребує Kompis Web і ліцензується на сайт."
      ),
      es: copy(
        "Aipify Design Pack",
        "Temas premium de Kompis Web — por sitio",
        "Desbloquea temas premium para visitantes en un sitio Kompis Web activo tras el pago confirmado. Los temas estándar siguen siendo gratis. Este complemento requiere Kompis Web y se licencia por sitio."
      ),
    },
  },
  {
    productKey: "aipify_voice",
    sku: "AIP-VOICE",
    category: "voice",
    defaultAppPublished: false,
    defaultSaleEligible: true,
    moduleKey: null,
    openHref: null,
    logoSrc: "/website-kompis/design-v1/brand/aipify-mark.svg",
    heroImagePath: null,
    accent: "emerald",
    letter: "V",
    copy: {
      en: copy(
        "Aipify Voice",
        "Voice experiences — coming later",
        "Aipify is preparing a voice experience for businesses. Sales partners may see orientation information; APP purchase is not available yet.",
        true
      ),
      no: copy(
        "Aipify Voice",
        "Stemmeopplevelser — kommer senere",
        "Aipify forbereder en stemmeopplevelse for bedrifter. Selgere kan se orienteringsinformasjon; kjøp i APP er ikke tilgjengelig ennå."
      ),
      sv: copy(
        "Aipify Voice",
        "Röstupplevelser — kommer senare",
        "Aipify förbereder en röstupplevelse för företag. Säljpartners kan se orienterande information; köp i APP är inte tillgängligt ännu."
      ),
      da: copy(
        "Aipify Voice",
        "Stemmeoplevelser — kommer senere",
        "Aipify forbereder en stemmeoplevelse til virksomheder. Salgspartnere kan se orienterende information; køb i APP er endnu ikke tilgængeligt."
      ),
      pl: copy(
        "Aipify Voice",
        "Doświadczenia głosowe — wkrótce",
        "Aipify przygotowuje doświadczenie głosowe dla firm. Partnerzy sprzedaży mogą zobaczyć informacje orientacyjne; zakup w APP nie jest jeszcze dostępny."
      ),
      uk: copy(
        "Aipify Voice",
        "Голосові можливості — незабаром",
        "Aipify готує голосовий досвід для бізнесу. Партнери з продажу можуть бачити ознайомчу інформацію; купівля в APP ще недоступна."
      ),
      es: copy(
        "Aipify Voice",
        "Experiencias de voz — próximamente",
        "Aipify está preparando una experiencia de voz para empresas. Los socios de ventas pueden ver información orientativa; la compra en APP aún no está disponible."
      ),
    },
  },
  // Remaining commercial identities for Platform register completeness.
  // Publication, prices, and Stripe bindings stay Core-owned — never invent APP listings here.
  {
    productKey: "aipify_booking",
    sku: "AIP-BOOKING",
    category: "booking_rental",
    defaultAppPublished: false,
    defaultSaleEligible: true,
    moduleKey: null,
    openHref: null,
    logoSrc: "/brand/aipify-booking-product-visual.svg",
    heroImagePath: "/brand/aipify-booking-product-visual.svg",
    accent: "indigo",
    letter: "K",
    copy: {
      en: copy("Aipify Booking", "Scheduling for customer operations", "Booking packages for businesses. Purchase stays closed until Core publish and checkout YES."),
      no: copy("Aipify Booking", "Timebestilling for drift", "Bookingpakker for bedrifter. Kjøp forblir stengt til Core-publisering og checkout-YES."),
      sv: copy("Aipify Booking", "Bokning för drift", "Bokningspaket för företag. Köp förblir stängt tills Core-publicering och checkout-YES."),
      da: copy("Aipify Booking", "Booking til drift", "Bookingpakker til virksomheder. Køb forbliver lukket indtil Core-publicering og checkout-YES."),
      pl: copy("Aipify Booking", "Rezerwacje dla operacji", "Pakiety rezerwacji dla firm. Zakup zamknięty do publikacji Core i YES checkout."),
      uk: copy("Aipify Booking", "Бронювання для операцій", "Пакети бронювання для бізнесу. Купівля закрита до Core-публікації та checkout YES."),
      es: copy("Aipify Booking", "Reservas para operaciones", "Paquetes de reserva para empresas. Compra cerrada hasta publicación Core y YES de checkout."),
    },
  },
  {
    productKey: "aipify_rental",
    sku: "AIP-RENTAL",
    category: "booking_rental",
    defaultAppPublished: false,
    defaultSaleEligible: true,
    moduleKey: null,
    openHref: null,
    logoSrc: "/brand/aipify-rental-product-visual.svg",
    heroImagePath: "/brand/aipify-rental-product-visual.svg",
    accent: "emerald",
    letter: "R",
    copy: {
      en: copy("Aipify Rental", "Rental operations", "Rental packages for businesses. Purchase stays closed until Core publish and checkout YES."),
      no: copy("Aipify Utleie", "Utleiedrift", "Utleiepakker for bedrifter. Kjøp forblir stengt til Core-publisering og checkout-YES."),
      sv: copy("Aipify Uthyrning", "Uthyrningsdrift", "Uthyrningspaket för företag. Köp förblir stängt tills Core-publicering och checkout-YES."),
      da: copy("Aipify Udlejning", "Udlejningsdrift", "Udlejningspakker til virksomheder. Køb forbliver lukket indtil Core-publicering og checkout-YES."),
      pl: copy("Aipify Rental", "Operacje wynajmu", "Pakiety wynajmu dla firm. Zakup zamknięty do publikacji Core i YES checkout."),
      uk: copy("Aipify Rental", "Операції оренди", "Пакети оренди для бізнесу. Купівля закрита до Core-публікації та checkout YES."),
      es: copy("Aipify Rental", "Operaciones de alquiler", "Paquetes de alquiler para empresas. Compra cerrada hasta publicación Core y YES de checkout."),
    },
  },
  {
    productKey: "aipify_storage",
    sku: "AIP-STORAGE",
    category: "addons",
    defaultAppPublished: false,
    defaultSaleEligible: true,
    moduleKey: null,
    openHref: null,
    logoSrc: "/brand/aipify-storage-product-visual.svg",
    heroImagePath: "/brand/aipify-storage-product-visual.svg",
    accent: "violet",
    letter: "S",
    copy: {
      en: copy("Aipify Storage", "Shared capacity storage", "Storage capacity packs. Core owns publication, prices, and Stripe bindings."),
      no: copy("Aipify Lagring", "Delt lagringskapasitet", "Lagringspakker. Core eier publisering, priser og Stripe-bindinger."),
      sv: copy("Aipify Lagring", "Delad lagringskapacitet", "Lagringspaket. Core äger publicering, priser och Stripe-bindningar."),
      da: copy("Aipify Lagring", "Delt lagringskapacitet", "Lagringspakker. Core ejer publicering, priser og Stripe-bindinger."),
      pl: copy("Aipify Storage", "Współdzielona pojemność", "Pakiety pamięci. Core zarządza publikacją, cenami i powiązaniami Stripe."),
      uk: copy("Aipify Storage", "Спільна ємність сховища", "Пакети сховища. Core керує публікацією, цінами та Stripe."),
      es: copy("Aipify Storage", "Almacenamiento compartido", "Paquetes de almacenamiento. Core gestiona publicación, precios y enlaces Stripe."),
    },
  },
  {
    productKey: "faq_space_pack",
    sku: "AIP-FAQ-SPACE",
    category: "addons",
    defaultAppPublished: false,
    defaultSaleEligible: true,
    moduleKey: null,
    openHref: null,
    logoSrc: "/brand/faq-space-pack-product-visual.svg",
    heroImagePath: "/brand/faq-space-pack-product-visual.svg",
    accent: "indigo",
    letter: "F",
    copy: {
      en: copy("FAQ Space Pack", "Extra FAQ capacity", "FAQ capacity add-on. Core owns publication and Stripe price bindings."),
      no: copy("FAQ Space Pack", "Ekstra FAQ-kapasitet", "FAQ-kapasitetstillegg. Core eier publisering og Stripe-prisbindinger."),
      sv: copy("FAQ Space Pack", "Extra FAQ-kapacitet", "FAQ-kapacitetstillägg. Core äger publicering och Stripe-prisbindningar."),
      da: copy("FAQ Space Pack", "Ekstra FAQ-kapacitet", "FAQ-kapacitetstillæg. Core ejer publicering og Stripe-prisbindinger."),
      pl: copy("FAQ Space Pack", "Dodatkowa pojemność FAQ", "Dodatek pojemności FAQ. Core zarządza publikacją i Stripe."),
      uk: copy("FAQ Space Pack", "Додаткова ємність FAQ", "Додаток ємності FAQ. Core керує публікацією та Stripe."),
      es: copy("FAQ Space Pack", "Capacidad FAQ extra", "Complemento de capacidad FAQ. Core gestiona publicación y Stripe."),
    },
  },
  {
    productKey: "product_space_pack",
    sku: "AIP-PRODUCT-SPACE",
    category: "addons",
    defaultAppPublished: false,
    defaultSaleEligible: true,
    moduleKey: null,
    openHref: null,
    logoSrc: "/brand/product-space-pack-product-visual.svg",
    heroImagePath: "/brand/product-space-pack-product-visual.svg",
    accent: "emerald",
    letter: "P",
    copy: {
      en: copy("Product Space Pack", "Extra product capacity", "Product capacity add-on for seller programs. Core owns publication and Stripe bindings."),
      no: copy("Product Space Pack", "Ekstra produktkapasitet", "Produktkapasitetstillegg for selgerprogram. Core eier publisering og Stripe-bindinger."),
      sv: copy("Product Space Pack", "Extra produktkapacitet", "Produktkapacitetstillägg för säljarprogram. Core äger publicering och Stripe-bindningar."),
      da: copy("Product Space Pack", "Ekstra produktkapacitet", "Produktkapacitetstillæg til sælgerprogrammer. Core ejer publicering og Stripe-bindinger."),
      pl: copy("Product Space Pack", "Dodatkowa pojemność produktów", "Dodatek pojemności produktów. Core zarządza publikacją i Stripe."),
      uk: copy("Product Space Pack", "Додаткова ємність продуктів", "Додаток ємності продуктів. Core керує публікацією та Stripe."),
      es: copy("Product Space Pack", "Capacidad de producto extra", "Complemento de capacidad de producto. Core gestiona publicación y Stripe."),
    },
  },
  {
    productKey: "kompis_web_extra_domain",
    sku: "AIP-WEB-EXTRA-DOMAIN",
    category: "addons",
    defaultAppPublished: false,
    defaultSaleEligible: true,
    moduleKey: null,
    openHref: null,
    logoSrc: "/brand/extra-domain-product-visual.svg",
    heroImagePath: "/brand/extra-domain-product-visual.svg",
    accent: "violet",
    letter: "D",
    copy: {
      en: copy("Extra domain", "Additional Kompis Web domain", "Extra domain seat for Kompis Web. Requires Kompis Web. Core owns publication and Stripe bindings."),
      no: copy("Ekstra domene", "Ekstra Kompis Web-domene", "Ekstra domenelisens for Kompis Web. Krever Kompis Web. Core eier publisering og Stripe-bindinger."),
      sv: copy("Extra domän", "Extra Kompis Web-domän", "Extra domänplats för Kompis Web. Kräver Kompis Web. Core äger publicering och Stripe-bindningar."),
      da: copy("Ekstra domæne", "Ekstra Kompis Web-domæne", "Ekstra domænesæde til Kompis Web. Kræver Kompis Web. Core ejer publicering og Stripe-bindinger."),
      pl: copy("Extra domain", "Dodatkowa domena Kompis Web", "Dodatkowa domena Kompis Web. Wymaga Kompis Web. Core zarządza publikacją i Stripe."),
      uk: copy("Extra domain", "Додатковий домен Kompis Web", "Додатковий домен Kompis Web. Потребує Kompis Web. Core керує публікацією та Stripe."),
      es: copy("Extra domain", "Dominio Kompis Web adicional", "Dominio adicional para Kompis Web. Requiere Kompis Web. Core gestiona publicación y Stripe."),
    },
  },
  {
    productKey: "kompis_bedrift_extra_employee",
    sku: "AIP-BEDRIFT-EXTRA-SEAT",
    category: "addons",
    defaultAppPublished: false,
    defaultSaleEligible: true,
    moduleKey: null,
    openHref: null,
    logoSrc: "/brand/extra-employee-product-visual.svg",
    heroImagePath: "/brand/extra-employee-product-visual.svg",
    accent: "indigo",
    letter: "E",
    copy: {
      en: copy("Extra employee license", "Additional Kompis Bedrift seat", "Extra employee seat for Kompis Bedrift. Requires Kompis Bedrift. Core owns publication and Stripe bindings."),
      no: copy("Ekstra ansattlisens", "Ekstra Kompis Bedrift-sete", "Ekstra ansattlisens for Kompis Bedrift. Krever Kompis Bedrift. Core eier publisering og Stripe-bindinger."),
      sv: copy("Extra medarbetarlicens", "Extra Kompis Bedrift-plats", "Extra medarbetarplats för Kompis Bedrift. Kräver Kompis Bedrift. Core äger publicering och Stripe-bindningar."),
      da: copy("Ekstra medarbejderlicens", "Ekstra Kompis Bedrift-sæde", "Ekstra medarbejdersæde til Kompis Bedrift. Kræver Kompis Bedrift. Core ejer publicering og Stripe-bindinger."),
      pl: copy("Extra employee license", "Dodatkowe stanowisko Kompis Bedrift", "Dodatkowe stanowisko Kompis Bedrift. Wymaga Kompis Bedrift. Core zarządza publikacją i Stripe."),
      uk: copy("Extra employee license", "Додаткове місце Kompis Bedrift", "Додаткове місце Kompis Bedrift. Потребує Kompis Bedrift. Core керує публікацією та Stripe."),
      es: copy("Extra employee license", "Licencia de empleado Kompis Bedrift", "Asiento adicional de Kompis Bedrift. Requiere Kompis Bedrift. Core gestiona publicación y Stripe."),
    },
  },
];

export function getCanonicalProduct(productKey: string): CanonicalProductDefinition | null {
  return CANONICAL_PRODUCT_REGISTRY.find((p) => p.productKey === productKey) ?? null;
}
