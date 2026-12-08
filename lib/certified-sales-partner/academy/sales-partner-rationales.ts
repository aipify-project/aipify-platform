/**
 * SERVER-ONLY — Sales Partner practice rationales + source refs.
 * Returned only after server confirmation in practice mode — never in start payload or graded certification response.
 */
import { localeBlock as L, type CspLocaleBlock } from "./types";

export type SALES_PARTNERRationaleEntry = {
  readonly rationale: CspLocaleBlock;
  readonly source: string;
};

export const SALES_PARTNER_RATIONALES: Readonly<Record<string, { rationale: CspLocaleBlock; source: string }>> = {
  sp_q01: {
    rationale: L(
      "Never confuse merchant-configurable seller programs with Aipify’s Certified Sales Partner seller track.",
      "Ikke forveksle merchant-konfigurerbare selgerprogrammer med Aipifys Certified Sales Partner-spor.",
      "Förväxla inte merchantkonfigurerbara säljarprogram med Aipifys Certified Sales Partner-spår.",
      "Forveksle ikke merchant-konfigurerbare sælgerprogrammer med Aipifys Certified Sales Partner-spor.",
      "Nie myl programów sprzedawców merchanta z torem Certified Sales Partner Aipify.",
      "Не плутайте програми продавців мерчанта з треком Certified Sales Partner Aipify.",
      "No confunda programas de vendedores del comerciante con la vía Certified Sales Partner de Aipify.",
    ),
    source: "Academy Sales Partner blueprint 01",
  },
  sp_q02: {
    rationale: L(
      "Merchant Sales Partner fits customers who operate their own offer and want controlled seller recruitment.",
      "Merchant Sales Partner passer kunder som driver eget tilbud og vil ha kontrollert selgerrekruttering.",
      "Merchant Sales Partner passar kunder som driver eget erbjudande och vill ha kontrollerad säljarrekrytering.",
      "Merchant Sales Partner passer til kunder, der driver eget tilbud og vil have kontrolleret sælgerrekruttering.",
      "Sales Partner merchanta pasuje do klientów z własną ofertą i kontrolowaną rekrutacją sprzedawców.",
      "Sales Partner мерчанта підходить клієнтам із власною пропозицією та контрольованим набором продавців.",
      "Sales Partner del comerciante encaja con clientes con oferta propia y captación controlada de vendedores.",
    ),
    source: "Academy Sales Partner blueprint 02",
  },
  sp_q03: {
    rationale: L(
      "Keep capacity (limits) and features (entitlements) separate in every sales conversation.",
      "Hold kapasitet (grenser) og funksjoner (rettigheter) atskilt i hver salgssamtale.",
      "Håll kapacitet (gränser) och funktioner (rättigheter) åtskilda i varje säljsamtal.",
      "Hold kapacitet (grænser) og funktioner (rettigheder) adskilt i hver salgssamtale.",
      "Rozdziel pojemność (limity) i funkcje (uprawnienia) w każdej rozmowie sprzedażowej.",
      "Розділяйте місткість (ліміти) і функції (права) у кожній продажній розмові.",
      "Separe capacidad (límites) y funciones (derechos) en cada conversación de venta.",
    ),
    source: "Academy Sales Partner blueprint 03",
  },
  sp_q04: {
    rationale: L(
      "Recruitment pages support discovery and applications — they do not auto-approve sellers.",
      "Rekrutteringssider støtter oppdagelse og søknader — de godkjenner ikke selgere automatisk.",
      "Rekryteringssidor stöder upptäckt och ansökningar — de auto-godkänner inte säljare.",
      "Rekrutteringssider understøtter opdagelse og ansøgninger — de autogodkender ikke sælgere.",
      "Strony rekrutacyjne wspierają odkrywanie i zgłoszenia — nie zatwierdzają automatycznie.",
      "Рекрутингові сторінки підтримують ознайомлення й заявки — не схвалюють автоматично.",
      "Las páginas de captación permiten descubrir y solicitar — no aprueban automáticamente.",
    ),
    source: "Academy Sales Partner blueprint 04",
  },
  sp_q05: {
    rationale: L(
      "Merchant programs use manual applicant approval — sellers are not auto-activated.",
      "Merchant-programmer bruker manuell søknadsgodkjenning — selgere aktiveres ikke automatisk.",
      "Merchantprogram använder manuell ansökandegodkännande — säljare aktiveras inte automatiskt.",
      "Merchant-programmer bruger manuel ansøgergodkendelse — sælgere aktiveres ikke automatisk.",
      "Programy merchanta używają ręcznego zatwierdzania — sprzedawcy nie są autoaktywowani.",
      "Програми мерчанта використовують ручне схвалення — продавців не активують автоматично.",
      "Los programas del comerciante usan aprobación manual — los vendedores no se autoactivan.",
    ),
    source: "Academy Sales Partner blueprint 05",
  },
  sp_q06: {
    rationale: L(
      "Approved sellers are invited into merchant-controlled seller access — not given public admin passwords.",
      "Godkjente selgere inviteres inn i merchant-kontrollert selgeradgang — ikke offentlige adminpassord.",
      "Godkända säljare bjuds in till merchantkontrollerad säljaråtkomst — inte offentliga adminlösenord.",
      "Godkendte sælgere inviteres til merchant-kontrolleret sælgeradgang — ikke offentlige adminadgangskoder.",
      "Zatwierdzeni sprzedawcy są zapraszani do kontrolowanego dostępu — nie dostają publicznych haseł admina.",
      "Схвалених продавців запрошують до контрольованого доступу — не дають публічних паролів адміна.",
      "Los vendedores aprobados se invitan a un acceso controlado — no reciben contraseñas de admin públicas.",
    ),
    source: "Academy Sales Partner blueprint 06",
  },
  sp_q07: {
    rationale: L(
      "Referral links attribute — they do not guarantee earnings or unlock other tenants.",
      "Henvisningslenker attribuerer — de garanterer ikke inntjening eller låser opp andre tenanter.",
      "Hänvisningslänkar attribuerar — de garanterar inte intjäning eller låser upp andra tenanter.",
      "Henvisningslinks attribuerer — de garanterer ikke indtjening eller låser andre tenants op.",
      "Linki polecające atrybują — nie gwarantują zarobków ani nie odblokowują innych tenantów.",
      "Реферальні посилання атрибутують — не гарантують заробіток і не відкривають інші tenant’и.",
      "Los enlaces de referidos atribuyen — no garantizan ingresos ni desbloquean otros tenants.",
    ),
    source: "Academy Sales Partner blueprint 07",
  },
  sp_q08: {
    rationale: L(
      "Commission consideration needs verified purchase attribution — clicks alone are not earnings.",
      "Provisjonsvurdering krever verifisert kjøpsattribusjon — klikk alene er ikke inntjening.",
      "Provisionsövervägande kräver verifierad köpattribuering — klick ensamma är inte intjäning.",
      "Provisionsvurdering kræver verificeret købsattribuering — klik alene er ikke indtjening.",
      "Rozważanie prowizji wymaga atrybucji zweryfikowanego zakupu — same kliknięcia to nie zarobek.",
      "Розгляд комісії потребує атрибуції перевіреної покупки — самі кліки не є заробітком.",
      "La comisión requiere atribución de compra verificada — los clics solos no son ingresos.",
    ),
    source: "Academy Sales Partner blueprint 08",
  },
  sp_q09: {
    rationale: L(
      "Merchant fixed commissions are merchant-configured and distinct from Aipify CSP fixed snapshots.",
      "Merchant faste provisjoner er merchant-konfigurert og atskilt fra Aipify CSP faste snapshots.",
      "Merchant fasta provisioner är merchantkonfigurerade och skilda från Aipify CSP fasta snapshots.",
      "Merchant faste provisioner er merchant-konfigurerede og adskilt fra Aipify CSP faste snapshots.",
      "Stałe prowizje merchanta są konfigurowane przez merchanta i odrębne od snapshotów CSP Aipify.",
      "Фіксовані комісії мерчанта налаштовує мерчант і вони відмінні від snapshot CSP Aipify.",
      "Las comisiones fijas del comerciante las configura el comerciante y son distintas de los snapshots CSP de Aipify.",
    ),
    source: "Academy Sales Partner blueprint 09",
  },
  sp_q10: {
    rationale: L(
      "Percent mode uses verified eligible net — not inventing bases or pre-purchase payouts.",
      "Prosentmodus bruker verifisert kvalifisert netto — ikke oppdiktede baser eller før-kjøp-utbetalinger.",
      "Procentläge använder verifierat kvalificerat netto — inte påhittade baser eller före-köp-utbetalningar.",
      "Procenttilstand bruger verificeret kvalificeret netto — ikke opdigtede baser eller før-køb-udbetalinger.",
      "Tryb procentowy używa zweryfikowanego kwalifikowanego netto — nie wymyślonych baz.",
      "Відсотковий режим використовує перевірене кваліфіковане нетто — не вигадані бази.",
      "El modo porcentaje usa el neto elegible verificado — no bases inventadas.",
    ),
    source: "Academy Sales Partner blueprint 10",
  },
  sp_q11: {
    rationale: L(
      "Precedence: merchant may set product-specific rules that specialize defaults — under merchant control.",
      "Presedens: merchant kan sette produktspesifikke regler som spesialiserer standarder — under merchant-kontroll.",
      "Företräde: merchant kan sätta produktspecifika regler som specialiserar standarder — under merchantkontroll.",
      "Præcedens: merchant kan sætte produktspecifikke regler, der specialiserer standarder — under merchant-kontrol.",
      "Pierwszeństwo: merchant może ustawić reguły produktowe specjalizujące domyślne.",
      "Пріоритет: мерчант може встановити продуктові правила, що спеціалізують типові.",
      "Precedencia: el comerciante puede definir reglas por producto que especializan los valores predeterminados.",
    ),
    source: "Academy Sales Partner blueprint 11",
  },
  sp_q12: {
    rationale: L(
      "First confirmed payment may trigger qualification per merchant rules — distinct from CSP period-2 fixed earning.",
      "Første bekreftede betaling kan trigge kvalifisering etter merchant-regler — atskilt fra CSP periode-2 fast inntjening.",
      "Första bekräftade betalningen kan trigga kvalificering enligt merchantregler — skild från CSP period-2 fast intjäning.",
      "Første bekræftede betaling kan trigge kvalificering efter merchant-regler — adskilt fra CSP periode-2 fast indtjening.",
      "Pierwsza potwierdzona płatność może uruchomić kwalifikację według reguł merchanta — odrębnie od CSP.",
      "Перший підтверджений платіж може запустити кваліфікацію за правилами мерчанта — окремо від CSP.",
      "El primer pago confirmado puede disparar cualificación según reglas del comerciante — distinto de CSP.",
    ),
    source: "Academy Sales Partner blueprint 12",
  },
  sp_q13: {
    rationale: L(
      "Keep CSP seller economics separate from merchant-configurable commission triggers.",
      "Hold CSP-selgerøkonomi atskilt fra merchant-konfigurerbare provisjonstriggere.",
      "Håll CSP-säljarekonomi åtskild från merchantkonfigurerbara provisionstriggers.",
      "Hold CSP-sælgerøkonomi adskilt fra merchant-konfigurerbare provisionstriggere.",
      "Rozdziel ekonomię sprzedawców CSP od konfigurowalnych wyzwalaczy prowizji merchanta.",
      "Розділяйте економіку продавців CSP і налаштовувані тригери комісії мерчанта.",
      "Separe la economía de vendedores CSP de los disparadores de comisión configurables del comerciante.",
    ),
    source: "Academy Sales Partner blueprint 13",
  },
  sp_q14: {
    rationale: L(
      "Per-payment qualification is optional and configuration-dependent — never invent universal payouts.",
      "Kvalifisering per betaling er valgfri og konfigurasjonsavhengig — aldri finn opp universelle utbetalinger.",
      "Kvalificering per betalning är valfri och konfigurationsberoende — hitta aldrig på universella utbetalningar.",
      "Kvalificering pr. betaling er valgfri og konfigurationsafhængig — opfind aldrig universelle udbetalinger.",
      "Kwalifikacja per płatność jest opcjonalna i zależna od konfiguracji.",
      "Кваліфікація за платежем є опційною і залежить від конфігурації.",
      "La cualificación por pago es opcional y depende de la configuración.",
    ),
    source: "Academy Sales Partner blueprint 14",
  },
  sp_q15: {
    rationale: L(
      "Pending ≠ earned ≠ paid out. Treat ledger phases honestly.",
      "Ventende ≠ opptjent ≠ utbetalt. Behandle ledger-faser ærlig.",
      "Väntande ≠ intjänad ≠ utbetald. Behandla ledgerfaser ärligt.",
      "Afventende ≠ optjent ≠ udbetalt. Behandl ledger-faser ærligt.",
      "Oczekująca ≠ zarobiona ≠ wypłacona. Traktuj fazy ledger uczciwie.",
      "Очікувана ≠ зароблена ≠ виплачена. Чесно ставтеся до фаз ledger.",
      "Pendiente ≠ ganada ≠ pagada. Trate las fases del ledger con honestidad.",
    ),
    source: "Academy Sales Partner blueprint 15",
  },
  sp_q16: {
    rationale: L(
      "Refunds/chargebacks can reverse or adjust commission — never promise non-adjustable earnings.",
      "Refusjoner/chargebacks kan reversere eller justere provisjon — aldri lov ikke-justerbar inntjening.",
      "Återbetalningar/chargebacks kan reversera eller justera provision — lova aldrig icke-justerbar intjäning.",
      "Refusioner/chargebacks kan reversere eller justere provision — lov aldrig ikke-justerbar indtjening.",
      "Zwroty/chargebacki mogą odwrócić lub skorygować prowizję — nigdy nie obiecuj niezmiennych zarobków.",
      "Повернення/chargeback можуть сторнувати або скоригувати комісію — ніколи не обіцяйте незмінний заробіток.",
      "Los reembolsos/chargebacks pueden revertir o ajustar la comisión — nunca prometa ingresos inajustables.",
    ),
    source: "Academy Sales Partner blueprint 16",
  },
  sp_q17: {
    rationale: L(
      "Payouts follow merchant settlement controls; earned status is not the same as cash received.",
      "Utbetalinger følger merchant-avregningskontroller; opptjent status er ikke det samme som mottatte kontanter.",
      "Utbetalningar följer merchantavräkningskontroller; intjänad status är inte samma sak som mottagna kontanter.",
      "Udbetalinger følger merchant-afregningskontroller; optjent status er ikke det samme som modtagne kontanter.",
      "Wypłaty podlegają kontroli rozliczeń merchanta; status zarobiony ≠ gotówka.",
      "Виплати підпорядковані контролю розрахунків мерчанта; статус «зароблено» ≠ готівка.",
      "Los pagos siguen controles de liquidación del comerciante; ganado ≠ efectivo recibido.",
    ),
    source: "Academy Sales Partner blueprint 17",
  },
  sp_q18: {
    rationale: L(
      "Transparency for sellers means terms and approved materials — not other people’s private data or platform secrets.",
      "Åpenhet for selgere betyr vilkår og godkjent materiell — ikke andres private data eller plattformhemmeligheter.",
      "Transparens för säljare betyder villkor och godkänt material — inte andras privata data eller plattformshemiligheter.",
      "Gennemsigtighed for sælgere betyder vilkår og godkendt materiale — ikke andres private data eller platformhemmeligheder.",
      "Przejrzystość dla sprzedawców to warunki i zatwierdzone materiały — nie cudze dane ani tajemnice platformy.",
      "Прозорість для продавців — умови та схвалені матеріали, не чужі дані чи секрети платформи.",
      "La transparencia para vendedores son términos y materiales aprobados — no datos ajenos ni secretos de plataforma.",
    ),
    source: "Academy Sales Partner blueprint 18",
  },
  sp_q19: {
    rationale: L(
      "Tenant isolation is mandatory — no cross-customer browsing of private commercial data.",
      "Tenantisolasjon er obligatorisk — ingen kryss-kunde-browsing av private forretningsdata.",
      "Tenantisolering är obligatorisk — ingen kors-kund-bläddring av privata affärsdata.",
      "Tenantisolering er obligatorisk — ingen kryds-kunde-gennemsyn af private forretningsdata.",
      "Izolacja tenanta jest obowiązkowa — bez przeglądania prywatnych danych handlowych innych klientów.",
      "Ізоляція tenant обов’язкова — без перегляду приватних комерційних даних інших клієнтів.",
      "El aislamiento de tenant es obligatorio — sin explorar datos comerciales privados de otros clientes.",
    ),
    source: "Academy Sales Partner blueprint 19",
  },
  sp_q20: {
    rationale: L(
      "Ethical sales: no guaranteed earnings, honest phases, and no confusion with Aipify CSP economics.",
      "Etisk salg: ingen garantert inntjening, ærlige faser, og ingen forveksling med Aipify CSP-økonomi.",
      "Etisk försäljning: ingen garanterad intjäning, ärliga faser och ingen förväxling med Aipify CSP-ekonomi.",
      "Etisk salg: ingen garanteret indtjening, ærlige faser og ingen forveksling med Aipify CSP-økonomi.",
      "Etyczna sprzedaż: bez gwarantowanych zarobków, uczciwe fazy, bez mylenia z ekonomią CSP Aipify.",
      "Етичний продаж: без гарантованого заробітку, чесні фази, без плутанини з економікою CSP Aipify.",
      "Venta ética: sin ingresos garantizados, fases honestas y sin confundir con la economía CSP de Aipify.",
    ),
    source: "Academy Sales Partner blueprint 20",
  },
};

