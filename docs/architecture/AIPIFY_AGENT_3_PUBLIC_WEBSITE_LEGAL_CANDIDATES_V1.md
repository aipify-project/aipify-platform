# AIPIFY AGENT 3 — PUBLIC WEBSITE LEGAL CANDIDATES V1

Status: **CANDIDATE DRAFT — NOT BINDING**  
Date: 18.12.2026  
Owner review: **required before any public replacement**  
Published pages remain marked as drafts in `locales/*/legal-public.json`.

These candidates are complete working drafts for legal/owner review. They do **not** replace published pages, do **not** change consent evidence, and do **not** claim legal compliance.

Verified identity source: `lib/company/company.config.ts` / `publicLegalControllerFacts()`.

| Field | Value | Source |
|---|---|---|
| Legal name | Aipify Group AS | COMPANY_CONFIG |
| Org.nr | 937 978 960 | COMPANY_CONFIG |
| Address | Daniel Hansens gate 7, 5008 Bergen, Norway | COMPANY_CONFIG |
| Privacy / billing contact | contact@aipify.ai | COMPANY_CONFIG |
| Support | support@aipify.ai | COMPANY_CONFIG |
| Website | https://aipify.ai | COMPANY_CONFIG |

Missing facts are listed in `AIPIFY_AGENT_3_PUBLIC_WEBSITE_LEGAL_FACT_MATRIX_V1.text`. They are **not invented here**.

---

## /privacy — Personvernerklæring (candidate)

Denne personvernerklæringen beskriver hvordan Aipify behandler personopplysninger når du besøker nettsiden vår, oppretter konto eller bruker tjenestene våre. Her finner du informasjon om hvordan opplysningene brukes og hvilke rettigheter du har.

### 1. Hvem er ansvarlig for behandlingen?

Aipify Group AS, organisasjonsnummer 937 978 960, Daniel Hansens gate 7, 5008 Bergen, Norge, er behandlingsansvarlig for personopplysninger som gjelder besøk på aipify.ai, kontooppretting, faktureringsidentitet, support og plattformdrift.

Når Aipify behandler personopplysninger på vegne av en virksomhetskunde i kundens arbeidsområde, er kunden behandlingsansvarlig og Aipify databehandler etter dokumentert instruks. Se databehandleravtalen.

Kontakt: contact@aipify.ai

### 2. Hvilke opplysninger behandler vi?

Faktisk inventar som kan bekreftes i dagens tjeneste:

- Besøks- og tekniske data som trengs for å vise nettsiden, huske språkvalg og holde innlogging.
- Konto- og kontaktopplysninger du oppgir ved registrering, innlogging eller henvendelse.
- Autentiserings- og sikkerhetshendelser.
- Installasjons- og domenemetadata for tilkoblede nettsteder.
- Lisens-, avtale- og faktureringsstatus. Betalingskortdata behandles av betalingsleverandør når betaling er åpen; Aipify lagrer ikke kortdata i læringsminne.
- Selgersøknad og tilhørende virksomhetsopplysninger.
- Supportforespørsler og saksdialog.
- Kompis-samtaler, tilbakemeldinger og godkjent kunnskap i det omfang tjenesten faktisk lagrer dette for drift. Rå e-post, chat eller betalingsdata skal ikke lagres i læringsminne.
- Integrasjonsmetadata når en tilkobling er aktivert.

Vi skiller tjenestedata, godkjent kunnskap og læring. Læring bruker godkjent metadata, ikke private samtaler som treningsinnhold.

### 3. Hvorfor behandler vi opplysninger?

Vi behandler opplysninger for å:

- levere, sikre og feilsøke tjenesten
- autentisere brukere og beskytte kontoer
- drive lisensierte moduler
- sende nødvendige tjenestemeldinger
- behandle søknader, support og fakturering
- oppfylle lovpålagte plikter

Behandlingsgrunnlag avklares per aktivitet i juridisk gjennomgang. Typiske kandidater er avtale, berettiget interesse for sikkerhet og drift, samtykke der valgfri teknologi krever det, og rettslig plikt. Ingen generell påstand om eierskap til metadata.

Du skal ha oversikt over hvordan opplysninger om deg og virksomheten din brukes.

### 4. Hvem kan motta opplysninger?

Opplysninger kan deles med:

- Aipify Group AS og autoriserte medarbeidere med tjenstlig behov
- underdatabehandlere for hosting, autentisering, e-post og, når betaling er åpen, betaling
- offentlige myndigheter når loven krever det

Navngitt underleverandørliste, land/overføring og overføringsgrunnlag er **ikke publisert** før juridisk gjennomgang. Inntil da: contact@aipify.ai.

