/**
 * Locale copy for Kompis seller/commission terms generation.
 * Generated prose follows the document language. Never invents rates.
 */

export type CommissionTermsCopyLocale = "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";

export type CommissionTermsCopy = {
  title: string;
  sellerRelationship: string;
  sellerRelationshipBody: string;
  sellerRelationshipIndependence: string;
  commission: string;
  monthlyLead: string;
  annualLead: string;
  ratesLead: string;
  freeTrialUnknown: string;
  freeTrialMayQualify: string;
  freeTrialDoesNotQualify: string;
  renewalOneTime: string;
  renewalFollowsRules: string;
  renewalUnknown: string;
  futurePurchaseNotConfigured: string;
  futurePurchaseInvalid: string;
  futurePurchaseDraft: string;
  futurePurchaseFirstOnly: string;
  futurePurchaseNewProducts: string;
  futurePurchaseAllQualifying: string;
  futurePurchaseLinkOnly: string;
  futurePurchaseDuration: string;
  futurePurchaseDurationMissing: string;
  futurePurchaseDurationOpenEnded: string;
  settlement: string;
  payoutMissing: string;
  paidBy: string;
  refunds: string;
  refundMissing: string;
  marketing: string;
  marketingApproval: string;
  marketingMaterials: string;
  termination: string;
  terminationBody: string;
  other: string;
  otherBody: string;
  otherReview: string;
  monthlyRule: string;
  annualRule: string;
  defaultPayout: string;
  defaultRefund: string;
  triggerFirst: string;
  triggerSecond: string;
  triggerEvery: string;
  percentOfNet: string;
  fixedAmount: string;
};

