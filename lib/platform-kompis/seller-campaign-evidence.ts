/**
 * Seller campaign Kompis drafts from authorized Core campaign-stats.
 * Clicks are measured click events, not unique people.
 * Named campaigns are not stored on existing links yet, so ranking uses link, product, and channel.
 * Never invents sales, commission, or another seller's results.
 */

import type { CampaignLinkStats, CampaignOverviewStats } from "@/lib/certified-sales-partner/campaign-stats";
import type { LiveEvidencePack } from "./authorized-live-evidence";

type CampaignLocale = "en" | "no" | "sv" | "da" | "es" | "pl" | "uk";

function campaignLocale(locale: string): CampaignLocale {
  if (locale === "no" || locale === "nb" || locale === "nn") return "no";
  if (locale === "sv" || locale === "da" || locale === "es" || locale === "pl" || locale === "uk") {
    return locale;
  }
  return "en";
}

const COPY: Record<
  CampaignLocale,
  {
    source: string;
    unavailable: string;
    empty: string;
    unmeasuredTop: string;
    notCalculable: string;
    notMeasured: string;
    clicks: string;
    registrations: string;
    paidSales: string;
    uncertain: string;
    measuredNotPromise: string;
    namesMissing: string;
    linkedin: string;
    improveLead: string;
    improveFew: string;
    improveEnough: string;
    improveClose: string;
    summary: string;
    paidConversion: string;
  }
