/**
 * SERVER-ONLY — Kompis Bedrift practice rationales + source refs.
 * Returned only after server confirmation in practice mode — never in start payload or graded certification response.
 */
import { localeBlock as L, type CspLocaleBlock } from "./types";

export type KOMPIS_BEDRIFTRationaleEntry = {
  readonly rationale: CspLocaleBlock;
  readonly source: string;
};

export const KOMPIS_BEDRIFT_RATIONALES: Readonly<Record<string, { rationale: CspLocaleBlock; source: string }>> = {
  kb_q01: {
    rationale: L(
      "Kompis Bedrift is the internal employee companion; Kompis Web serves public website visitors. They are separate products.",
      "Kompis Bedrift er den interne ansattkompisen; Kompis Web betjener offentlige nettstedbesøkende. De er separate produkter.",
      "Kompis Bedrift är den interna medarbetarkompisen; Kompis Web betjänar offentliga webbplatsbesökare. De är separata produkter.",
      "Kompis Bedrift er den interne medarbejderkompagnon; Kompis Web betjener offentlige hjemmesidebesøgende. De er separate produkter.",
      "Kompis Bedrift to wewnętrzny towarzysz pracowników; Kompis Web obsługuje publicznych odwiedzających. To osobne produkty.",
      "Kompis Bedrift — внутрішній помічник для співробітників; Kompis Web — для публічних відвідувачів сайту. Це окремі продукти.",
      "Kompis Bedrift es el compañero interno para empleados; Kompis Web atiende a visitantes públicos. Son productos separados.",
    ),
    source: "Academy Bedrift blueprint 01",
  },
  kb_q02: {
    rationale: L(
      "Kompis Bedrift is for employees inside the customer tenant, not for public visitors.",
      "Kompis Bedrift er for ansatte i kundens tenant, ikke for offentlige besøkende.",
      "Kompis Bedrift är för medarbetare i kundens tenant, inte för offentliga besökare.",
      "Kompis Bedrift er til medarbejdere i kundens tenant, ikke til offentlige besøgende.",
      "Kompis Bedrift jest dla pracowników w tenancie klienta, nie dla publicznych odwiedzających.",
      "Kompis Bedrift — для співробітників у tenant клієнта, не для публічних відвідувачів.",
      "Kompis Bedrift es para empleados en el tenant del cliente, no para visitantes públicos.",
    ),
    source: "Academy Bedrift blueprint 02",
  },
  kb_q03: {
    rationale: L(
      "Kompis Bedrift availability follows an explicit product license on the customer workspace — not a verbal promise or Web-only trial.",
      "Kompis Bedrift følger en eksplisitt produktlisens på kundens arbeidsområde — ikke muntlige løfter eller kun Web-prøve.",
      "Kompis Bedrift följer en uttrycklig produktlicens på kundens arbetsyta — inte muntliga löften eller endast Web-prov.",
      "Kompis Bedrift følger en eksplicit produktlicens på kundens arbejdsområde — ikke mundtlige løfter eller kun Web-prøve.",
      "Dostępność Kompis Bedrift wynika z wyraźnej licencji produktu — nie z ustnych obietnic ani samej próby Web.",
      "Доступність Kompis Bedrift залежить від явної ліцензії продукту — не від усних обіцянок чи лише пробної Web.",
      "La disponibilidad de Kompis Bedrift depende de una licencia explícita — no de promesas verbales ni solo de una prueba Web.",
    ),
    source: "Academy Bedrift blueprint 03",
  },
  kb_q04: {
    rationale: L(
      "Employee access is invitation-based under the customer’s organization license — employees do not buy personal Bedrift licenses.",
      "Ansattilgang er invitasjonsbasert under kundens organisasjonslisens — ansatte kjøper ikke personlige Bedrift-lisenser.",
      "Medarbetaråtkomst är inbjudningsbaserad under kundens organisationslicens — medarbetare köper inte personliga Bedrift-licenser.",
      "Medarbejderadgang er invitationsbaseret under kundens organisationslicens — medarbejdere køber ikke personlige Bedrift-licenser.",
      "Dostęp pracowników jest oparty na zaproszeniu w ramach licencji organizacji klienta.",
      "Доступ співробітників базується на запрошенні в межах ліцензії організації клієнта.",
      "El acceso de empleados se basa en invitaciones bajo la licencia de la organización del cliente.",
    ),
    source: "Academy Bedrift blueprint 04",
  },
  kb_q05: {
    rationale: L(
      "Role-based access limits internal knowledge and actions to what each role is allowed to see and do.",
      "Rollebasert tilgang begrenser intern kunnskap og handlinger til det hver rolle får se og gjøre.",
      "Rollbaserad åtkomst begränsar intern kunskap och åtgärder till det varje roll får se och göra.",
      "Rollebaseret adgang begrænser intern viden og handlinger til det, hver rolle må se og gøre.",
      "Dostęp oparty na rolach ogranicza wiedzę i działania do tego, co wolno danej roli.",
      "Рольовий доступ обмежує знання й дії тим, що дозволено ролі.",
      "El acceso por roles limita el conocimiento y las acciones a lo permitido para cada rol.",
    ),
    source: "Academy Bedrift blueprint 05",
  },
  kb_q06: {
    rationale: L(
      "Tenant isolation is mandatory: internal Bedrift knowledge stays inside the owning customer organization.",
      "Tenantisolasjon er obligatorisk: intern Bedrift-kunnskap blir i eierorganisasjonen.",
      "Tenantisolering är obligatorisk: intern Bedrift-kunskap stannar i den ägande kundorganisationen.",
      "Tenantisolering er obligatorisk: intern Bedrift-viden forbliver i den ejende kundeorganisation.",
      "Izolacja tenanta jest obowiązkowa: wiedza Bedrift pozostaje w organizacji właściciela.",
      "Ізоляція tenant обов’язкова: знання Bedrift залишаються в організації-власнику.",
      "El aislamiento de tenant es obligatorio: el conocimiento Bedrift permanece en la organización propietaria.",
    ),
    source: "Academy Bedrift blueprint 06",
  },
  kb_q07: {
    rationale: L(
      "Guidance must come from administrator-approved internal sources — not rumors or unauthorized scrapes.",
      "Veiledning skal komme fra administratorgodkjente interne kilder — ikke rykter eller uautorisert skraping.",
      "Vägledning ska komma från administratörsgodkända interna källor — inte rykten eller obehörig skrapning.",
      "Vejledning skal komme fra administratorgodkendte interne kilder — ikke rygter eller uautoriseret skrabning.",
      "Wskazówki muszą pochodzić z zatwierdzonych źródeł wewnętrznych.",
      "Підказки мають походити зі схвалених внутрішніх джерел.",
      "La guía debe proceder de fuentes internas aprobadas.",
    ),
    source: "Academy Bedrift blueprint 07",
  },
  kb_q08: {
    rationale: L(
      "Internal documents and public FAQ have different audiences and must not be mixed casually.",
      "Interne dokumenter og offentlig FAQ har ulike målgrupper og skal ikke blandes uforsiktig.",
      "Interna dokument och offentlig FAQ har olika målgrupper och får inte blandas oaktsamt.",
      "Interne dokumenter og offentlig FAQ har forskellige målgrupper og må ikke blandes ubetænksomt.",
      "Dokumenty wewnętrzne i publiczne FAQ mają różne odbiorców i nie wolno ich mieszać.",
      "Внутрішні документи та публічний FAQ мають різні аудиторії й їх не можна змішувати.",
      "Los documentos internos y el FAQ público tienen audiencias distintas y no deben mezclarse.",
    ),
    source: "Academy Bedrift blueprint 08",
  },
  kb_q09: {
    rationale: L(
      "Low confidence must surface honestly and escalate — never invent certainty.",
      "Lav tillit skal synliggjøres ærlig og eskaleres — aldri finne på sikkerhet.",
      "Lågt förtroende ska synas ärligt och eskaleras — aldrig hitta på säkerhet.",
      "Lav tillid skal synliggøres ærligt og eskaleres — aldrig opfinde sikkerhed.",
      "Niska pewność musi być ujawniona i eskalowana — nigdy nie wymyślać pewności.",
      "Низька впевненість має бути чесно показана й ескальована — ніколи не вигадувати певність.",
      "La baja confianza debe mostrarse con honestidad y escalarse — nunca inventar certeza.",
    ),
    source: "Academy Bedrift blueprint 09",
  },
  kb_q10: {
    rationale: L(
      "Stale internal sources create wrong operational guidance; freshness is part of trustworthy knowledge.",
      "Utdaterte interne kilder gir feil operativ veiledning; aktualitet er del av pålitelig kunnskap.",
      "Föråldrade interna källor ger fel operativ vägledning; aktualitet är del av tillförlitlig kunskap.",
      "Forældede interne kilder giver forkert operativ vejledning; aktualitet er del af pålidelig viden.",
      "Nieaktualne źródła dają złe wskazówki operacyjne; świeżość jest częścią wiarygodnej wiedzy.",
      "Застарілі джерела дають хибні операційні підказки; актуальність — частина надійних знань.",
      "Las fuentes obsoletas dan orientación operativa errónea; la frescura forma parte del conocimiento fiable.",
    ),
    source: "Academy Bedrift blueprint 10",
  },
  kb_q11: {
    rationale: L(
      "Integrations start read-only; expanding write or sensitive rights requires explicit customer approval.",
      "Integrasjoner starter skrivebeskyttet; utvidede skriverettigheter krever eksplisitt kundegodkjenning.",
      "Integrationer startar skrivskyddade; utökade skrivrättigheter kräver uttryckligt kundgodkännande.",
      "Integrationer starter skrivebeskyttet; udvidede skriverettigheder kræver eksplicit kundegodkendelse.",
      "Integracje zaczynają od odczytu; szersze uprawnienia wymagają wyraźnej zgody klienta.",
      "Інтеграції починаються з читання; ширші права потребують явної згоди клієнта.",
      "Las integraciones empiezan en solo lectura; ampliar permisos requiere aprobación explícita del cliente.",
    ),
    source: "Academy Bedrift blueprint 11",
  },
  kb_q12: {
    rationale: L(
      "Sensitive actions require human approval under Trust & Action rules — prepare, then approve, then execute.",
      "Sensitive handlinger krever menneskelig godkjenning under Trust & Action — forbered, godkjenn, utfør.",
      "Känsliga åtgärder kräver mänskligt godkännande under Trust & Action — förbered, godkänn, utför.",
      "Sensitive handlinger kræver menneskelig godkendelse under Trust & Action — forbered, godkend, udfør.",
      "Wrażliwe działania wymagają zatwierdzenia człowieka — przygotuj, zatwierdź, wykonaj.",
      "Чутливі дії потребують схвалення людини — підготуй, схвали, виконай.",
      "Las acciones sensibles requieren aprobación humana — preparar, aprobar, ejecutar.",
    ),
    source: "Academy Bedrift blueprint 12",
  },
  kb_q13: {
    rationale: L(
      "Onboarding support means guided approved knowledge — not auto-signing contracts or exposing private data.",
      "Onboarding-støtte betyr veiledet godkjent kunnskap — ikke autosignering av kontrakter eller eksponering av private data.",
      "Onboarding-stöd betyder vägledd godkänd kunskap — inte autosignering av avtal eller exponering av privata data.",
      "Onboarding-støtte betyder vejledt godkendt viden — ikke autosignering af kontrakter eller eksponering af private data.",
      "Wsparcie onboardingu to zatwierdzona wiedza — nie autosygnatura umów ani ujawnianie danych.",
      "Підтримка онбордингу — це схвалені знання, не автопідпис договорів і не розкриття даних.",
      "El apoyo al onboarding es conocimiento aprobado — no firmar contratos ni exponer datos privados.",
    ),
    source: "Academy Bedrift blueprint 13",
  },
  kb_q14: {
    rationale: L(
      "Accurate sales talk: support for approved procedures, not unsupervised company automation.",
      "Korrekt salgstale: støtte til godkjente prosedyrer, ikke uovervåket selskapsautomatisering.",
      "Korrekt säljprat: stöd för godkända procedurer, inte oövervakad företagsautomation.",
      "Korrekt salgstale: støtte til godkendte procedurer, ikke uovervåget virksomhedsautomatisering.",
      "Poprawna sprzedaż: wsparcie zatwierdzonych procedur, nie niesuperwizowana automatyzacja.",
      "Коректний продаж: підтримка схвалених процедур, не безконтрольна автоматизація.",
      "Venta precisa: apoyo a procedimientos aprobados, no automatización no supervisada.",
    ),
    source: "Academy Bedrift blueprint 14",
  },
  kb_q15: {
    rationale: L(
      "Outbound communication follows customer permissions; Aipify does not impersonate people.",
      "Utgående kommunikasjon følger kundens tillatelser; Aipify utgir seg ikke for mennesker.",
      "Utgående kommunikation följer kundens behörigheter; Aipify utger sig inte för människor.",
      "Udgående kommunikation følger kundens tilladelser; Aipify udgiver sig ikke for mennesker.",
      "Komunikacja wychodząca podlega uprawnieniom klienta; Aipify nie podszywa się pod ludzi.",
      "Вихідна комунікація підпорядкована дозволам клієнта; Aipify не видає себе за людей.",
      "La comunicación saliente sigue los permisos del cliente; Aipify no se hace pasar por personas.",
    ),
    source: "Academy Bedrift blueprint 15",
  },
  kb_q16: {
    rationale: L(
      "Meeting follow-up is prepare-and-review within supported scope — never impersonation or silent private recording.",
      "Møteoppfølging er forbered-og-gjennomgå innen støttet omfang — aldri etterligning eller stille privat opptak.",
      "Mötesuppföljning är förbered-och-granska inom stött omfång — aldrig imitering eller tyst privat inspelning.",
      "Mødeopfølgning er forbered-og-gennemgå inden for understøttet omfang — aldrig efterligning eller stille privat optagelse.",
      "Follow-up to przygotuj-i-przejrzyj w obsługiwanym zakresie — nigdy podszywanie ani ciche nagrywanie.",
      "Follow-up — це підготуй-і-переглянь у підтримуваному обсязі — ніколи видавання себе за когось чи тихий запис.",
      "El seguimiento es preparar-y-revisar dentro del alcance — nunca impersonación ni grabación silenciosa.",
    ),
    source: "Academy Bedrift blueprint 16",
  },
  kb_q17: {
    rationale: L(
      "Customers retain control to remove or suspend employee access; access is not permanent by default.",
      "Kunder beholder kontroll til å fjerne eller suspendere ansattilgang; tilgang er ikke permanent som standard.",
      "Kunder behåller kontroll att ta bort eller stänga av medarbetaråtkomst; åtkomst är inte permanent som standard.",
      "Kunder beholder kontrol til at fjerne eller suspendere medarbejderadgang; adgang er ikke permanent som standard.",
      "Klienci zachowują kontrolę usuwania/zawieszania dostępu; dostęp nie jest domyślnie wieczny.",
      "Клієнти зберігають контроль видалення/призупинення доступу; доступ не є вічним за замовчуванням.",
      "Los clientes conservan el control para quitar o suspender acceso; el acceso no es permanente por defecto.",
    ),
    source: "Academy Bedrift blueprint 17",
  },
  kb_q18: {
    rationale: L(
      "Never conflate seat/limit capacity with feature entitlement — both must be described accurately.",
      "Ikke bland setekapasitet med funksjonsrettigheter — begge må beskrives korrekt.",
      "Blanda inte säteskapacitet med funktionsrättigheter — båda måste beskrivas korrekt.",
      "Bland ikke pladskapacitet med funktionsrettigheder — begge skal beskrives korrekt.",
      "Nie myl pojemności miejsc z uprawnieniami do funkcji — obu trzeba opisać poprawnie.",
      "Не плутайте місткість місць із правами на функції — обидва треба описувати точно.",
      "No confunda capacidad de plazas con derechos de funciones — ambos deben describirse con precisión.",
    ),
    source: "Academy Bedrift blueprint 18",
  },
  kb_q19: {
    rationale: L(
      "Safe support: approved guidance plus escalation — never fake zero-ticket guarantees.",
      "Trygg support: godkjent veiledning pluss eskalering — aldri falske null-sak-garantier.",
      "Säker support: godkänd vägledning plus eskalering — aldrig falska nollärende-garantier.",
      "Sikker support: godkendt vejledning plus eskalering — aldrig falske nul-sag-garantier.",
      "Bezpieczne wsparcie: zatwierdzone wskazówki i eskalacja — nigdy fałszywe gwarancje zero zgłoszeń.",
      "Безпечна підтримка: схвалені підказки плюс ескалація — ніколи фальшиві гарантії нуля звернень.",
      "Soporte seguro: guía aprobada más escalado — nunca garantías falsas de cero tickets.",
    ),
    source: "Academy Bedrift blueprint 19",
  },
  kb_q20: {
    rationale: L(
      "People First: Kompis Bedrift augments employees; it does not replace human accountability or invent unsupported automation.",
      "People First: Kompis Bedrift forsterker ansatte; den erstatter ikke menneskelig ansvar eller finner opp ustøttet automatisering.",
      "People First: Kompis Bedrift förstärker medarbetare; den ersätter inte mänskligt ansvar eller hittar på ostödd automation.",
      "People First: Kompis Bedrift forstærker medarbejdere; den erstatter ikke menneskeligt ansvar eller opfinder ikke-understøttet automatisering.",
      "People First: Kompis Bedrift wzmacnia pracowników; nie zastępuje odpowiedzialności człowieka.",
      "People First: Kompis Bedrift підсилює співробітників; не замінює відповідальність людини.",
      "People First: Kompis Bedrift refuerza a las personas; no sustituye la responsabilidad humana.",
    ),
    source: "Academy Bedrift blueprint 20",
  },
};

