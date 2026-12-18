#!/usr/bin/env python3
"""Apply public website commercial copy V1 to marketing.json for active public locales."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCALES = ("en", "no", "sv", "da", "pl", "uk", "es")

from importlib.machinery import SourceFileLoader

def _load(name: str, filename: str):
    return SourceFileLoader(name, str(ROOT / "scripts" / filename)).load_module()

_EN_MAP = _load("public_commercial_en_map", "public-commercial-content-v1-en-map.py").EN
_SV_DA = _load("public_commercial_sv_da", "public-commercial-content-v1-locale-maps.py")
_PL = _load("public_commercial_pl", "public-commercial-content-v1-locale-maps-rest.py").PL
_UK = _load("public_commercial_uk", "public-commercial-content-v1-locale-maps-uk-es.py").UK
_ES = _load("public_commercial_es", "public-commercial-content-v1-locale-maps-es.py").ES
_LOCALE_MAPS = {
    "en": _EN_MAP,
    "sv": _SV_DA.SV,
    "da": _SV_DA.DA,
    "pl": _PL,
    "uk": _UK,
    "es": _ES,
}


def map_strings(obj, mapping: dict[str, str]):
    if isinstance(obj, dict):
        return {k: map_strings(v, mapping) for k, v in obj.items()}
    if isinstance(obj, list):
        return [map_strings(v, mapping) for v in obj]
    if isinstance(obj, str):
        return mapping.get(obj, obj)
    return obj


def helper(locale: str) -> str:
    return "Kompis" if locale in {"no", "sv", "da"} else "Buddy"


def web(locale: str) -> str:
    return f"{helper(locale)} Web"


def nordic(locale: str) -> bool:
    return locale in {"no", "sv", "da"}


COPY: dict[str, dict] = {}


COPY["no"] = {
    "home": {
        "meta": {
            "title": "Kompis Web – hjelp kundene dine på nettsiden | Aipify",
            "description": "Gi nettsiden din en Kompis som hjelper kundene dine. Kompis svarer på spørsmål, veileder besøkende og hjelper dem å finne informasjonen de trenger.",
        },
        "nav": {
            "product": "Produkt",
            "salesPartner": "Sales Partner",
            "how": "Slik fungerer det",
            "pricing": "Priser",
            "faq": "Spørsmål og svar",
            "login": "Logg inn",
            "startFree": "Start gratis",
            "becomeSeller": "Bli selger for Aipify",
            "language": "Språk",
            "languageMenu": "Velg språk",
            "languageSwitchFailed": "Språkbytte feilet. Prøv igjen.",
        },
        "hero": {
            "eyebrow": "AIPIFY KOMPIS WEB",
            "titleBefore": "Gi nettsiden din en Kompis som hjelper kundene dine.",
            "titleHighlight": "",
            "subtitle": "Kompis svarer på spørsmål, veileder besøkende og hjelper kundene dine med å finne informasjonen de trenger.",
            "benefit": "Gi kundene bedre service og frigjør tid til det som er viktig for bedriften din.",
            "primaryCta": "Start gratis",
            "secondaryCta": "Se hvordan det fungerer",
            "contactCta": "Kontakt oss",
            "trustNoCard": "Ingen betalingskort kreves",
            "trustSetup": "Koble til nettsiden når du er klar",
            "trustFreeQuota": "{quota} gratis svar totalt per nettside",
            "mascotAlt": "Aipify Kompis",
        },
        "signupCard": {
            "title": "Opprett gratis konto",
            "emailLabel": "Jobb-e-post",
            "emailPlaceholder": "navn@firma.example",
            "websiteLabel": "Nettadresse",
            "websitePlaceholder": "example.com",
            "websiteOptional": "valgfritt",
            "companyLabel": "Firmanavn",
            "companyPlaceholder": "Firmanavn",
            "languageLabel": "Språk",
            "submit": "Fortsett registreringen",
            "continueHint": "Fortsett registreringen med opplysningene du har fylt inn. Du kan koble til nettsiden din når du er klar. Du trenger ikke betalingskort for gratisplanen.",
            "loginPrompt": "Har du allerede en konto? Logg inn.",
            "errorRequired": "Fyll ut alle obligatoriske felt.",
            "errorEmail": "Skriv inn en gyldig jobb-e-post.",
            "errorWebsite": "Skriv inn en gyldig nettstedsadresse, for eksempel example.com.",
        },
        "benefits": {
            "title": "Dette får du med Kompis Web",
            "items": [
                {"title": "Hjelp kundene dine", "body": "Gi besøkende nyttige svar basert på informasjonen du har godkjent."},
                {"title": "Kjenner nettsiden din", "body": "Kompis hjelper besøkende med å finne frem på nettsiden."},
                {"title": "Snakker flere språk", "body": "Hjelp kunder på de tilgjengelige språkene."},
                {"title": "Du har kontrollen", "body": "Du bestemmer hvilken informasjon Kompis kan bruke."},
                {"title": "Enkelt å komme i gang", "body": "Koble til nettsiden din og tilpass Kompis til bedriften."},
            ],
        },
        "moreProducts": {
            "title": "Flere muligheter med Aipify",
            "subtitle": "Oppdag løsninger som hjelper bedriften din med salg, kunder og arbeidshverdagen.",
            "salesPartnerTitle": "Sales Partner",
            "salesPartnerBody": "Bygg og administrer ditt eget selgernettverk. Samle produkter, salgsoppfølging og provisjoner på ett sted.",
            "salesPartnerCta": "Utforsk Sales Partner",
            "sellerTitle": "Bli selger for Aipify",
            "sellerBody": "Hjelp bedrifter med å oppdage smarte digitale løsninger og tjen provisjon på salgene dine.",
            "sellerCta": "Søk om å bli selger",
        },
        "how": {
            "title": "Slik kommer du i gang med Kompis Web",
            "intro": "Gjør informasjonen på nettsiden din enklere å finne, og hjelp besøkende når de har spørsmål.",
            "steps": [
                {"title": "Koble til nettsiden din", "body": "Legg til nettsiden Kompis skal hjelpe kundene dine på."},
                {"title": "Gi Kompis kunnskap", "body": "Gjennomgå og godkjenn informasjonen Kompis skal bruke."},
                {"title": "Tilpass din Kompis", "body": "Gjør hjelperen klar for nettsiden og merkevaren din."},
                {"title": "Hjelp kundene dine", "body": "Følg samtalene og forbedre kunnskapen etter behov."},
            ],
        },
        "demo": {
            "title": "Se hvordan Kompis Web fungerer",
            "subtitle": "Slik kan en samtale med Kompis se ut på nettsiden din.",
            "illustrationBadge": "Eksempel",
            "widgetTitle": "På nettsiden din",
            "widgetStatus": "På nett",
            "widgetVisitor": "Hvor finner jeg informasjon om produktene deres?",
            "widgetReply": "Jeg hjelper deg gjerne! Du finner produktinformasjon på produktsidene. Hva ønsker du å vite mer om?",
            "controlTitle": "Ditt kontrollsenter",
            "controlBody": "Gjennomgå kunnskapen, tilpass utseendet og følg opp samtalene.",
            "controlItems": [
                "Kunnskap og spørsmål",
                "Nettside og tilkobling",
                "Utseende",
                "Samtaler",
            ],
        },
        "pricing": {
            "title": "Start gratis. Oppgrader når du trenger flere svar.",
            "subtitle": "Velg abonnementet som passer nettsiden din. Du kan starte gratis og oppgradere når du trenger mer kapasitet.",
            "plannedNote": "Ikke tilgjengelig for bestilling nå. Kontakt oss, eller opprett konto – du kan velge abonnement når bestilling er tilgjengelig.",
            "free": {
                "badge": "Ingen kort kreves",
                "name": "Gratis",
                "quota": "{quota} gratis svar totalt per nettside",
                "price": "NOK 0",
                "features": [
                    "{quota} gratis svar totalt per nettside",
                    "Ingen betalingskort og ingen automatisk fornyelse",
                    "Koble til nettsiden når du er klar",
                ],
                "cta": "Start gratis",
                "quotaUnit": "gratis svar totalt per nettside",
                "noCardPill": "Ingen betalingskort kreves",
            },
            "paid": {
                "name": "Standard",
                "quota": "{quota} svar hver måned",
                "priceMonthly": "{currency} {amount} / måned",
                "priceAnnual": "{currency} {amount} / år",
                "features": [
                    "{quota} svar hver måned",
                    "Samme Kompis Web-produkt med mer kapasitet",
                    "Opprett konto – du kan velge abonnement når bestilling er tilgjengelig",
                ],
                "cta": "Opprett konto",
                "checkoutUnavailable": "Ikke tilgjengelig for bestilling nå.",
                "tagline": "For voksende nettsteder",
                "quotaUnit": "svar hver måned",
                "priceNote": "eks. mva",
                "badge": "ANBEFALT START",
            },
            "asideTitle": "Enkle pakker for nettsiden din",
            "asideBody": "Tre Kompis Web-pakker — samme produkt, ulik kapasitet.",
            "pro": {
                "name": "Pro",
                "tagline": "For nettsteder med høy trafikk",
                "quota": "{quota} svar hver måned",
                "quotaUnit": "svar hver måned",
                "priceMonthly": "{currency} {amount} / måned",
                "priceAnnual": "{currency} {amount} / år",
                "priceNote": "eks. mva",
                "features": [
                    "{quota} svar hver måned",
                    "Samme Kompis Web-produkt med høyeste listede kapasitet",
                    "Opprett konto – du kan velge abonnement når bestilling er tilgjengelig",
                ],
                "cta": "Opprett konto",
                "checkoutUnavailable": "Ikke tilgjengelig for bestilling nå.",
            },
        },
        "faq": {
            "title": "Spørsmål og svar",
            "items": [
                {
                    "question": "Hvordan kommer jeg i gang med Kompis Web?",
                    "answer": "Opprett en konto, legg til nettsiden din og følg veiledningen for å gi Kompis kunnskap og gjøre hjelperen klar.",
                },
                {
                    "question": "Hvordan installerer jeg Kompis på nettsiden min?",
                    "answer": "Kompis hjelper deg med å koble til nettsiden. Følg installasjonsveiledningen i kontoen din for den løsningen du bruker.",
                },
                {
                    "question": "Hvordan vet Kompis hva den skal svare?",
                    "answer": "Kompis bruker informasjonen du har godkjent for nettsiden din. Du kan gjennomgå og oppdatere kunnskapen når du trenger det.",
                },
                {
                    "question": "Hvilke språk kan Kompis hjelpe kundene mine på?",
                    "answer": "Kompis kan hjelpe på språkene som er tilgjengelige for løsningen din. Du velger språk i kontoen og i språkvelgeren på aipify.ai.",
                },
                {
                    "question": "Trenger jeg betalingskort for å starte gratis?",
                    "answer": "Nei, du trenger ikke betalingskort for gratisplanen.",
                },
                {
                    "question": "Hva skjer når jeg har brukt opp de gratis svarene?",
                    "answer": "Når gratiskvoten er brukt opp, kan du velge et abonnement med flere svar. Ingenting kjøpes automatisk.",
                },
                {
                    "question": "Hvordan tar Aipify vare på opplysningene mine?",
                    "answer": "Du finner informasjon om hvordan Aipify behandler opplysninger, tilgang og dine rettigheter i personvernerklæringen.",
                },
                {
                    "question": "Kan jeg bruke flere av Aipifys løsninger?",
                    "answer": "Du kan utforske de tilgjengelige løsningene og velge det som passer bedriften din.",
                },
            ],
        },
        "finalCta": {
            "title": "Klar til å gi nettsiden din en Kompis?",
            "subtitle": "Kom i gang med {quota} gratis svar. Du kan oppgradere når nettsiden trenger flere svar.",
            "primary": "Start gratis",
            "secondary": "Kontakt oss",
        },
        "footer": {
            "faq": "Spørsmål og svar",
            "becomeSeller": "Bli selger for Aipify",
        },
        "growthPartners": {
            "title": "Bli selger for Aipify",
            "body": "Hjelp bedrifter med å oppdage smarte digitale løsninger og tjen provisjon på salgene dine. Vi gir deg opplæring og salgsverktøyene du trenger for å komme i gang.",
            "commissionNote": "Gratis å søke. Ingen registreringsavgift.",
            "cta": "Søk om å bli selger",
            "learnMore": "Les om selgerprogrammet",
            "certifiedPartnerCta": "",
            "certifiedPartnerNote": "",
        },
        "start": {
            "errorExists": "Vi kunne ikke opprette kontoen. Logg inn hvis du allerede har en konto, eller prøv igjen.",
            "collectSubtitle": "Fyll inn opplysningene for å starte. Du kan koble til nettsiden når du er klar. Ingen betalingskort kreves.",
            "continue": "Fortsett registreringen",
        },
    },
    "sp": {
        "eyebrow": "AIPIFY SALES PARTNER",
        "title": "Hvorfor selge alene når du kan bygge ditt eget salgsteam?",
        "subtitle": "Bygg, administrer og utvikle ditt eget selgernettverk med en komplett salgsløsning.",
        "heroBody": "Rekrutter selgere, bestem provisjonsvilkårene dine og samle produkter, salgsopplæring, markedsføring og salgsoppfølging på ett sted.",
        "tagline": "Dine produkter. Dine selgere. Dine vilkår.",
        "primaryCta": "Bygg ditt salgsteam",
        "secondaryCta": "Se hvordan det fungerer",
        "salesContactCta": "Snakk med oss",
        "networkTitle": "Dine produkter. Dine selgere.",
        "networkBody": "Bygg et selgernettverk rundt dine egne produkter og tjenester, uansett hvordan du når kundene dine.",
        "benefitsTitle": "Alt du trenger for å bygge ditt salgsteam",
        "benefitsIntro": "Samle det du trenger for å rekruttere, lære opp og følge opp selgerne dine.",
        "featureItems": [
            {"title": "Dine egne selgere", "body": "Inviter og administrer ditt eget selgernettverk."},
            {"title": "Dine produkter", "body": "Bestem hvilke produkter og tjenester selgerne dine skal selge."},
            {"title": "Provisjon", "body": "Bestem provisjonen for produktene dine og hold oversikt over utbetalinger."},
            {"title": "Salgsopplæring", "body": "Gi selgerne kunnskapen de trenger gjennom kurs og salgsmateriell."},
            {"title": "Markedsføring", "body": "Del bannere, produktbilder og salgsmateriell under din egen merkevare."},
            {"title": "Personlige salgslenker", "body": "Gi selgerne egne lenker slik at salg kan knyttes til riktig selger."},
            {"title": "Din rekrutteringsside", "body": "Presenter bedriften din og gjør det enkelt for nye selgere å søke."},
            {"title": "Salg og resultater", "body": "Følg salgsaktiviteten, resultatene og provisjonene dine."},
            {"title": "Kommunikasjon", "body": "Hold kontakten med selgerne dine og del viktig informasjon."},
        ],
        "segmentsTitle": "For deg som ønsker å øke salget",
        "segmentsIntro": "Bygg et selgernettverk rundt dine egne produkter og tjenester, uansett hvordan du når kundene dine.",
        "segmentEcommerceTitle": "Nettbutikker",
        "segmentEcommerce": "Nå ut til flere kunder med selgere og ambassadører som kan presentere produktene dine.",
        "segmentCreatorsTitle": "Merkevarer og innholdsskapere",
        "segmentCreators": "Bygg et eget nettverk rundt merkevaren din og det du selv tilbyr.",
        "segmentBusinessTitle": "Bedrifter og tjenesteleverandører",
        "segmentBusiness": "Bygg et salgsteam rundt tjenestene og produktene bedriften din tilbyr.",
        "howTitle": "Slik fungerer det",
        "howSteps": [
            {"title": "Legg til produktene dine", "body": "Opprett eller hent inn produktene og tjenestene selgerne dine skal tilby."},
            {"title": "Bestem provisjonen", "body": "Velg provisjonsvilkårene for produktene og variantene dine."},
            {"title": "Presenter bedriften din", "body": "Opprett en rekrutteringsside med din egen merkevare."},
            {"title": "Rekrutter selgere", "body": "Inviter nye selgere, motta søknader og godkjenn dem når du er klar."},
            {"title": "Gjør selgerne klare", "body": "Del opplæring, markedsmateriell og personlige salgslenker."},
            {"title": "Følg salget ditt", "body": "Få oversikt over salg, provisjoner og utbetalinger."},
        ],
        "experienceTitle": "Én løsning for deg og selgerne dine",
        "experienceBody": "Du styrer salgsprogrammet ditt. Selgerne får verktøyene de trenger for å gjøre en god jobb.",
        "experienceAdminTitle": "For bedriften din",
        "experienceAdminBody": "Administrer produktene, selgerne, provisjonene og markedsføringen fra bedriftens panel.",
        "experienceAdminPoints": [
            "Produkter og provisjon",
            "Invitasjoner og selgerplasser",
            "Rekruttering og opplæring",
            "Salg og resultater",
            "Kommunikasjon og markedsmateriell",
        ],
        "experienceSellerTitle": "For selgerne dine",
        "experienceSellerBody": "Gi selgerne sitt eget panel med produktene de har tilgang til, salgsverktøy og oversikt over egne resultater.",
        "experienceSellerPoints": [
            "Personlige salgslenker",
            "Produkter og salgsmateriell",
            "Kurs og produktkunnskap",
            "Egne salg og provisjoner",
            "Meldinger og informasjon",
        ],
        "kompisHelp": "Få hjelp av Kompis når du skal sette opp salgsprogrammet ditt.",
        "integrationsTitle": "Koble sammen løsningene du bruker",
        "integrationsIntro": "Bruk de tilgjengelige integrasjonene for å gjøre produkt- og salgsoppfølging enklere. Du kan også legge til produkter i Aipify der produktet støtter det.",
        "shopifyStatus": "Integrasjonen er ikke tilgjengelig ennå.",
        "wooCommerceStatus": "Integrasjonen er ikke tilgjengelig ennå.",
        "illustrationBadge": "Eksempel",
        "calculatorTitle": "Se salgspotensialet ditt",
        "calculatorSubtitle": "Se hva et selgernettverk kan bety for bedriften din.",
        "calculatorSellers": "Antall selgere",
        "calculatorSales": "Salg per selger per måned",
        "calculatorAov": "Gjennomsnittlig salgsverdi",
        "calculatorCommission": "Provisjon (%)",
        "calculatorGross": "Omsetning per måned",
        "calculatorAnnual": "Omsetning per år ved samme aktivitetsnivå",
        "calculatorCommissionCost": "Provisjon per måned",
        "calculatorAfterCommission": "Etter provisjon, før øvrige kostnader",
        "calculatorDisclaimer": "Regneeksempel basert på dine egne tall. Beløpene er ikke en inntektsprognose eller beregnet fortjeneste. Skatter, refusjoner og andre kostnader er ikke trukket fra.",
        "calculatorInvalid": "Fyll inn gyldige tall for å se regneeksempelet.",
        "calculatorExample10": "Eksempel: 10 selgere",
        "calculatorExample50": "Eksempel: 50 selgere",
        "plansTitle": "Velg pakken som passer salgsteamet ditt",
        "plansSubtitle": "Velg antall aktive selgerplasser som passer bedriften din. Når salgsteamet vokser, kan du velge en større pakke der oppgradering er tilgjengelig.",
        "plansFeatureSame": "Du får verktøyene til å rekruttere selgere, dele salgslenker og følge opp salg og provisjoner.",
        "plansFeatureCapacity": "Opptil {count} aktive selgere",
        "plansInterestCta": "Se pakken",
        "plansUnavailableNote": "Ikke tilgjengelig for bestilling nå. Kontakt oss, så hjelper vi deg med neste steg.",
        "plansPriceUnavailable": "Prisen vises når den er publisert.",
        "plansYearSuffix": "/ år",
        "benefitCommission": "Bestem provisjonen for produktene dine og hold oversikt over utbetalinger.",
        "kompisTitle": "Hjelp fra Kompis",
        "kompisBody": "Spør Kompis om produktene, pakkene og hvordan du kommer i gang.",
        "faqTitle": "Spørsmål og svar om Sales Partner",
        "faqs": [
            {"q": "Hva er Sales Partner?", "a": "Sales Partner er en salgsløsning for bedrifter som ønsker å bygge sitt eget selgernettverk. Du bestemmer hvilke produkter og tjenester selgerne dine skal tilby, og følger opp salg og provisjoner fra bedriftens panel."},
            {"q": "Hvilke bedrifter passer Sales Partner for?", "a": "Løsningen passer bedrifter som ønsker å nå flere kunder gjennom egne selgere, ambassadører eller samarbeidspartnere."},
            {"q": "Må jeg ha en nettbutikk?", "a": "Nei, dersom produktene dine kan administreres direkte i Aipify. Du kan bruke integrasjonene som er tilgjengelige for bedriften din."},
            {"q": "Hvordan rekrutterer jeg selgere?", "a": "Du kan invitere personer du ønsker å samarbeide med, og ta imot søknader gjennom bedriftens rekrutteringsside når den er publisert. Du bestemmer hvem du vil godkjenne."},
            {"q": "Kan jeg bestemme provisjonen selv?", "a": "Ja, du bestemmer provisjonsvilkårene for produktene dine innenfor funksjonene løsningen støtter. Selgerne skal kunne se hvilke vilkår som gjelder."},
            {"q": "Får selgerne mine sitt eget selgerpanel?", "a": "Ja, godkjente selgere får tilgang til sitt eget panel, der de ser produktene, verktøyene og resultatene som gjelder deres salgsarbeid."},
            {"q": "Kan jeg lage egne salgskurs?", "a": "Du kan gi selgerne produktkunnskap og opplæring med kurs bedriften din publiserer, når kursfunksjonen er tilgjengelig for kontoen din."},
            {"q": "Kan jeg bruke min egen logo og mitt eget markedsmateriell?", "a": "Ja, du kan presentere bedriften din med egen merkevare og dele markedsmateriell med selgerne dine."},
            {"q": "Hvordan følger jeg opp salg og provisjoner?", "a": "Du får oversikt over salgene som er registrert og hvilke provisjoner som skal følges opp. Eventuelle refusjoner og tilbakeførte betalinger vises i tråd med salgs- og provisjonsvilkårene."},
            {"q": "Kan jeg oppgradere når jeg trenger flere selgere?", "a": "Du kan velge en større pakke når den er tilgjengelig for bedriften din. Antall aktive selgerplasser følger abonnementet ditt."},
            {"q": "Hvilke integrasjoner kan jeg bruke?", "a": "Du finner de tilgjengelige integrasjonene i oversikten på denne siden. Integrasjoner som ikke er klare, vises som ikke tilgjengelige ennå."},
            {"q": "Hvordan kjøper jeg Sales Partner?", "a": "Sales Partner er ikke tilgjengelig for bestilling akkurat nå. Kontakt oss, så hjelper vi deg med neste steg."},
            {"q": "Hvordan kan Kompis hjelpe meg?", "a": "Spør Kompis om produktene, pakkene og hvordan du kommer i gang. I bedriftens panel kan Kompis hjelpe med funksjonene som er tilgjengelige for kontoen din."},
        ],
        "trustTitle": "Du har kontroll over salgsprogrammet ditt",
        "trustBody": "Bedriften din administrerer hvilke selgere som får tilgang og hvilken informasjon de kan bruke.",
        "trustPoints": [
            "Rollebasert tilgang — Du styrer hvem som skal ha tilgang til bedriftens salgsprogram.",
            "Dine selgere, dine vilkår — Du bestemmer hvilke produkter og vilkår som gjelder for selgerne dine.",
            "Personvern — Les hvordan vi behandler opplysninger og ivaretar rettighetene dine.",
            "Tydelige avtaler — Se gjeldende vilkår og informasjon om databehandling.",
        ],
        "finalTitle": "Klar til å bygge ditt eget salgsteam?",
        "finalBody": "Velg løsningen som passer bedriften din, og gjør det enklere å rekruttere og følge opp selgerne dine. Kompis hjelper deg gjerne videre.",
        "finalCta": "Se pakkene",
        "distinctFromGrowth": "",
        "seoTitle": "Bygg ditt eget salgsteam med Sales Partner | Aipify",
        "seoDescription": "Bygg, administrer og utvikle ditt eget selgernettverk med Sales Partner. Dine produkter. Dine selgere. Dine vilkår.",
    },
    "seller": {
        "meta": {
            "title": "Bli selger for Aipify | Aipify",
            "description": "Bli selger for Aipify. Din innsats. Dine muligheter. Søk gratis, fullfør opplæring og tjen provisjon på kvalifiserte salg.",
        },
        "hero": {
            "eyebrow": "AIPIFYS SELGERPROGRAM",
            "headline": "Bli selger for Aipify",
            "copy": "Hjelp bedrifter med å oppdage smarte digitale løsninger, bygg dine egne kunderelasjoner og tjen provisjon på salgene dine.",
            "freeBadge": "Gratis å søke",
            "primaryCta": "Bli selger for Aipify",
            "secondaryCta": "Se hvordan det fungerer",
            "secondaryHeadline": "Din innsats. Dine muligheter.",
            "keyPoints": [
                {"text": "Gratis å søke"},
                {"text": "Ditt eget selgerpanel"},
                {"text": "Salgsopplæring og sertifisering"},
                {"text": "Personlige salgslenker"},
                {"text": "Markedsmateriell"},
                {"text": "Veiledning fra Aipify"},
            ],
        },
        "form": {
            "title": "Søk om å bli selger for Aipify",
            "intro": "Fortell oss litt om deg og virksomheten din. Vi vurderer søknaden din og gir deg beskjed om neste steg.",
            "stepAbout": "Om deg",
            "stepBusiness": "Virksomheten din",
            "stepAccount": "Konto og vilkår",
            "submit": "Send søknad",
            "successTitle": "Takk for søknaden!",
            "successBody": "Vi har mottatt den og gir deg beskjed om neste steg. Søknaden din er mottatt og venter på behandling.",
            "checkboxCertification": "Jeg forstår at jeg må gjennomføre nødvendig opplæring og sertifisering før jeg kan selge.",
            "signedInHint": "Velkommen tilbake! Vi knytter søknaden til kontoen din. Du trenger ikke opprette en ny konto.",
        },
        "benefits": {
            "title": "Alt du trenger for å komme i gang",
            "items": [
                {"icon": "commission", "title": "Tjen provisjon", "body": "Få avtalt provisjon når salgene dine oppfyller vilkårene."},
                {"icon": "academy", "title": "Aipify Sales Academy", "body": "Lær om produktene og gjennomfør nødvendig opplæring og sertifisering."},
                {"icon": "dashboard", "title": "Ditt eget selgerpanel", "body": "Hold oversikt over salgsaktiviteten, kundene og provisjonene dine."},
                {"icon": "links", "title": "Personlige salgslenker", "body": "Del produktene du har tilgang til gjennom dine personlige salgslenker."},
                {"icon": "marketing", "title": "Markedsmateriell", "body": "Bruk godkjente produktbilder, salgstekster og salgsressurser."},
                {"icon": "support", "title": "Vi hjelper deg", "body": "Få veiledning fra Aipify og spør Kompis hvis du lurer på noe."},
                {"icon": "flexible", "title": "Skap dine egne muligheter", "body": "Utvikle salgsarbeidet ditt gjennom et selvstendig samarbeid."},
                {"icon": "products", "title": "Produkter som hjelper bedrifter", "body": "Presenter digitale løsninger som kan gjøre arbeidshverdagen enklere for kundene dine."},
            ],
        },
        "products": {
            "title": "Produkter du kan selge",
            "body": "Som godkjent Aipify-selger får du tilgang til produktene du er autorisert til å selge, med produktinformasjon og salgsmateriell.",
            "items": [
                {
                    "name": "Kompis Web",
                    "body": "Gir besøkende hjelp til å finne informasjon på bedriftens nettside.",
                    "audience": "Bedrifter som vil hjelpe kundene sine på nettsiden.",
                    "benefits": "Svar på spørsmål, veiledning og enklere tilgang til godkjent informasjon.",
                    "href": "/",
                    "cta": "Utforsk Kompis Web",
                    "imageKey": "kompis-web",
                    "imageAlt": "Kompis Web",
                },
                {
                    "name": "Sales Partner",
                    "body": "En komplett salgsløsning for bedrifter som vil bygge sitt eget selgernettverk.",
                    "audience": "Bedrifter som vil bygge sitt eget salgsteam.",
                    "benefits": "Egne selgere, produkter, salgsoppfølging og provisjoner.",
                    "href": "/sales-partner",
                    "cta": "Utforsk Sales Partner",
                    "imageKey": "sales-partner",
                    "imageAlt": "Sales Partner",
                },
            ],
        },
        "journey": {
            "title": "Fra søknad til første salg",
            "steps": [
                {"title": "Søk gratis", "description": "Send inn søknaden din.", "icon": "nav.approvals"},
                {"title": "Lær med Aipify", "description": "Gjennomfør opplæringen du trenger for å kjenne produktene.", "icon": "comm.academy"},
                {"title": "Bli godkjent", "description": "Fullfør kravene til godkjenning og sertifisering.", "icon": "status.verified"},
                {"title": "Start salget", "description": "Bruk salgsverktøyene dine og bygg dine egne kunderelasjoner.", "icon": "sales.revenue"},
            ],
        },
        "commission": {
            "title": "Tjen provisjon på kvalifiserte salg",
            "intro": "Du tjener avtalt engangsprovisjon når et salg oppfyller vilkårene. Provisjonssatser og utbetaling følger den gjeldende selgeravtalen.",
            "rulesTitle": "Når opptjener du provisjon?",
            "rules": [
                "Månedsabonnement: Etter at kunden har gjennomført sin andre vellykkede betaling.",
                "Årsabonnement: Etter at kundens første årsbetaling er bekreftet.",
                "Engangskjøp: Etter bekreftet betaling som oppfyller salgsbetingelsene.",
                "Gratisabonnement: Gir ikke provisjon.",
                "Provisjonen er en engangsprovisjon. Du får ikke ny provisjon på fornyelser.",
                "Provisjon opptjenes på produktsalg, ikke ved å rekruttere andre selgere.",
                "Ved refusjon eller tilbakeført betaling kan provisjonen justeres i tråd med selgeravtalen.",
                "Utbetaling skjer etter gjeldende selgeravtale.",
            ],
            "lifecycleTitle": "Fra salg til utbetaling",
            "lifecycleStages": [
                "Salget registreres",
                "Provisjonen venter på at vilkårene oppfylles",
                "Provisjonen blir opptjent når kravene er oppfylt",
                "Utbetaling etter avtale",
            ],
            "calculator": {
                "title": "Se dine muligheter",
                "salesLabel": "Antall kvalifiserte salg per måned",
                "amountLabel": "Provisjon per salg ({currency})",
                "monthlyTotal": "Provisjon per måned",
                "annualTotal": "Provisjon per år ved samme aktivitet",
                "computeHint": "Skriv inn dine egne tall for å se et regneeksempel.",
                "invalid": "Fyll inn gyldige tall for å se regneeksempelet.",
                "disclaimer": "Regneeksempel, ikke en inntektsprognose. Faktisk provisjon følger gjeldende selgeravtale.",
            },
            "disclaimer": "Regneeksempel, ikke en inntektsprognose. Faktisk provisjon følger gjeldende selgeravtale.",
        },
        "portalPreview": {
            "title": "Ditt eget selgerpanel",
            "subtitle": "Når du er godkjent, finner du salgsverktøyene som er tilgjengelige for deg i selgerpanelet. Følg salgsarbeidet ditt og lær mer om produktene.",
            "chromeLabel": "Selgerpanel",
            "illustrationCaption": "Eksempel på selgerpanelet",
            "previewNote": "Eksempel på selgerpanelet. Tall og kunder vises ikke her.",
            "capabilities": [
                {"title": "Oversikt og resultater", "body": "Følg salgsarbeidet og resultatene dine.", "icon": "nav.dashboard"},
                {"title": "Kunder og salgsmuligheter", "body": "Hold oversikt over kunder og salgsmuligheter.", "icon": "sales.leads"},
                {"title": "Personlige salgslenker", "body": "Del produktene du kan selge med egne lenker.", "icon": "sales.referral"},
                {"title": "Produkter du kan selge", "body": "Se produktene du har tilgang til å selge.", "icon": "product.generic"},
                {"title": "Markedsmateriell", "body": "Bruk godkjente bilder og salgsressurser.", "icon": "comm.marketing"},
                {"title": "Kurs og sertifisering", "body": "Fullfør opplæring og sertifisering.", "icon": "comm.academy"},
                {"title": "Provisjon og utbetalinger", "body": "Følg provisjon og utbetalinger etter avtalen.", "icon": "sales.finance"},
                {"title": "Meldinger og hjelp", "body": "Få veiledning og spør Kompis hvis du lurer på noe.", "icon": "comm.support"},
            ],
        },
        "requirements": {
            "title": "Hvem kan bli selger?",
            "copy": "Selgerprogrammet er for deg som driver en registrert virksomhet og ønsker å representere Aipify profesjonelt. Du søker om å bli selger, gjennomfører nødvendig opplæring og oppfyller kravene til godkjenning før du kan begynne å selge.",
            "cards": [
                {"title": "Registrert virksomhet", "body": "Du driver gjennom en registrert virksomhet.", "icon": "product.kompis_business"},
                {"title": "Opplæring og godkjenning", "body": "Du fullfører nødvendig opplæring og sertifisering.", "icon": "status.verified"},
                {"title": "Profesjonell selger", "body": "Du følger selgervilkårene og gir kundene riktig informasjon om produktene.", "icon": "nav.security"},
            ],
        },
        "faq": {
            "title": "Spørsmål og svar",
            "items": [
                {"question": "Er det gratis å bli selger?", "answer": "Ja, det er gratis å søke om å bli selger for Aipify. Du må oppfylle kravene til godkjenning og opplæring før du kan selge."},
                {"question": "Må jeg ha et firma?", "answer": "Selgerprogrammet er for deg som driver gjennom en registrert virksomhet."},
                {"question": "Er dette en ansettelse?", "answer": "Programmet er et selvstendig, provisjonsbasert samarbeid. Dette er ikke en ansettelse."},
                {"question": "Hva kan jeg selge?", "answer": "Du kan selge Aipify-produktene som er godkjent for selgerprogrammet, når du har fått nødvendige salgsrettigheter."},
                {"question": "Når kan jeg begynne?", "answer": "Du kan begynne å selge når søknaden er godkjent og du har oppfylt kravene til opplæring og sertifisering."},
                {"question": "Hvordan tjener jeg provisjon?", "answer": "Du får avtalt engangsprovisjon på produktsalg som oppfyller selgervilkårene."},
                {"question": "Når opptjener jeg provisjon?", "answer": "For månedsabonnement opptjener du provisjon etter kundens andre vellykkede betaling, for årsabonnement etter første bekreftede årsbetaling. Engangskjøp følger produktets godkjente vilkår."},
                {"question": "Hva skjer hvis en kunde får refundert betalingen?", "answer": "En refusjon eller tilbakeført betaling kan påvirke provisjonen din i tråd med selgeravtalen."},
                {"question": "Får jeg salgsverktøy?", "answer": "Som godkjent selger får du tilgang til ditt eget selgerpanel med de salgsverktøyene som er tilgjengelige for deg: produkter, personlige salgslenker, markedsmateriell, opplæring og oversikt over egne salg og provisjoner."},
                {"question": "Hvordan får jeg hjelp?", "answer": "Spør Kompis om hjelp hvis du lurer på noe. Du kan også kontakte oss her på nettsiden."},
                {"question": "Hvordan søker jeg hvis jeg allerede har en Aipify-konto?", "answer": "Logg inn med kontoen din, så kan søknaden knyttes til den eksisterende kontoen din."},
                {"question": "Er inntekten garantert?", "answer": "Nei. Inntekten avhenger av salgene som oppfyller vilkårene og provisjonen i selgeravtalen."},
            ],
        },
        "support": {
            "title": "Vi hjelper deg i gang",
            "body": "Har du spørsmål om å bli selger? Spør Kompis eller ta kontakt med oss.",
            "cta": "Kontakt oss",
            "href": "/contact/support",
        },
        "finalCta": {
            "title": "Klar til å bli selger for Aipify?",
            "subtitle": "Ta det første steget i dag. Send inn søknaden din, så gir vi deg beskjed om hva som skjer videre.",
            "primary": "Søk om å bli selger",
            "secondary": "Kontakt oss",
        },
        "distinctFromSalesPartner": "Aipifys selgerprogram er for deg som vil selge Aipify-produkter. Sales Partner er for bedrifter som vil bygge sitt eget selgernettverk.",
    },
}


def deep_update(target: dict, patch: dict) -> None:
    for key, value in patch.items():
        if isinstance(value, dict) and isinstance(target.get(key), dict):
            deep_update(target[key], value)
        else:
            target[key] = value


def apply_locale(locale: str) -> None:
    path = ROOT / "locales" / locale / "marketing.json"
    data = json.loads(path.read_text())
    if locale == "no":
        pack = COPY["no"]
    elif locale in _LOCALE_MAPS:
        pack = map_strings(COPY["no"], _LOCALE_MAPS[locale])
    else:
        raise SystemExit(f"unsupported locale {locale}")
    home = pack["home"]
    sp = pack["sp"]
    seller = pack["seller"]

    kw = data.setdefault("kompisWebSales", {})
    deep_update(kw, {k: v for k, v in home.items() if k != "start"})
    if "start" in home:
        start = kw.setdefault("start", {})
        deep_update(start, home["start"])

    public = data.setdefault("publicPlatform", {})
    sales_partner = public.setdefault("salesPartner", {})
    deep_update(sales_partner, sp)

    redesign = data.setdefault("growthPartnersPageRedesign", {})
    deep_update(redesign, seller)

    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(f"updated {path.relative_to(ROOT)}")


def main() -> None:
    for locale in LOCALES:
        apply_locale(locale)


if __name__ == "__main__":
    main()