> = {
  en: {
    source: "Campaign results",
    unavailable:
      "I could not load your authorized campaign results right now. I will not invent clicks, registrations, sales, or commission. Open Campaigns in the seller panel and try again.",
    empty:
      "You have no personal campaign links yet, so there are no measured campaign results to compare. Create a campaign when certification and product rights are in place.",
    unmeasuredTop:
      "Paid sales per link are not measured yet, so I cannot say which campaign has given the most sales. Campaign names are not stored on existing links yet, so I will not rank invented campaigns.",
    notCalculable: "not calculable",
    notMeasured: "not measured yet",
    clicks: "clicks",
    registrations: "registrations",
    paidSales: "paid sales",
    uncertain: "There is little data, so this is uncertain.",
    measuredNotPromise: "These are measured figures, not a promise of later sales.",
    namesMissing:
      "Campaign names are not stored on existing links yet, so I compare your own links by product, channel, and code.",
    linkedin:
      "Here is a draft you can adapt yourself. I will not publish anything for you.\n\nI help businesses get started with Aipify. If you want to see how it works in practice, I can send my personal campaign link. No promised results — just a clear invitation to look at the product.\n\nInsert the product name you are actually certified for, and use only channels you have a legitimate reason to use.",
    improveLead: "From your authorized campaign measurements",
    improveFew: "With few measurements, do not change channel from volume alone.",
    improveEnough: "Compare channels on registrations and paid sales, not clicks alone.",
    improveClose: "I will not start a campaign, share, or purchase for you.",
    summary:
      "Clicks are not unique people. Registrations and paid sales are counted separately. Campaign names are not stored on existing links yet. I only report figures Core has measured.",
    paidConversion: "paid conversion",
  },
  no: {
    source: "Kampanjeresultater",
    unavailable:
      "Jeg kunne ikke hente dine autoriserte kampanjeresultater akkurat nå. Jeg finner ikke opp klikk, registreringer, salg eller provisjon. Åpne Kampanjer i selgerpanelet og prøv igjen.",
    empty:
      "Du har ingen personlige kampanjelenker ennå, så det finnes ingen målte kampanjeresultater å sammenligne. Opprett en kampanje når sertifisering og produktrettigheter er på plass.",
    unmeasuredTop:
      "Betalte salg per lenke er ikke målt ennå, så jeg kan ikke si hvilken kampanje som har gitt flest salg. Kampanjenavn lagres ikke på eksisterende lenker ennå. Jeg rangerer derfor ikke oppdiktede kampanjer.",
    notCalculable: "ikke beregnbar",
    notMeasured: "ikke målt ennå",
    clicks: "klikk",
    registrations: "registreringer",
    paidSales: "betalte salg",
    uncertain: "Datagrunnlaget er tynt, så dette er usikkert.",
    measuredNotPromise: "Dette er målte tall, ikke et løfte om senere salg.",
    namesMissing:
      "Kampanjenavn lagres ikke på eksisterende lenker ennå, så jeg sammenligner dine egne lenker etter produkt, kanal og kode.",
    linkedin:
      "Her er et utkast du kan tilpasse selv. Jeg publiserer ingenting for deg.\n\nJeg hjelper bedrifter med å komme i gang med Aipify. Hvis du vil se hvordan det fungerer i praksis, kan jeg sende den personlige kampanjelenken min. Ingen løfter om garantert resultat — bare en konkret invitasjon til å se produktet.\n\nBytt inn produktnavnet du faktisk er sertifisert for, og bruk bare kanaler du har legitim grunn til å bruke.",
    improveLead: "Fra dine autoriserte kampanjemålinger",
    improveFew: "Med få målinger bør du være forsiktig med å endre kanal bare ut fra volum.",
    improveEnough: "Sammenlign kanaler på registrering og betalt salg, ikke bare klikk.",
    improveClose: "Jeg starter ingen kampanje, deling eller kjøp for deg.",
    summary:
      "Klikk er ikke unike personer. Registrering og betalt salg telles separat. Kampanjenavn lagres ikke på eksisterende lenker ennå. Jeg oppgir bare tall som Core har målt.",
    paidConversion: "betalt konvertering",
  },
  sv: {
    source: "Kampanjresultat",
    unavailable:
      "Jag kunde inte hämta dina auktoriserade kampanjresultat just nu. Jag hittar inte på klick, registreringar, försäljning eller provision. Öppna Kampanjer i säljarpanelen och försök igen.",
    empty:
      "Du har inga personliga kampanjlänkar ännu, så det finns inga mätta kampanjresultat att jämföra. Skapa en kampanj när certifiering och produkträttigheter är på plats.",
    unmeasuredTop:
      "Betalda köp per länk är inte mätta ännu, så jag kan inte säga vilken kampanj som har gett flest försäljningar. Kampanjnamn sparas inte på befintliga länkar ännu, så jag rangordnar inte påhittade kampanjer.",
    notCalculable: "kan inte beräknas",
    notMeasured: "inte mätt ännu",
    clicks: "klick",
    registrations: "registreringar",
    paidSales: "betalda köp",
    uncertain: "Det finns lite data, så detta är osäkert.",
    measuredNotPromise: "Detta är mätta siffror, inte ett löfte om senare försäljning.",
    namesMissing:
      "Kampanjnamn sparas inte på befintliga länkar ännu, så jag jämför dina egna länkar efter produkt, kanal och kod.",
    linkedin:
      "Här är ett utkast du kan anpassa själv. Jag publicerar ingenting åt dig.\n\nJag hjälper företag att komma igång med Aipify. Om du vill se hur det fungerar i praktiken kan jag skicka min personliga kampanjlänk. Inga löften om garanterat resultat — bara en tydlig inbjudan att titta på produkten.\n\nByt in produktnamnet du faktiskt är certifierad för, och använd bara kanaler du har en legitim anledning att använda.",
    improveLead: "Från dina auktoriserade kampanjmätningar",
    improveFew: "Med få mätningar bör du inte byta kanal bara utifrån volym.",
    improveEnough: "Jämför kanaler på registreringar och betalda köp, inte bara klick.",
    improveClose: "Jag startar ingen kampanj, delning eller köp åt dig.",
    summary:
      "Klick är inte unika personer. Registrering och betalt köp räknas separat. Kampanjnamn sparas inte på befintliga länkar ännu. Jag anger bara siffror som Core har mätt.",
    paidConversion: "betald konvertering",
  },
  da: {
    source: "Kampagneresultater",
    unavailable:
      "Jeg kunne ikke hente dine autoriserede kampagneresultater lige nu. Jeg opfinder ikke klik, registreringer, salg eller provision. Åbn Kampagner i sælgerpanelet og prøv igen.",
    empty:
      "Du har ingen personlige kampagnelinks endnu, så der er ingen målte kampagneresultater at sammenligne. Opret en kampagne, når certificering og produktrettigheder er på plads.",
    unmeasuredTop:
      "Betalte salg pr. link er ikke målt endnu, så jeg kan ikke sige, hvilken kampagne der har givet flest salg. Kampagnenavne gemmes ikke på eksisterende links endnu, så jeg rangerer ikke opdigtede kampagner.",
    notCalculable: "kan ikke beregnes",
    notMeasured: "ikke målt endnu",
    clicks: "klik",
    registrations: "registreringer",
    paidSales: "betalte salg",
    uncertain: "Der er få data, så dette er usikkert.",
    measuredNotPromise: "Dette er målte tal, ikke et løfte om senere salg.",
    namesMissing:
      "Kampagnenavne gemmes ikke på eksisterende links endnu, så jeg sammenligner dine egne links efter produkt, kanal og kode.",
    linkedin:
      "Her er et udkast, du kan tilpasse selv. Jeg udgiver intet for dig.\n\nJeg hjælper virksomheder med at komme i gang med Aipify. Hvis du vil se, hvordan det virker i praksis, kan jeg sende mit personlige kampagnelink. Ingen løfter om garanteret resultat — kun en klar invitation til at se produktet.\n\nIndsæt det produktnavn, du faktisk er certificeret til, og brug kun kanaler, du har en legitim grund til at bruge.",
    improveLead: "Fra dine autoriserede kampagnemålinger",
    improveFew: "Med få målinger bør du ikke skifte kanal alene ud fra volumen.",
    improveEnough: "Sammenlign kanaler på registreringer og betalte salg, ikke kun klik.",
    improveClose: "Jeg starter ingen kampagne, deling eller køb for dig.",
    summary:
      "Klik er ikke unikke personer. Registrering og betalt salg tælles separat. Kampagnenavne gemmes ikke på eksisterende links endnu. Jeg angiver kun tal, som Core har målt.",
    paidConversion: "betalt konvertering",
  },
  es: {
    source: "Resultados de campaña",
    unavailable:
      "No pude cargar tus resultados autorizados de campaña ahora. No inventaré clics, registros, ventas ni comisión. Abre Campañas en el panel de vendedor e inténtalo de nuevo.",
    empty:
      "Aún no tienes enlaces personales de campaña, así que no hay resultados medidos que comparar. Crea una campaña cuando la certificación y los derechos de producto estén listos.",
    unmeasuredTop:
      "Las ventas pagadas por enlace aún no están medidas, así que no puedo decir qué campaña te ha dado más ventas. Los nombres de campaña aún no se guardan en los enlaces existentes, así que no clasificaré campañas inventadas.",
    notCalculable: "no se puede calcular",
    notMeasured: "aún no medido",
    clicks: "clics",
    registrations: "registros",
    paidSales: "ventas pagadas",
    uncertain: "Hay pocos datos, así que esto es incierto.",
    measuredNotPromise: "Estas son cifras medidas, no una promesa de ventas posteriores.",
    namesMissing:
      "Los nombres de campaña aún no se guardan en los enlaces existentes, así que comparo tus propios enlaces por producto, canal y código.",
    linkedin:
      "Aquí tienes un borrador que puedes adaptar tú. No publicaré nada por ti.\n\nAyudo a empresas a empezar con Aipify. Si quieres ver cómo funciona en la práctica, puedo enviar mi enlace personal de campaña. Sin resultados prometidos: solo una invitación clara a ver el producto.\n\nInserta el nombre del producto para el que realmente estás certificado y usa solo canales para los que tienes un motivo legítimo.",
    improveLead: "A partir de tus mediciones autorizadas de campaña",
    improveFew: "Con pocas mediciones, no cambies de canal solo por el volumen.",
    improveEnough: "Compara canales por registros y ventas pagadas, no solo por clics.",
    improveClose: "No iniciaré una campaña, un envío ni una compra por ti.",
    summary:
      "Los clics no son personas únicas. Los registros y las ventas pagadas se cuentan por separado. Los nombres de campaña aún no se guardan en los enlaces existentes. Solo indico cifras que Core ha medido.",
    paidConversion: "conversión pagada",
  },
  pl: {
    source: "Wyniki kampanii",
    unavailable:
      "Nie mogłem teraz pobrać Twoich autoryzowanych wyników kampanii. Nie wymyślę kliknięć, rejestracji, sprzedaży ani prowizji. Otwórz Kampanie w panelu sprzedawcy i spróbuj ponownie.",
    empty:
      "Nie masz jeszcze osobistych linków kampanii, więc nie ma zmierzonych wyników do porównania. Utwórz kampanię, gdy certyfikacja i uprawnienia produktowe będą gotowe.",
    unmeasuredTop:
      "Opłacone sprzedaże na link nie są jeszcze zmierzone, więc nie mogę powiedzieć, która kampania dała najwięcej sprzedaży. Nazwy kampanii nie są jeszcze zapisywane na istniejących linkach, więc nie uszereguję wymyślonych kampanii.",
    notCalculable: "nie można obliczyć",
    notMeasured: "jeszcze nie zmierzono",
    clicks: "kliknięcia",
    registrations: "rejestracje",
    paidSales: "opłacone sprzedaże",
    uncertain: "Danych jest mało, więc to jest niepewne.",
    measuredNotPromise: "To są zmierzone liczby, a nie obietnica późniejszej sprzedaży.",
    namesMissing:
      "Nazwy kampanii nie są jeszcze zapisywane na istniejących linkach, więc porównuję Twoje własne linki według produktu, kanału i kodu.",
    linkedin:
      "Oto szkic, który możesz samodzielnie dostosować. Nic za Ciebie nie opublikuję.\n\nPomagam firmom zacząć z Aipify. Jeśli chcesz zobaczyć, jak to działa w praktyce, mogę wysłać mój osobisty link kampanii. Bez obietnic gwarantowanego wyniku — tylko jasne zaproszenie do obejrzenia produktu.\n\nWstaw nazwę produktu, do którego naprawdę masz certyfikat, i używaj tylko kanałów, do których masz uzasadniony powód.",
    improveLead: "Na podstawie Twoich autoryzowanych pomiarów kampanii",
    improveFew: "Przy małej liczbie pomiarów nie zmieniaj kanału wyłącznie na podstawie wolumenu.",
    improveEnough: "Porównuj kanały według rejestracji i opłaconych sprzedaży, nie samych kliknięć.",
    improveClose: "Nie uruchomię kampanii, udostępnienia ani zakupu za Ciebie.",
    summary:
      "Kliknięcia nie są unikalnymi osobami. Rejestracje i opłacone sprzedaże liczone są osobno. Nazwy kampanii nie są jeszcze zapisywane na istniejących linkach. Podaję tylko liczby, które Core zmierzył.",
    paidConversion: "opłacona konwersja",
  },
  uk: {
    source: "Результати кампаній",
    unavailable:
      "Я не зміг зараз завантажити ваші авторизовані результати кампаній. Я не вигадуватиму кліки, реєстрації, продажі чи комісію. Відкрийте Кампанії в панелі продавця і спробуйте ще раз.",
    empty:
      "У вас ще немає особистих посилань кампаній, тож немає виміряних результатів для порівняння. Створіть кампанію, коли сертифікація і права на продукт будуть готові.",
    unmeasuredTop:
      "Оплачені продажі за посиланням ще не виміряні, тож я не можу сказати, яка кампанія дала найбільше продажів. Назви кампаній поки не зберігаються на наявних посиланнях, тож я не ранжуватиму вигадані кампанії.",
    notCalculable: "неможливо обчислити",
    notMeasured: "ще не виміряно",
    clicks: "кліки",
    registrations: "реєстрації",
    paidSales: "оплачені продажі",
    uncertain: "Даних мало, тож це непевно.",
    measuredNotPromise: "Це виміряні цифри, а не обіцянка пізніших продажів.",
    namesMissing:
      "Назви кампаній поки не зберігаються на наявних посиланнях, тож я порівнюю ваші власні посилання за продуктом, каналом і кодом.",
    linkedin:
      "Ось чернетка, яку ви можете адаптувати самі. Я нічого не публікуватиму замість вас.\n\nЯ допомагаю компаніям почати з Aipify. Якщо хочете побачити, як це працює на практиці, я можу надіслати своє особисте посилання кампанії. Без обіцянок гарантованого результату — лише чітке запрошення переглянути продукт.\n\nВставте назву продукту, на який ви справді сертифіковані, і використовуйте лише канали, для яких маєте законну підставу.",
    improveLead: "За вашими авторизованими вимірюваннями кампаній",
    improveFew: "За малої кількості вимірювань не змінюйте канал лише через обсяг.",
    improveEnough: "Порівнюйте канали за реєстраціями та оплаченими продажами, а не лише за кліками.",
    improveClose: "Я не запускатиму кампанію, поширення чи покупку замість вас.",
    summary:
      "Кліки — не унікальні люди. Реєстрації та оплачені продажі рахуються окремо. Назви кампаній поки не зберігаються на наявних посиланнях. Я повідомляю лише цифри, які виміряв Core.",
    paidConversion: "оплачена конверсія",
  },
};

