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
    logoSrc: "/website-kompis/design-v1/brand/aipify-mark.svg",
    heroImagePath: "/brand/kompis-web-product-visual.png",
    accent: "violet",
    letter: "W",
    copy: {
      en: copy(
        "Buddy Web",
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
        "Buddy Web",
        "Odpowiedzi witryny z zatwierdzonych treści",
        "Aipify pomaga Twojej firmie szybciej udostępniać odwiedzającym informacje z własnej witryny na podstawie zatwierdzonych i dostępnych treści."
      ),
      uk: copy(
        "Buddy Web",
        "Відповіді сайту зі схваленого вмісту",
        "Aipify допомагає вашому бізнесу швидше надавати відвідувачам інформацію з власного сайту на основі схваленого та доступного вмісту."
      ),
      es: copy(
        "Buddy Web",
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
    logoSrc: "/website-kompis/design-v1/brand/aipify-mark.svg",
    heroImagePath: "/brand/kompis-bedrift-product-visual.png",
    accent: "indigo",
    letter: "B",
    copy: {
      en: copy(
        "Buddy Business",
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
        "Buddy Business",
        "Zatwierdzona wiedza wewnętrzna dla zespołów",
        "Aipify pomaga Twojej organizacji ułatwić znajdowanie, udostępnianie i używanie zatwierdzonej wiedzy wewnętrznej w zespole."
      ),
      uk: copy(
        "Buddy Business",
        "Схвалені внутрішні знання для команд",
        "Aipify допомагає вашій організації зробити схвалені внутрішні знання доступнішими для пошуку, обміну та використання в команді."
      ),
      es: copy(
        "Buddy Business",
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
    logoSrc: "/website-kompis/design-v1/brand/aipify-mark.svg",
    heroImagePath: null,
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
    logoSrc: "/website-kompis/design-v1/brand/aipify-mark.svg",
    heroImagePath: "/brand/design-pack-product-visual.png",
    accent: "violet",
    letter: "D",
    copy: {
      en: copy(
        "Aipify Design Pack",
        "Premium themes for Buddy Web — per website",
        "Unlock premium visitor themes for an active Buddy Web website after confirmed payment. Standard themes stay free. This add-on requires Buddy Web and is licensed per website."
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
        "Motywy premium Buddy Web — per witryna",
        "Odblokuj motywy premium dla odwiedzających na aktywnej witrynie Buddy Web po potwierdzonej płatności. Motywy standardowe pozostają darmowe. Dodatek wymaga Buddy Web i jest licencjonowany per witryna."
      ),
      uk: copy(
        "Aipify Design Pack",
        "Преміум-теми Buddy Web — на сайт",
        "Розблокуйте преміум-теми для відвідувачів активного сайту Buddy Web після підтвердженої оплати. Стандартні теми залишаються безкоштовними. Додаток потребує Buddy Web і ліцензується на сайт."
      ),
      es: copy(
        "Aipify Design Pack",
        "Temas premium de Buddy Web — por sitio",
        "Desbloquea temas premium para visitantes en un sitio Buddy Web activo tras el pago confirmado. Los temas estándar siguen siendo gratis. Este complemento requiere Buddy Web y se licencia por sitio."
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
];

export function getCanonicalProduct(productKey: string): CanonicalProductDefinition | null {
  return CANONICAL_PRODUCT_REGISTRY.find((p) => p.productKey === productKey) ?? null;
}