const COPY: Record<CommissionTermsCopyLocale, CommissionTermsCopy> = {
  en: {
    title: "{company} — seller and commission terms",
    sellerRelationship: "Seller relationship",
    sellerRelationshipBody:
      "{company} engages independent sellers through the Aipify Sales Partner program to introduce eligible customers to configured products.",
    sellerRelationshipIndependence:
      "Sellers act under these terms and the permissions granted in the seller workspace. These terms do not transfer employment status.",
    commission: "Commission and qualification",
    monthlyLead: "Monthly plans: {rule}",
    annualLead: "Annual plans: {rule}",
    ratesLead: "Configured rates (from product commission settings only): {rates}",
    freeTrialUnknown:
      "Free registration or trial periods follow the configured product rules and do not create commission unless those rules explicitly qualify them.",
    freeTrialMayQualify:
      "Free registration or trial periods may qualify only where the configured product rules say so.",
    freeTrialDoesNotQualify: "Free registration and trial periods do not qualify for commission.",
    renewalOneTime:
      "Ordinary renewal commission is not paid where the configured product rules specify a one-time commission only.",
    renewalFollowsRules:
      "Renewal commission follows the configured product rules for each billing interval.",
    renewalUnknown:
      "Renewal commission follows the configured product rules; this document does not invent renewal amounts.",
    futurePurchaseNotConfigured:
      "A future-purchase commission model is not published for this program. The already approved commission policy stays in force. Customer attribution alone does not earn commission on every later purchase.",
    futurePurchaseInvalid:
      "The stored future-purchase policy is invalid. New future commission rights stay closed until a valid model is published.",
    futurePurchaseDraft:
      "A future-purchase model is saved as a draft and is not yet published. Existing approved terms stay unchanged.",
    futurePurchaseFirstOnly:
      "Published model: first qualifying purchase only. Later independent purchases and ordinary renewals do not earn a new commission.",
    futurePurchaseNewProducts:
      "Published model: new products and subscriptions. The original customer attribution can be used for later qualifying purchases of new independent products. Ordinary renewal or a repeat purchase of the same product does not earn a new commission.",
    futurePurchaseAllQualifying:
      "Published model: all qualifying purchases, while attribution and the other published conditions remain valid. This does not create commission on every invoice.",
    futurePurchaseLinkOnly:
      "Published model: only purchases via a valid seller link. Historical customer attribution alone does not earn commission on a direct purchase.",
    futurePurchaseDuration:
      "Published customer-attribution duration for later purchases: {value} {unit} from {start}.",
    futurePurchaseDurationMissing:
      "Customer-attribution duration for later purchases is not published. The referral window is a separate period.",
    futurePurchaseDurationOpenEnded:
      "Published customer-attribution for later purchases stays open without an end date.",
    settlement: "Settlement and payouts",
    payoutMissing:
      "Payout timing and methods follow the company's settlement configuration in Aipify Core. Missing payout settings must be completed before sellers are paid.",
    paidBy: "Commission is paid by {paying} according to verified settlement configuration.",
    refunds: "Refunds and cancellations",
    refundMissing:
      "If a qualifying order is refunded or cancelled according to product and settlement rules, related commission may be adjusted or withheld as configured. Exact refund windows come from commercial settings — not from this prose alone.",
    marketing: "Marketing rules",
    marketingApproval:
      "Sellers must use truthful claims, respect brand and advertising rules, and must not present Aipify-generated drafts as certified legal advice.",
    marketingMaterials:
      "Marketing materials remain subject to company approval where the program requires it.",
    termination: "Termination",
    terminationBody:
      "Either party may end the seller relationship according to program rules. Outstanding qualified commission follows settlement configuration at the time of termination.",
    other: "Company-specific terms",
    otherBody:
      "These terms are company-owned. Rates, qualification triggers, and payouts remain controlled by product and settlement configuration in Aipify — this document is not a calculation engine.",
    otherReview:
      "Have a qualified person review before publish. Generated drafts are never auto-published.",
    monthlyRule:
      "Commission becomes eligible after the second successful ordinary monthly subscription payment. The first confirmed monthly payment registers pending qualification only.",
    annualRule: "Commission becomes eligible after the first successful annual subscription payment.",
    defaultPayout:
      "Payouts follow the company's configured settlement settings in Aipify Core (manual payout unless otherwise configured).",
    defaultRefund:
      "Refunds, chargebacks, and cancellations reclassify related commission per Core settlement rules; history is retained.",
    triggerFirst: "first confirmed payment",
    triggerSecond: "second distinct paid period",
    triggerEvery: "every qualifying payment",
    percentOfNet: "{name}: {rate}% of configured net basis ({trigger})",
    fixedAmount: "{name}: {amount} {currency} fixed ({trigger})",
  },
  no: {
    title: "{company} — selger- og provisjonsvilkår",
    sellerRelationship: "Selgerforhold",
    sellerRelationshipBody:
      "{company} engasjerer uavhengige selgere gjennom Aipify Salgspartner-programmet for å introdusere kvalifiserte kunder til konfigurerte produkter.",
    sellerRelationshipIndependence:
      "Selgerne handler etter disse vilkårene og tillatelsene i selgerarbeidsflaten. Vilkårene overfører ikke ansettelsesstatus.",
    commission: "Provisjon og kvalifisering",
    monthlyLead: "Månedlige planer: {rule}",
    annualLead: "Årlige planer: {rule}",
    ratesLead: "Konfigurerte satser (kun fra produktprovisjonsinnstillingene): {rates}",
    freeTrialUnknown:
      "Gratis registrering eller prøveperioder følger de konfigurerte produktreglene og gir ikke provisjon med mindre reglene uttrykkelig kvalifiserer dem.",
    freeTrialMayQualify:
      "Gratis registrering eller prøveperioder kan kvalifisere bare der de konfigurerte produktreglene sier det.",
    freeTrialDoesNotQualify: "Gratis registrering og prøveperioder kvalifiserer ikke for provisjon.",
    renewalOneTime:
      "Ordinær fornyelsesprovisjon utbetales ikke der de konfigurerte produktreglene angir kun engangsprovisjon.",
    renewalFollowsRules:
      "Fornyelsesprovisjon følger de konfigurerte produktreglene for hver faktureringsperiode.",
    renewalUnknown:
      "Fornyelsesprovisjon følger de konfigurerte produktreglene. Dette dokumentet finner ikke opp fornyelsesbeløp.",
    futurePurchaseNotConfigured:
      "En modell for provisjon ved fremtidige kjøp er ikke publisert for dette programmet. Den allerede godkjente provisjonspolitikken gjelder fortsatt. Kundetilknytning alene gir ikke provisjon på hvert senere kjøp.",
    futurePurchaseInvalid:
      "Den lagrede politikken for fremtidige kjøp er ugyldig. Nye rettigheter til fremtidig provisjon forblir stengt til en gyldig modell er publisert.",
    futurePurchaseDraft:
      "En modell for fremtidige kjøp er lagret som utkast og er ikke publisert ennå. Gjeldende godkjente vilkår endres ikke.",
    futurePurchaseFirstOnly:
      "Publisert modell: kun første kvalifiserende kjøp. Senere uavhengige kjøp og vanlige fornyelser gir ikke ny provisjon.",
    futurePurchaseNewProducts:
      "Publisert modell: nye produkter og abonnement. Den opprinnelige kundetilknytningen kan brukes ved senere kvalifiserende kjøp av nye uavhengige produkter. Vanlig fornyelse eller gjentatt kjøp av samme produkt gir ikke ny provisjon.",
    futurePurchaseAllQualifying:
      "Publisert modell: alle kvalifiserende kjøp, så lenge tilknytningen og de øvrige publiserte vilkårene fortsatt gjelder. Dette gir ikke provisjon på hver faktura.",
    futurePurchaseLinkOnly:
      "Publisert modell: bare kjøp via en gyldig selgerlenke. Historisk kundetilknytning alene gir ikke provisjon på et direkte kjøp.",
    futurePurchaseDuration:
      "Publisert varighet for kundetilknytning ved senere kjøp: {value} {unit} fra {start}.",
    futurePurchaseDurationMissing:
      "Varighet for kundetilknytning ved senere kjøp er ikke publisert. Henvisningsvinduet er en egen periode.",
    futurePurchaseDurationOpenEnded:
      "Publisert kundetilknytning for senere kjøp gjelder uten sluttdato.",
    settlement: "Oppgjør og utbetalinger",
    payoutMissing:
      "Utbetalingstidspunkt og metoder følger selskapets oppgjørsoppsett i Aipify Core. Manglende utbetalingsinnstillinger må fullføres før selgere får betalt.",
    paidBy: "Provisjon utbetales av {paying} etter verifisert oppgjørsoppsett.",
    refunds: "Refusjoner og kanselleringer",
    refundMissing:
      "Hvis en kvalifiserende ordre refunderes eller kanselleres etter produkt- og oppgjørsregler, kan tilhørende provisjon justeres eller holdes tilbake som konfigurert. Nøyaktige refusjonsvinduer kommer fra kommersielle innstillinger — ikke fra denne teksten alene.",
    marketing: "Markedsføringsregler",
    marketingApproval:
      "Selgere skal bruke sanne påstander, respektere merkevare- og reklameregler, og skal ikke presentere Aipify-genererte utkast som sertifisert juridisk rådgivning.",
    marketingMaterials:
      "Markedsføringsmateriell forblir underlagt selskapets godkjenning der programmet krever det.",
    termination: "Oppsigelse",
    terminationBody:
      "Hver part kan avslutte selgerforholdet etter programreglene. Utestående kvalifisert provisjon følger oppgjørsoppsettet på oppsigelsestidspunktet.",
    other: "Øvrige selskapsspesifikke vilkår",
    otherBody:
      "Disse vilkårene eies av selskapet. Satser, kvalifiseringsutløsere og utbetalinger styres fortsatt av produkt- og oppgjørsoppsett i Aipify — dette dokumentet er ikke en beregningsmotor.",
    otherReview:
      "La en kvalifisert person gjennomgå før publisering. Genererte utkast publiseres aldri automatisk.",
    monthlyRule:
      "Provisjon blir kvalifisert etter den andre vellykkede ordinære månedlige abonnementsbetalingen. Den første bekreftede månedsbetalingen registrerer bare ventende kvalifisering.",
    annualRule:
      "Provisjon blir kvalifisert etter den første vellykkede årlige abonnementsbetalingen.",
    defaultPayout:
      "Utbetalinger følger selskapets konfigurerte oppgjørsinnstillinger i Aipify Core (manuell utbetaling med mindre annet er konfigurert).",
    defaultRefund:
      "Refusjoner, tilbakeføringer og kanselleringer omklassifiserer tilhørende provisjon etter Core-oppgjørsregler. Historikk beholdes.",
    triggerFirst: "første bekreftede betaling",
    triggerSecond: "andre distinkte betalte periode",
    triggerEvery: "hver kvalifiserende betaling",
    percentOfNet: "{name}: {rate} % av konfigurert netto grunnlag ({trigger})",
    fixedAmount: "{name}: {amount} {currency} fast ({trigger})",
  },
  sv: {
    title: "{company} — säljar- och provisionsvillkor",
    sellerRelationship: "Säljarrelation",
    sellerRelationshipBody:
      "{company} anlitar oberoende säljare via Aipify Säljpartner-programmet för att introducera berättigade kunder till konfigurerade produkter.",
    sellerRelationshipIndependence:
      "Säljarna agerar enligt dessa villkor och behörigheterna i säljararbetsytan. Villkoren överför inte anställningsstatus.",
    commission: "Provision och kvalificering",
    monthlyLead: "Månadsplaner: {rule}",
    annualLead: "Årsplaner: {rule}",
    ratesLead: "Konfigurerade satser (endast från produktprovisionsinställningarna): {rates}",
    freeTrialUnknown:
      "Gratis registrering eller provperioder följer de konfigurerade produktreglerna och skapar inte provision om inte reglerna uttryckligen kvalificerar dem.",
    freeTrialMayQualify:
      "Gratis registrering eller provperioder kan kvalificera endast där de konfigurerade produktreglerna säger det.",
    freeTrialDoesNotQualify: "Gratis registrering och provperioder kvalificerar inte för provision.",
    renewalOneTime:
      "Ordinarie förnyelseprovision betalas inte där de konfigurerade produktreglerna anger endast engångsprovision.",
    renewalFollowsRules:
      "Förnyelseprovision följer de konfigurerade produktreglerna för varje faktureringsperiod.",
    renewalUnknown:
      "Förnyelseprovision följer de konfigurerade produktreglerna. Detta dokument hittar inte på förnyelsebelopp.",
    futurePurchaseNotConfigured:
      "En modell för provision vid framtida köp är inte publicerad för det här programmet. Den redan godkända provisionspolicyn gäller fortfarande. Kundkoppling ensam ger inte provision på varje senare köp.",
    futurePurchaseInvalid:
      "Den sparade policyn för framtida köp är ogiltig. Nya rättigheter till framtida provision förblir stängda tills en giltig modell publiceras.",
    futurePurchaseDraft:
      "En modell för framtida köp är sparad som utkast och är inte publicerad ännu. Befintliga godkända villkor ändras inte.",
    futurePurchaseFirstOnly:
      "Publicerad modell: endast första kvalificerande köp. Senare oberoende köp och vanliga förnyelser ger inte ny provision.",
    futurePurchaseNewProducts:
      "Publicerad modell: nya produkter och abonnemang. Den ursprungliga kundkopplingen kan användas vid senare kvalificerande köp av nya oberoende produkter. Vanlig förnyelse eller upprepat köp av samma produkt ger inte ny provision.",
    futurePurchaseAllQualifying:
      "Publicerad modell: alla kvalificerande köp, så länge kopplingen och övriga publicerade villkor fortfarande gäller. Detta ger inte provision på varje faktura.",
    futurePurchaseLinkOnly:
      "Publicerad modell: endast köp via en giltig säljarlänk. Historisk kundkoppling ensam ger inte provision på ett direktköp.",
    futurePurchaseDuration:
      "Publicerad giltighet för kundkoppling vid senare köp: {value} {unit} från {start}.",
    futurePurchaseDurationMissing:
      "Giltighet för kundkoppling vid senare köp är inte publicerad. Hänvisningsfönstret är en separat period.",
    futurePurchaseDurationOpenEnded:
      "Publicerad kundkoppling för senare köp gäller utan slutdatum.",
    settlement: "Avräkning och utbetalningar",
    payoutMissing:
      "Utbetalningstid och metoder följer företagets avräkningskonfiguration i Aipify Core. Saknade utbetalningsinställningar måste slutföras innan säljare får betalt.",
    paidBy: "Provision betalas av {paying} enligt verifierad avräkningskonfiguration.",
    refunds: "Återbetalningar och uppsägningar",
    refundMissing:
      "Om en kvalificerande order återbetalas eller avbryts enligt produkt- och avräkningsregler kan tillhörande provision justeras eller hållas inne enligt konfiguration. Exakta återbetalningsfönster kommer från kommersiella inställningar — inte från denna text ensam.",
    marketing: "Marknadsföringsregler",
    marketingApproval:
      "Säljare ska använda sanna påståenden, respektera varumärkes- och reklamregler och får inte presentera Aipify-genererade utkast som certifierad juridisk rådgivning.",
    marketingMaterials:
      "Marknadsföringsmaterial förblir föremål för företagets godkännande där programmet kräver det.",
    termination: "Uppsägning",
    terminationBody:
      "Vardera parten kan avsluta säljarrelationen enligt programreglerna. Utestående kvalificerad provision följer avräkningskonfigurationen vid uppsägningen.",
    other: "Övriga företagsspecifika villkor",
    otherBody:
      "Dessa villkor ägs av företaget. Satser, kvalificeringsutlösare och utbetalningar styrs fortfarande av produkt- och avräkningskonfiguration i Aipify — detta dokument är inte en beräkningsmotor.",
    otherReview:
      "Låt en kvalificerad person granska före publicering. Genererade utkast publiceras aldrig automatiskt.",
    monthlyRule:
      "Provision blir berättigad efter den andra lyckade ordinarie månatliga abonnemangsbetalningen. Den första bekräftade månadsbetalningen registrerar endast väntande kvalificering.",
    annualRule:
      "Provision blir berättigad efter den första lyckade årliga abonnemangsbetalningen.",
    defaultPayout:
      "Utbetalningar följer företagets konfigurerade avräkningsinställningar i Aipify Core (manuell utbetalning om inget annat är konfigurerat).",
    defaultRefund:
      "Återbetalningar, återkrav och uppsägningar omklassificerar tillhörande provision enligt Core-avräkningsregler. Historik behålls.",
    triggerFirst: "första bekräftade betalning",
    triggerSecond: "andra distinkta betalda period",
    triggerEvery: "varje kvalificerande betalning",
    percentOfNet: "{name}: {rate} % av konfigurerat netto underlag ({trigger})",
    fixedAmount: "{name}: {amount} {currency} fast ({trigger})",
  },
  da: {
    title: "{company} — sælger- og provisionsvilkår",
    sellerRelationship: "Sælgerforhold",
    sellerRelationshipBody:
      "{company} engagerer uafhængige sælgere gennem Aipify Salgspartner-programmet for at introducere berettigede kunder til konfigurerede produkter.",
    sellerRelationshipIndependence:
      "Sælgerne handler efter disse vilkår og tilladelserne i sælgerarbejdsfladen. Vilkårene overfører ikke ansættelsesstatus.",
    commission: "Provision og kvalificering",
    monthlyLead: "Månedlige planer: {rule}",
    annualLead: "Årlige planer: {rule}",
    ratesLead: "Konfigurerede satser (kun fra produktprovisionsindstillingerne): {rates}",
    freeTrialUnknown:
      "Gratis registrering eller prøveperioder følger de konfigurerede produktregler og skaber ikke provision, medmindre reglerne udtrykkeligt kvalificerer dem.",
    freeTrialMayQualify:
      "Gratis registrering eller prøveperioder kan kvalificere kun hvor de konfigurerede produktregler siger det.",
    freeTrialDoesNotQualify: "Gratis registrering og prøveperioder kvalificerer ikke til provision.",
    renewalOneTime:
      "Almindelig fornyelsesprovision udbetales ikke, hvor de konfigurerede produktregler angiver kun engangsprovision.",
    renewalFollowsRules:
      "Fornyelsesprovision følger de konfigurerede produktregler for hver faktureringsperiode.",
    renewalUnknown:
      "Fornyelsesprovision følger de konfigurerede produktregler. Dette dokument opfinder ikke fornyelsesbeløb.",
    futurePurchaseNotConfigured:
      "En model for provision ved fremtidige køb er ikke offentliggjort for dette program. Den allerede godkendte provisionspolitik gælder stadig. Kundetilknytning alene giver ikke provision på hvert senere køb.",
    futurePurchaseInvalid:
      "Den gemte politik for fremtidige køb er ugyldig. Nye rettigheder til fremtidig provision forbliver lukket, indtil en gyldig model er offentliggjort.",
    futurePurchaseDraft:
      "En model for fremtidige køb er gemt som kladde og er ikke offentliggjort endnu. Eksisterende godkendte vilkår ændres ikke.",
    futurePurchaseFirstOnly:
      "Offentliggjort model: kun første kvalificerende køb. Senere uafhængige køb og almindelige fornyelser giver ikke ny provision.",
    futurePurchaseNewProducts:
      "Offentliggjort model: nye produkter og abonnementer. Den oprindelige kundetilknytning kan bruges ved senere kvalificerende køb af nye uafhængige produkter. Almindelig fornyelse eller gentaget køb af samme produkt giver ikke ny provision.",
    futurePurchaseAllQualifying:
      "Offentliggjort model: alle kvalificerende køb, så længe tilknytningen og de øvrige offentliggjorte vilkår stadig gælder. Dette giver ikke provision på hver faktura.",
    futurePurchaseLinkOnly:
      "Offentliggjort model: kun køb via et gyldigt sælgerlink. Historisk kundetilknytning alene giver ikke provision på et direkte køb.",
    futurePurchaseDuration:
      "Offentliggjort varighed for kundetilknytning ved senere køb: {value} {unit} fra {start}.",
    futurePurchaseDurationMissing:
      "Varighed for kundetilknytning ved senere køb er ikke offentliggjort. Henvisningsvinduet er en separat periode.",
    futurePurchaseDurationOpenEnded:
      "Offentliggjort kundetilknytning for senere køb gælder uden slutdato.",
    settlement: "Afregning og udbetalinger",
    payoutMissing:
      "Udbetalingstidspunkt og metoder følger virksomhedens afregningsopsætning i Aipify Core. Manglende udbetalingsindstillinger skal fuldføres, før sælgere får betaling.",
    paidBy: "Provision udbetales af {paying} efter verificeret afregningsopsætning.",
    refunds: "Refunderinger og annulleringer",
    refundMissing:
      "Hvis en kvalificerende ordre refunderes eller annulleres efter produkt- og afregningsregler, kan tilhørende provision justeres eller tilbageholdes som konfigureret. Præcise refunderingsvinduer kommer fra kommercielle indstillinger — ikke fra denne tekst alene.",
    marketing: "Markedsføringsregler",
    marketingApproval:
      "Sælgere skal bruge sande påstande, respektere brand- og reklameregler og må ikke præsentere Aipify-genererede udkast som certificeret juridisk rådgivning.",
    marketingMaterials:
      "Markedsføringsmateriale forbliver underlagt virksomhedens godkendelse, hvor programmet kræver det.",
    termination: "Opsigelse",
    terminationBody:
      "Hver part kan afslutte sælgerforholdet efter programreglerne. Udestående kvalificeret provision følger afregningsopsætningen på opsigelsestidspunktet.",
    other: "Øvrige virksomhedsspecifikke vilkår",
    otherBody:
      "Disse vilkår ejes af virksomheden. Satser, kvalificeringsudløsere og udbetalinger styres stadig af produkt- og afregningsopsætning i Aipify — dette dokument er ikke en beregningsmotor.",
    otherReview:
      "Lad en kvalificeret person gennemgå før publicering. Genererede udkast publiceres aldrig automatisk.",
    monthlyRule:
      "Provision bliver berettiget efter den anden vellykkede almindelige månedlige abonnementsbetaling. Den første bekræftede månedsbetaling registrerer kun afventende kvalificering.",
    annualRule:
      "Provision bliver berettiget efter den første vellykkede årlige abonnementsbetaling.",
    defaultPayout:
      "Udbetalinger følger virksomhedens konfigurerede afregningsindstillinger i Aipify Core (manuel udbetaling medmindre andet er konfigureret).",
    defaultRefund:
      "Refunderinger, tilbageførsler og annulleringer omklassificerer tilhørende provision efter Core-afregningsregler. Historik bevares.",
    triggerFirst: "første bekræftede betaling",
    triggerSecond: "anden særskilte betalte periode",
    triggerEvery: "hver kvalificerende betaling",
    percentOfNet: "{name}: {rate} % af konfigureret netto grundlag ({trigger})",
    fixedAmount: "{name}: {amount} {currency} fast ({trigger})",
  },
  pl: {
    title: "{company} — warunki sprzedawcy i prowizji",
    sellerRelationship: "Relacja ze sprzedawcą",
    sellerRelationshipBody:
      "{company} angażuje niezależnych sprzedawców w programie Aipify Sales Partner, aby przedstawiać uprawnionym klientom skonfigurowane produkty.",
    sellerRelationshipIndependence:
      "Sprzedawcy działają na podstawie tych warunków i uprawnień w przestrzeni sprzedawcy. Warunki nie przenoszą statusu zatrudnienia.",
    commission: "Prowizja i kwalifikacja",
    monthlyLead: "Plany miesięczne: {rule}",
    annualLead: "Plany roczne: {rule}",
    ratesLead: "Skonfigurowane stawki (wyłącznie z ustawień prowizji produktu): {rates}",
    freeTrialUnknown:
      "Bezpłatna rejestracja lub okresy próbne podlegają skonfigurowanym regułom produktu i nie tworzą prowizji, chyba że reguły wyraźnie je kwalifikują.",
    freeTrialMayQualify:
      "Bezpłatna rejestracja lub okresy próbne mogą się kwalifikować tylko tam, gdzie mówią o tym skonfigurowane reguły produktu.",
    freeTrialDoesNotQualify:
      "Bezpłatna rejestracja i okresy próbne nie kwalifikują się do prowizji.",
    renewalOneTime:
      "Zwykła prowizja za odnowienie nie jest wypłacana, gdy skonfigurowane reguły produktu określają wyłącznie prowizję jednorazową.",
    renewalFollowsRules:
      "Prowizja za odnowienie podlega skonfigurowanym regułom produktu dla każdego okresu rozliczeniowego.",
    renewalUnknown:
      "Prowizja za odnowienie podlega skonfigurowanym regułom produktu. Ten dokument nie wymyśla kwot odnowienia.",
    futurePurchaseNotConfigured:
      "Model prowizji od przyszłych zakupów nie jest opublikowany dla tego programu. Nadal obowiązuje już zatwierdzona polityka prowizji. Samo powiązanie klienta nie daje prowizji od każdego późniejszego zakupu.",
    futurePurchaseInvalid:
      "Zapisana polityka przyszłych zakupów jest nieprawidłowa. Nowe prawa do przyszłej prowizji pozostają zamknięte, dopóki nie zostanie opublikowany prawidłowy model.",
    futurePurchaseDraft:
      "Model przyszłych zakupów jest zapisany jako szkic i nie został jeszcze opublikowany. Istniejące zatwierdzone warunki pozostają bez zmian.",
    futurePurchaseFirstOnly:
      "Opublikowany model: tylko pierwszy kwalifikujący się zakup. Późniejsze niezależne zakupy i zwykłe odnowienia nie dają nowej prowizji.",
    futurePurchaseNewProducts:
      "Opublikowany model: nowe produkty i subskrypcje. Pierwotne powiązanie klienta może zostać użyte przy późniejszych kwalifikujących się zakupach nowych niezależnych produktów. Zwykłe odnowienie lub ponowny zakup tego samego produktu nie daje nowej prowizji.",
    futurePurchaseAllQualifying:
      "Opublikowany model: wszystkie kwalifikujące się zakupy, dopóki powiązanie i pozostałe opublikowane warunki pozostają ważne. Nie oznacza to prowizji od każdej faktury.",
    futurePurchaseLinkOnly:
      "Opublikowany model: tylko zakupy przez ważny link sprzedawcy. Samo historyczne powiązanie klienta nie daje prowizji od zakupu bezpośredniego.",
    futurePurchaseDuration:
      "Opublikowany czas powiązania klienta przy późniejszych zakupach: {value} {unit} od {start}.",
    futurePurchaseDurationMissing:
      "Czas powiązania klienta przy późniejszych zakupach nie jest opublikowany. Okno polecenia to osobny okres.",
    futurePurchaseDurationOpenEnded:
      "Opublikowane powiązanie klienta przy późniejszych zakupach obowiązuje bez daty końcowej.",
    settlement: "Rozliczenia i wypłaty",
    payoutMissing:
      "Terminy i metody wypłat wynikają z konfiguracji rozliczeń firmy w Aipify Core. Brakujące ustawienia wypłat muszą zostać uzupełnione, zanim sprzedawcy otrzymają wynagrodzenie.",
    paidBy: "Prowizję wypłaca {paying} zgodnie ze zweryfikowaną konfiguracją rozliczeń.",
    refunds: "Zwroty i anulowania",
    refundMissing:
      "Jeśli kwalifikujące się zamówienie zostanie zwrócone lub anulowane zgodnie z regułami produktu i rozliczeń, powiązana prowizja może zostać skorygowana lub wstrzymana zgodnie z konfiguracją. Dokładne okna zwrotu wynikają z ustawień handlowych — nie z samego tego tekstu.",
    marketing: "Zasady marketingu",
    marketingApproval:
      "Sprzedawcy muszą używać prawdziwych twierdzeń, przestrzegać zasad marki i reklamy oraz nie mogą przedstawiać szkiców wygenerowanych przez Aipify jako certyfikowanej porady prawnej.",
    marketingMaterials:
      "Materiały marketingowe pozostają przedmiotem zatwierdzenia firmy, gdy program tego wymaga.",
    termination: "Rozwiązanie",
    terminationBody:
      "Każda ze stron może zakończyć relację sprzedawcy zgodnie z regułami programu. Należna zakwalifikowana prowizja podlega konfiguracji rozliczeń w chwili rozwiązania.",
    other: "Pozostałe warunki firmy",
    otherBody:
      "Te warunki należą do firmy. Stawki, wyzwalacze kwalifikacji i wypłaty pozostają kontrolowane przez konfigurację produktu i rozliczeń w Aipify — ten dokument nie jest silnikiem obliczeniowym.",
    otherReview:
      "Przed publikacją dokument powinien sprawdzić wykwalifikowana osoba. Wygenerowane szkice nigdy nie są publikowane automatycznie.",
    monthlyRule:
      "Prowizja staje się należna po drugiej udanej zwykłej miesięcznej płatności subskrypcji. Pierwsza potwierdzona płatność miesięczna rejestruje wyłącznie oczekującą kwalifikację.",
    annualRule:
      "Prowizja staje się należna po pierwszej udanej rocznej płatności subskrypcji.",
    defaultPayout:
      "Wypłaty wynikają ze skonfigurowanych ustawień rozliczeń firmy w Aipify Core (wypłata ręczna, chyba że skonfigurowano inaczej).",
    defaultRefund:
      "Zwroty, obciążenia zwrotne i anulowania przeklasyfikowują powiązaną prowizję zgodnie z regułami rozliczeń Core. Historia jest zachowana.",
    triggerFirst: "pierwsza potwierdzona płatność",
    triggerSecond: "drugi odrębny opłacony okres",
    triggerEvery: "każda kwalifikująca się płatność",
    percentOfNet: "{name}: {rate}% skonfigurowanej podstawy netto ({trigger})",
    fixedAmount: "{name}: {amount} {currency} stała ({trigger})",
  },
  uk: {
    title: "{company} — умови продавця та комісії",
    sellerRelationship: "Відносини з продавцем",
    sellerRelationshipBody:
      "{company} залучає незалежних продавців через програму Aipify Sales Partner, щоб представляти відповідним клієнтам налаштовані продукти.",
    sellerRelationshipIndependence:
      "Продавці діють за цими умовами та дозволами в робочому просторі продавця. Ці умови не змінюють статус зайнятості.",
    commission: "Комісія та кваліфікація",
    monthlyLead: "Місячні плани: {rule}",
    annualLead: "Річні плани: {rule}",
    ratesLead: "Налаштовані ставки (лише з налаштувань комісії продукту): {rates}",
    freeTrialUnknown:
      "Безкоштовна реєстрація або пробні періоди підпорядковуються налаштованим правилам продукту і не створюють комісію, якщо правила прямо їх не кваліфікують.",
    freeTrialMayQualify:
      "Безкоштовна реєстрація або пробні періоди можуть кваліфікуватися лише там, де це зазначено в налаштованих правилах продукту.",
    freeTrialDoesNotQualify:
      "Безкоштовна реєстрація та пробні періоди не кваліфікуються для комісії.",
    renewalOneTime:
      "Звичайна комісія за поновлення не виплачується, якщо налаштовані правила продукту передбачають лише одноразову комісію.",
    renewalFollowsRules:
      "Комісія за поновлення підпорядковується налаштованим правилам продукту для кожного розрахункового періоду.",
    renewalUnknown:
      "Комісія за поновлення підпорядковується налаштованим правилам продукту. Цей документ не вигадує суми поновлення.",
    futurePurchaseNotConfigured:
      "Модель комісії за майбутні покупки не опублікована для цієї програми. Уже затверджена політика комісії залишається чинною. Сама прив’язка клієнта не дає комісії за кожну подальшу покупку.",
    futurePurchaseInvalid:
      "Збережена політика майбутніх покупок недійсна. Нові права на майбутню комісію залишаються закритими, доки не буде опубліковано дійсну модель.",
    futurePurchaseDraft:
      "Модель майбутніх покупок збережена як чернетка і ще не опублікована. Чинні затверджені умови не змінюються.",
    futurePurchaseFirstOnly:
      "Опублікована модель: лише перша кваліфікована покупка. Подальші незалежні покупки та звичайні поновлення не дають нової комісії.",
    futurePurchaseNewProducts:
      "Опублікована модель: нові продукти та підписки. Початкова прив’язка клієнта може використовуватися для подальших кваліфікованих покупок нових незалежних продуктів. Звичайне поновлення або повторна покупка того самого продукту не дає нової комісії.",
    futurePurchaseAllQualifying:
      "Опублікована модель: усі кваліфіковані покупки, доки прив’язка та інші опубліковані умови залишаються чинними. Це не означає комісію з кожного рахунка.",
    futurePurchaseLinkOnly:
      "Опублікована модель: лише покупки через дійсне посилання продавця. Сама історична прив’язка клієнта не дає комісії за пряму покупку.",
    futurePurchaseDuration:
      "Опублікований строк прив’язки клієнта для подальших покупок: {value} {unit} від {start}.",
    futurePurchaseDurationMissing:
      "Строк прив’язки клієнта для подальших покупок не опубліковано. Вікно рекомендації — окремий період.",
    futurePurchaseDurationOpenEnded:
      "Опублікована прив’язка клієнта для подальших покупок діє без кінцевої дати.",
    settlement: "Розрахунки та виплати",
    payoutMissing:
      "Строки та способи виплат визначаються налаштуваннями розрахунків компанії в Aipify Core. Відсутні параметри виплат потрібно завершити, перш ніж продавці отримають оплату.",
    paidBy: "Комісію виплачує {paying} відповідно до перевіреної конфігурації розрахунків.",
    refunds: "Повернення та скасування",
    refundMissing:
      "Якщо кваліфіковане замовлення повертається або скасовується за правилами продукту та розрахунків, пов’язана комісія може бути скоригована або утримана згідно з налаштуваннями. Точні вікна повернення беруться з комерційних налаштувань — не лише з цього тексту.",
    marketing: "Правила маркетингу",
    marketingApproval:
      "Продавці мають використовувати правдиві твердження, дотримуватися правил бренду та реклами і не можуть подавати чернетки, згенеровані Aipify, як сертифіковану юридичну консультацію.",
    marketingMaterials:
      "Маркетингові матеріали залишаються предметом затвердження компанії, якщо цього вимагає програма.",
    termination: "Припинення",
    terminationBody:
      "Будь-яка сторона може припинити відносини з продавцем згідно з правилами програми. Невиплачена кваліфікована комісія підпорядковується конфігурації розрахунків на момент припинення.",
    other: "Інші умови компанії",
    otherBody:
      "Ці умови належать компанії. Ставки, тригери кваліфікації та виплати й надалі контролюються налаштуваннями продукту та розрахунків в Aipify — цей документ не є розрахунковим рушієм.",
    otherReview:
      "Перед публікацією документ має перевірити кваліфікована особа. Згенеровані чернетки ніколи не публікуються автоматично.",
    monthlyRule:
      "Комісія стає належною після другого успішного звичайного місячного платежу за підписку. Перший підтверджений місячний платіж лише реєструє очікувану кваліфікацію.",
    annualRule:
      "Комісія стає належною після першого успішного річного платежу за підписку.",
    defaultPayout:
      "Виплати підпорядковуються налаштованим параметрам розрахунків компанії в Aipify Core (ручна виплата, якщо не налаштовано інакше).",
    defaultRefund:
      "Повернення, чарджбеки та скасування перекласифіковують пов’язану комісію за правилами розрахунків Core. Історія зберігається.",
    triggerFirst: "перший підтверджений платіж",
    triggerSecond: "другий окремий оплачений період",
    triggerEvery: "кожен кваліфікуючий платіж",
    percentOfNet: "{name}: {rate}% налаштованої чистої бази ({trigger})",
    fixedAmount: "{name}: {amount} {currency} фіксована ({trigger})",
  },
  es: {
    title: "{company} — condiciones de vendedor y comisión",
    sellerRelationship: "Relación de vendedor",
    sellerRelationshipBody:
      "{company} contrata vendedores independientes a través del programa Aipify Sales Partner para presentar clientes elegibles a los productos configurados.",
    sellerRelationshipIndependence:
      "Los vendedores actúan según estas condiciones y los permisos concedidos en el espacio de trabajo del vendedor. Estas condiciones no transfieren la relación laboral.",
    commission: "Comisión y cualificación",
    monthlyLead: "Planes mensuales: {rule}",
    annualLead: "Planes anuales: {rule}",
    ratesLead: "Tarifas configuradas (solo desde la configuración de comisión del producto): {rates}",
    freeTrialUnknown:
      "El registro gratuito o los periodos de prueba siguen las reglas configuradas del producto y no crean comisión salvo que esas reglas los cualifiquen de forma explícita.",
    freeTrialMayQualify:
      "El registro gratuito o los periodos de prueba pueden cualificar solo cuando las reglas configuradas del producto lo indican.",
    freeTrialDoesNotQualify:
      "El registro gratuito y los periodos de prueba no cualifican para comisión.",
    renewalOneTime:
      "No se paga comisión de renovación ordinaria cuando las reglas configuradas del producto especifican solo una comisión única.",
    renewalFollowsRules:
      "La comisión de renovación sigue las reglas configuradas del producto para cada intervalo de facturación.",
    renewalUnknown:
      "La comisión de renovación sigue las reglas configuradas del producto; este documento no inventa importes de renovación.",
    futurePurchaseNotConfigured:
      "No hay un modelo publicado de comisión por compras futuras para este programa. Sigue vigente la política de comisión ya aprobada. La atribución del cliente por sí sola no genera comisión en cada compra posterior.",
    futurePurchaseInvalid:
      "La política guardada de compras futuras no es válida. Los nuevos derechos de comisión futura permanecen cerrados hasta que se publique un modelo válido.",
    futurePurchaseDraft:
      "Hay un modelo de compras futuras guardado como borrador y aún no publicado. Las condiciones ya aprobadas no cambian.",
    futurePurchaseFirstOnly:
      "Modelo publicado: solo la primera compra cualificada. Las compras independientes posteriores y las renovaciones ordinarias no generan una comisión nueva.",
    futurePurchaseNewProducts:
      "Modelo publicado: productos y suscripciones nuevos. La atribución original del cliente puede usarse en compras cualificadas posteriores de productos independientes nuevos. Una renovación ordinaria o una recompra del mismo producto no genera una comisión nueva.",
    futurePurchaseAllQualifying:
      "Modelo publicado: todas las compras cualificadas, mientras la atribución y las demás condiciones publicadas sigan vigentes. Esto no crea comisión en cada factura.",
    futurePurchaseLinkOnly:
      "Modelo publicado: solo compras mediante un enlace de vendedor válido. La atribución histórica del cliente por sí sola no genera comisión en una compra directa.",
    futurePurchaseDuration:
      "Duración publicada de la atribución del cliente para compras posteriores: {value} {unit} desde {start}.",
    futurePurchaseDurationMissing:
      "La duración de la atribución del cliente para compras posteriores no está publicada. La ventana de referencia es un periodo aparte.",
    futurePurchaseDurationOpenEnded:
      "La atribución publicada del cliente para compras posteriores permanece abierta sin fecha de fin.",
    settlement: "Liquidación y pagos",
    payoutMissing:
      "Los plazos y métodos de pago siguen la configuración de liquidación de la empresa en Aipify Core. Faltan ajustes de pago que deben completarse antes de pagar a los vendedores.",
    paidBy: "La comisión la paga {paying} según la configuración de liquidación verificada.",
    refunds: "Reembolsos y cancelaciones",
    refundMissing:
      "Si un pedido cualificado se reembolsa o cancela según las reglas del producto y de liquidación, la comisión relacionada puede ajustarse o retenerse según lo configurado. Los plazos exactos de reembolso proceden de los ajustes comerciales, no solo de este texto.",
    marketing: "Reglas de marketing",
    marketingApproval:
      "Los vendedores deben usar afirmaciones veraces, respetar las reglas de marca y publicidad, y no presentar los borradores generados por Aipify como asesoramiento jurídico certificado.",
    marketingMaterials:
      "Los materiales de marketing siguen sujetos a la aprobación de la empresa cuando el programa lo exige.",
    termination: "Terminación",
    terminationBody:
      "Cualquiera de las partes puede terminar la relación de vendedor según las reglas del programa. La comisión cualificada pendiente sigue la configuración de liquidación vigente en el momento de la terminación.",
    other: "Condiciones específicas de la empresa",
    otherBody:
      "Estas condiciones pertenecen a la empresa. Las tarifas, los disparadores de cualificación y los pagos siguen controlados por la configuración de producto y liquidación en Aipify; este documento no es un motor de cálculo.",
    otherReview:
      "Una persona cualificada debe revisar el documento antes de publicarlo. Los borradores generados nunca se publican de forma automática.",
    monthlyRule:
      "La comisión pasa a ser elegible después del segundo pago mensual ordinario correcto de la suscripción. El primer pago mensual confirmado solo registra una cualificación pendiente.",
    annualRule:
      "La comisión pasa a ser elegible después del primer pago anual correcto de la suscripción.",
    defaultPayout:
      "Los pagos siguen los ajustes de liquidación configurados de la empresa en Aipify Core (pago manual salvo otra configuración).",
    defaultRefund:
      "Los reembolsos, contracargos y cancelaciones reclasifican la comisión relacionada según las reglas de liquidación de Core; se conserva el historial.",
    triggerFirst: "primer pago confirmado",
    triggerSecond: "segundo periodo pagado distinto",
    triggerEvery: "cada pago cualificado",
    percentOfNet: "{name}: {rate}% de la base neta configurada ({trigger})",
    fixedAmount: "{name}: {amount} {currency} fijo ({trigger})",
  },
};

export function normalizeCommissionTermsCopyLocale(
  locale: string | null | undefined,
): CommissionTermsCopyLocale {
  const raw = (locale ?? "en").trim().toLowerCase();
  const base = raw.split("-")[0] ?? "en";
  if (base === "nb" || base === "nn") return "no";
  if (
    base === "en" ||
    base === "no" ||
    base === "sv" ||
    base === "da" ||
    base === "pl" ||
    base === "uk" ||
    base === "es"
  ) {
    return base;
  }
  return "en";
}

export function getCommissionTermsCopy(locale: string | null | undefined): CommissionTermsCopy {
  return COPY[normalizeCommissionTermsCopyLocale(locale)];
}

export function fillCommissionTermsCopy(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => values[key] ?? "");
}