export function packSellerCampaignEvidence(input: {
  facts: string[];
  naturalDraft: string;
  locale: string;
}): LiveEvidencePack {
  const copy = COPY[campaignLocale(input.locale)];
  return {
    facts: input.facts,
    naturalDraft: input.naturalDraft,
    sourceId: "seller-campaign-stats",
    sourceLabel: copy.source,
    actionKeys: [],
    productCards: [],
    toAuthorizedEvidence() {
      return {
        sourceId: "seller-campaign-stats",
        sourceLabel: copy.source,
        facts: input.facts,
      };
    },
  };
}

export function isSellerCampaignQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  return (
    /\b(kampanje\w*|campaigns?|kampanj\w*|campaña\w*|kampani\w*|кампані\w*)\b/.test(q) ||
    /\b(linkedin)\b/.test(q) ||
    /\b(hvilken kampanje|which campaign|vilken kampanj|hvilken kampagne|qué campaña|która kampania|яка кампанія)\b/.test(q) ||
    /\b(forbedre kampanjen|improve (my )?campaign|förbättra (min )?kampanj|forbedre (min )?kampagne|mejorar (mi )?campaña|ulepszyć (swoją )?kampanię|покращити (свою )?кампанію)\b/.test(
      q,
    )
  );
}

function measured(value: number | null, locale: string): string {
  if (value == null) return COPY[campaignLocale(locale)].notMeasured;
  return String(value);
}