### 5. Hvor lenge lagrer vi opplysninger?

Konto- og konfigurasjonsdata beholdes mens avtalen er aktiv, og deretter i den perioden loven eller avtalen krever. Eksakte dagsantall per kategori er **ikke fastsatt i publisert tekst**. Sletting, eksport og backup følger dokumenterte kriterier etter juridisk gjennomgang. Lovpålagt revisjon, faktura og sikkerhetslogg kan ikke slettes på ubetinget forespørsel.

### 6. Hvordan beskytter vi opplysninger?

Bekreftede tiltak i dagens arkitektur:

- rollebasert tilgang
- kundeadskillelse
- menneskelig godkjenning for sensitive handlinger
- logging av sikkerhetsrelevante hendelser
- kryptering i transitt på offentlige HTTPS-endepunkter

Vi påstår ikke ISO-, SOC- eller andre navngitte sertifiseringer uten verifisering. Vi gir ikke absolutte sikkerhetsgarantier.

### 7. Dine rettigheter og valg

Etter gjeldende rett kan du be om innsyn, retting, sletting, begrensning, dataportabilitet eller innsigelse, og trekke samtykke der behandlingen bygger på samtykke. Du kan klage til Datatilsynet.

Kontakt: contact@aipify.ai

Rettighetene gjelder innenfor lovens vilkår. Vi sletter ikke lovpålagt audit, faktura eller sikkerhetslogg bare fordi det bes om sletting.

### 8. Informasjonskapsler

Se /cookies for faktiske teknologier og valg.

### 9. Endringer og kontakt

Denne kandidaten er versjon LEGAL-CANDIDATE-V1, 18.12.2026. Publisert side beholder utkastmerking til eier og juridisk ansvarlig godkjenner en versjon.

---

## /cookies — Informasjonskapsler (candidate)

Her forklarer vi hvilke informasjonskapsler og andre lagringsteknologier vi bruker, hvorfor vi bruker dem og hvordan du kan endre innstillingene dine.

### Hva er informasjonskapsler?

Informasjonskapsler er små data som lagres i nettleseren. De kan blant annet brukes til å huske innlogging og innstillinger.

### Dette bruker vi

Bekreftet i publisert utkast og kodegjennomgang, men **full runtime-inventar er ikke eiergodkjent**:

- nødvendige økt- og innloggingskapsler
- språkvalg
- sessionStorage/localStorage for legitim skjemaflyt, uten personopplysninger i URL

Widget, innlogget/utlogget tilstand, samtykke før/etter og eventuelle analyseverktøy må verifiseres i runtime før bindende publisering. Vi antar ikke at kun førstepart eller ingen analyse finnes.

### Dine personvernvalg

Du kan åpne personverninnstillingene for å endre valgene dine, der en slik handling faktisk finnes. Nødvendige kapsler kreves for innlogging. Valgfri analyse, om den aktiveres, skal bare kjøre etter dokumentert samtykke, med like tilgjengelig avvisning og aksept, og enkel tilbaketrekking.

Kontakt: contact@aipify.ai  
Personvern: /privacy

---

## /subscription-refund — Abonnement, betaling og refusjon (candidate)

Her finner du informasjon om abonnementene våre, betaling, fornyelse, oppsigelse og refusjon.

### Hvem leverer tjenesten?

Aipify Group AS, organisasjonsnummer 937 978 960, Daniel Hansens gate 7, 5008 Bergen. Fakturakontakt: contact@aipify.ai.

### Priser og betalingsperioder

Priser, valuta, kvoter og perioder følger den publiserte katalogen. Manglende pris vises som utilgjengelig. Denne kandidaten dupliserer ikke katalogpriser.

### Betaling og kvittering

Betalt bestilling er **ikke åpen** i dagens offentlige reise. Når bestilling åpnes, skal pris og periode vises før bekreftelse. Betalingsmåter, trekk tidspunkt, faktura og kvittering følger den aktiverte betalingsflyten. Denne kandidaten påstår ikke at kassen er live.

### Fornyelse og endring av abonnement

Du får informasjon om prisen og betalingsperioden før du bestiller. Fornyelse, oppgradering, nedgradering og prisendring følger godkjent avtale når den er publisert.

### Oppsigelse

Administrator sier opp eller endrer plan i faktureringsinnstillinger når kontrollene er tilgjengelige. Hvis handlingen ikke er tilgjengelig i arbeidsområdet, bruk contact@aipify.ai. Oppsigelse stopper fremtidige trekk etter avtalen og sletter ikke konfigurasjonen.

### Manglende betaling

Tjenesten kan pauses etter manglende betaling. Karenstid, varsel og gjenåpning følger gjeldende avtale. Eksakt karenstid er **ikke publisert** før juridisk bekreftelse. License Center beskriver 3 kalenderdagers grace i produktregelen; dette må avstemmes juridisk før bindende tekst.

### Refusjon

Refusjon følger signert avtale og ufravikelig lov, inkludert forbrukerrett der den gjelder. B2B kan ha andre rettigheter. Frister og beløp publiseres etter juridisk gjennomgang. Ingen ny ensidig avtale innføres her.

### Spørsmål om faktura eller abonnement?

contact@aipify.ai

---

## /dpa — Databehandleravtale (candidate)

Når Aipify behandler personopplysninger på vegne av en virksomhet, beskriver databehandleravtalen hvordan behandlingen skal gjennomføres og hvilke plikter partene har.

Databehandleravtale følger behandlingsforholdet, ikke en bestemt pakkepris. Publisert utkast som begrenser signert avtale til Enterprise er **ikke** videreført som ferdig juss. Signert avtale påstås ikke før ekte godkjenning.

### Parter

Behandlingsansvarlig: virksomhetskunden.  
Databehandler: Aipify Group AS, 937 978 960, Daniel Hansens gate 7, 5008 Bergen.  
Kontakt: contact@aipify.ai

### Omfang, varighet og formål

Behandlingen gjelder personopplysninger kunden legger inn eller lar Aipify behandle for å levere lisensiert tjeneste. Varighet følger avtalen og lovpålagt oppbevaring. Formål: levere, sikre og supportere tjenesten etter dokumentert instruks.

### Kategorier

Konto- og brukerdata, kundens driftsinnhold i arbeidsområdet, installasjonsmetadata, support og, der aktivert, integrasjonsdata. Registrerte kan være kundens ansatte, sluttbrukere og andre personer kunden behandler. Eksakt inventar avklares per produkt.

### Instruks, konfidensialitet og sikkerhet

Aipify behandler opplysningene bare etter dokumentert instruks, med mindre lov krever noe annet. Autoriserte personer er underlagt konfidensialitet. Sikkerhetstiltak: kundeadskillelse, rollebasert tilgang, autentisering, revisjon av sensitive handlinger, HTTPS.

### Underdatabehandlere og overføring

Underdatabehandlere kan brukes for hosting, autentisering og e-post. Navngitt liste, endringsprosess, land og overføringsmekanisme er **ikke publisert** før juridisk gjennomgang.

### Bistand, hendelser og revisjon

Aipify bistår med rimelige innsynskrav, sikkerhetshendelser og tilsyn innenfor det som er avtalt og lovpålagt. Varslingstid og revisjonsrett må fastsettes i godkjent avtale.

### Avslutning

Ved avslutning tilbakeleveres eller slettes kundedata etter avtale, med unntak for lovpålagt oppbevaring.

Versjon: LEGAL-CANDIDATE-V1, 18.12.2026. Ikke signert. Ikke bindende.

---

## /terms — Vilkår for bruk (candidate)

### Parter

Avtalen er mellom kundeorganisasjonen og Aipify Group AS, 937 978 960, Daniel Hansens gate 7, 5008 Bergen. Aipify er produktet. Kunden får en lisens, ikke eierskap til programvaren.

### Lisens og bruk

Aipify er proprietær programvare eid av Aipify Group AS. Kunden bruker tjenesten i tråd med gjeldende rett, lisens og organisasjonens retningslinjer. Kunden skal ikke omgå kundeadskillelse, godkjenning eller sikkerhet.

### Tjenester og Kompis

Kompis hjelper med informasjon, forslag og forberedelse. Mennesker tar beslutninger. Kompis erstatter ikke kundens ansvar.

### Data

Kunden eier kundens driftsdata. Aipify eier programvaren og intelligenslaget. Behandling følger personvernerklæringen og, der det gjelder, databehandleravtalen.

### Betaling, varighet og oppsigelse

Betaling følger /subscription-refund og katalogen. Betalt bestilling er ikke åpen i dagens offentlige reise. Oppsigelse følger faktureringsinnstillingene eller contact@aipify.ai.

### Support

Offentlig kontakt: /contact/support og support@aipify.ai.

### Ansvar, endringer og tvist

Ansvarsbegrensning, endringsprosess og verneting fastsettes i juridisk godkjent versjon. Denne kandidaten innfører ikke nye vilkår.

Skill mellom vanlig kundeavtale, Aipifys selgeravtale og merchants egne vilkår. Selgerprogrammet har egne vilkår og versjon ved søknad.

---

## Approval

LEGAL_OWNER_REVIEW_AND_APPROVAL_COMPLETE = false  
Do not publish these candidates as binding.