function linkLabel(link: CampaignLinkStats): string {
  const parts = [link.productKey, link.channel, link.code].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : link.linkId;
}

function topPaidLink(links: CampaignLinkStats[]): CampaignLinkStats | null {
  const measuredLinks = links.filter((link) => link.paidSales != null);
  if (measuredLinks.length === 0) return null;
  return [...measuredLinks].sort((a, b) => (b.paidSales ?? 0) - (a.paidSales ?? 0))[0] ?? null;
}

export function buildSellerCampaignDraft(input: {
  locale: string;
  message: string;
  stats: CampaignOverviewStats | null;
  unavailableReason?: string | null;
}): { draft: string; facts: string[] } {
  const copy = COPY[campaignLocale(input.locale)];
  const q = input.message.trim().toLowerCase();
  const wantsLinkedIn = /\blinkedin\b/.test(q);
  const wantsTop =
    /\b(flest salg|most sales|flest försäljning|flest salg|más ventas|najwięcej sprzedaży|найбільше продаж)/.test(q);
  const wantsImprove = /\b(forbedre|improve|förbättra|mejorar|ulepszyć|покращити)\b/.test(q);

  if (!input.stats) {
    return {
      draft: copy.unavailable,
      facts: [
        `seller_campaign_stats: unavailable; reason=${input.unavailableReason ?? "unavailable"}`,
        "rule=never invent campaign sales or commission",
        "rule=named campaigns are not stored on existing links yet",
      ],
    };
  }

  const stats = input.stats;
  const facts = [
    `click_definition=${stats.clickDefinition}`,
    `clicks=${stats.clicks ?? "unavailable"}`,
    `registrations=${stats.registrations ?? "unavailable"}`,
    `paid_sales=${stats.paidSales ?? "unavailable"}`,
    `registered_sales=${stats.registeredSales ?? "unavailable"}`,
    `link_count=${stats.links.length}`,
    "rule=clicks are not unique people",
    "rule=campaign analysis does not create commission entitlement",
    "rule=named campaigns are not stored on existing links yet",
  ];

  if (stats.earnedCommissionByCurrency) {
    facts.push(`earned_commission_by_currency=${JSON.stringify(stats.earnedCommissionByCurrency)}`);
  } else {
    facts.push("earned_commission_by_currency=unavailable");
  }

  if (wantsLinkedIn) {
    return { draft: copy.linkedin, facts };
  }

  const clicks = measured(stats.clicks, input.locale);
  const registrations = measured(stats.registrations, input.locale);
  const paidSales = measured(stats.paidSales, input.locale);
  const top = topPaidLink(stats.links);
  const conversion =
    stats.paidConversion.calculable && stats.paidConversion.rate != null
      ? `${stats.paidConversion.rate.toFixed(2)} %`
      : copy.notCalculable;

  if (stats.links.length === 0) {
    return { draft: copy.empty, facts };
  }

  if (wantsTop) {
    if (!top || top.paidSales == null) {
      return { draft: copy.unmeasuredTop, facts };
    }
    const few = (stats.paidSales ?? 0) < 3;
    return {
      draft: `${copy.namesMissing} ${linkLabel(top)} · ${top.paidSales} ${copy.paidSales}. ${copy.clicks} ${clicks}, ${copy.registrations} ${registrations}, ${copy.paidSales} ${paidSales}. ${few ? copy.uncertain : copy.measuredNotPromise}`,
      facts,
    };
  }

  if (wantsImprove) {
    const few = (stats.clicks ?? 0) < 10;
    return {
      draft: `${copy.improveLead}: ${copy.clicks} ${clicks}, ${copy.registrations} ${registrations}, ${copy.paidSales} ${paidSales}, ${copy.paidConversion} ${conversion}. ${copy.summary} ${few ? copy.improveFew : copy.improveEnough} ${copy.improveClose}`,
      facts,
    };
  }

  return {
    draft: `${copy.improveLead}: ${copy.clicks} ${clicks}, ${copy.registrations} ${registrations}, ${copy.paidSales} ${paidSales}. ${copy.summary}`,
    facts,
  };
}
