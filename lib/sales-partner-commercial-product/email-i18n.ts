/** Seven-locale copy for Sales Partner system email templates. */
export const SALES_PARTNER_EMAIL_LOCALES = ["en","no","sv","da","pl","uk","es"] as const;
export type SalesPartnerEmailLocale = (typeof SALES_PARTNER_EMAIL_LOCALES)[number];
export type SalesPartnerEmailCopyFields = { subject: Record<string, string>; intro: Record<string, string>; cta: Record<string, string> };
export const SALES_PARTNER_EMAIL_COPY: Record<string, SalesPartnerEmailCopyFields> = {
  partner_application_received: {
    subject: { en: 'We received your partner application', no: 'Vi har mottatt partnersøknaden din', sv: 'Vi har tagit emot din partneransökan', da: 'Vi har modtaget din partneransøgning', pl: 'Otrzymaliśmy Twoją aplikację partnerską', uk: 'Ми отримали вашу партнерську заявку', es: 'Hemos recibido tu solicitud de socio' },
    intro: { en: 'Thank you for applying. We will review your application and follow up soon.', no: 'Takk for søknaden. Vi vurderer den og følger opp snart.', sv: 'Tack för ansökan. Vi granskar den och återkommer snart.', da: 'Tak for ansøgningen. Vi vurderer den og følger op snart.', pl: 'Dziękujemy za zgłoszenie. Przejrzymy je i wkrótce się odezwiemy.', uk: 'Дякуємо за заявку. Ми розглянемо її й невдовзі відповімо.', es: 'Gracias por solicitarlo. Revisaremos la solicitud y te contactaremos pronto.' },
    cta: { en: 'View status', no: 'Se status', sv: 'Visa status', da: 'Se status', pl: 'Zobacz status', uk: 'Переглянути статус', es: 'Ver estado' },
  },
  partner_application_approved: {
    subject: { en: 'Your partner application was approved', no: 'Partnersøknaden din er godkjent', sv: 'Din partneransökan har godkänts', da: 'Din partneransøgning er godkendt', pl: 'Twoja aplikacja partnerska została zatwierdzona', uk: 'Вашу партнерську заявку схвалено', es: 'Tu solicitud de socio fue aprobada' },
    intro: { en: 'Welcome aboard. Your seller access is ready when activation completes.', no: 'Velkommen. Selgertilgang er klar når aktiveringen er fullført.', sv: 'Välkommen. Säljaråtkomst är klar när aktiveringen är klar.', da: 'Velkommen. Sælgeradgang er klar, når aktiveringen er fuldført.', pl: 'Witamy. Dostęp sprzedawcy będzie gotowy po zakończeniu aktywacji.', uk: 'Ласкаво просимо. Доступ продавця буде готовий після завершення активації.', es: 'Bienvenido. El acceso de vendedor estará listo cuando termine la activación.' },
    cta: { en: 'Open seller portal', no: 'Åpne selgerportalen', sv: 'Öppna säljarportalen', da: 'Åbn sælgerportalen', pl: 'Otwórz portal sprzedawcy', uk: 'Відкрити портал продавця', es: 'Abrir portal de vendedor' },
  },
  partner_application_rejected: {
    subject: { en: 'Update on your partner application', no: 'Oppdatering om partnersøknaden din', sv: 'Uppdatering om din partneransökan', da: 'Opdatering om din partneransøgning', pl: 'Aktualizacja Twojej aplikacji partnerskiej', uk: 'Оновлення щодо партнерської заявки', es: 'Actualización de tu solicitud de socio' },
    intro: { en: 'We cannot approve your application at this time. Contact customer service if you need clarification.', no: 'Vi kan ikke godkjenne søknaden nå. Kontakt kundeservice hvis du trenger avklaring.', sv: 'Vi kan inte godkänna ansökan just nu. Kontakta kundservice om du behöver förtydligande.', da: 'Vi kan ikke godkende ansøgningen nu. Kontakt kundeservice, hvis du har brug for afklaring.', pl: 'Nie możemy teraz zatwierdzić zgłoszenia. Skontaktuj się z obsługą klienta, jeśli potrzebujesz wyjaśnienia.', uk: 'Наразі ми не можемо схвалити заявку. Зверніться до служби підтримки клієнтів, якщо потрібне уточнення.', es: 'No podemos aprobar la solicitud en este momento. Contacta con atención al cliente si necesitas aclaración.' },
    cta: { en: 'Contact customer service', no: 'Kontakt kundeservice', sv: 'Kontakta kundservice', da: 'Kontakt kundeservice', pl: 'Skontaktuj się z obsługą klienta', uk: 'Звернутися до служби підтримки клієнтів', es: 'Contactar con atención al cliente' },
  },
  partner_invited: {
    subject: {
      en: 'We would like to invite you to become a seller for {company}',
      no: 'Vi ønsker å invitere deg til å bli selger for {company}',
      sv: 'Vi vill bjuda in dig att bli säljare för {company}',
      da: 'Vi vil gerne invitere dig til at blive sælger for {company}',
      pl: 'Chcielibyśmy zaprosić Cię do zostania sprzedawcą dla {company}',
      uk: 'Ми хочемо запросити вас стати продавцем для {company}',
      es: 'Queremos invitarte a ser vendedor de {company}',
    },
    intro: {
      en: '{greeting}\n\nWe at {company} would like to invite you to join our seller team. You can present and sell our products and services.\n\nAs a seller you get your own seller panel, where you can learn the products, find available sales material, and follow your own sales and commissions according to our published terms.\n\nOpen the invitation to read about the program and register. If you already have an account, sign in and continue with this invitation.\n\nWe hope to hear from you.',
      no: '{greeting}\n\nVi i {company} ønsker å invitere deg til å bli en del av selgerteamet vårt. Vi tror dette kan være en spennende mulighet for deg som ønsker å presentere og selge produktene og tjenestene våre.\n\nSom selger får du tilgang til ditt eget selgerpanel, der du kan bli kjent med produktene våre, finne tilgjengelig salgsmateriell og følge opp egne salg og provisjoner i tråd med vilkårene våre.\n\nÅpne invitasjonen for å lese om programmet og sende inn registreringen din. Har du allerede en konto, kan du logge inn og fortsette med invitasjonen.\n\nVi håper å høre fra deg.',
      sv: '{greeting}\n\nVi på {company} vill bjuda in dig att bli en del av vårt säljteam. Du kan presentera och sälja våra produkter och tjänster.\n\nSom säljare får du en egen säljarpanel där du kan lära känna produkterna, hitta tillgängligt säljmaterial och följa dina egna försäljningar och provisioner enligt våra publicerade villkor.\n\nÖppna inbjudan för att läsa om programmet och registrera dig. Har du redan ett konto kan du logga in och fortsätta med inbjudan.\n\nVi hoppas höra från dig.',
      da: '{greeting}\n\nVi i {company} vil gerne invitere dig til at blive en del af vores sælgerteam. Du kan præsentere og sælge vores produkter og tjenester.\n\nSom sælger får du dit eget sælgerpanel, hvor du kan lære produkterne at kende, finde tilgængeligt salgsmateriale og følge dine egne salg og provisioner i tråd med vores offentliggjorte vilkår.\n\nÅbn invitationen for at læse om programmet og registrere dig. Har du allerede en konto, kan du logge ind og fortsætte med invitationen.\n\nVi håber at høre fra dig.',
      pl: '{greeting}\n\nW {company} chcemy zaprosić Cię do naszego zespołu sprzedawców. Możesz prezentować i sprzedawać nasze produkty i usługi.\n\nJako sprzedawca otrzymujesz własny panel, w którym poznasz produkty, znajdziesz dostępne materiały sprzedażowe oraz śledzisz własne sprzedaże i prowizje zgodnie z opublikowanymi warunkami.\n\nOtwórz zaproszenie, aby przeczytać o programie i zarejestrować się. Jeśli masz już konto, zaloguj się i kontynuuj z tym zaproszeniem.\n\nMamy nadzieję, że się odezwiesz.',
      uk: '{greeting}\n\nМи в {company} хочемо запросити вас до нашої команди продавців. Ви зможете представляти та продавати наші продукти й послуги.\n\nЯк продавець ви отримаєте власну панель, де зможете ознайомитися з продуктами, знайти доступні матеріали для продажів і відстежувати власні продажі та комісії згідно з опублікованими умовами.\n\nВідкрийте запрошення, щоб прочитати про програму та зареєструватися. Якщо у вас уже є обліковий запис, увійдіть і продовжіть із цим запрошенням.\n\nСподіваємося почути вас.',
      es: '{greeting}\n\nEn {company} queremos invitarte a formar parte de nuestro equipo de ventas. Puedes presentar y vender nuestros productos y servicios.\n\nComo vendedor tendrás tu propio panel, donde podrás conocer los productos, encontrar material de venta disponible y seguir tus propias ventas y comisiones según nuestros términos publicados.\n\nAbre la invitación para leer sobre el programa y registrarte. Si ya tienes una cuenta, inicia sesión y continúa con esta invitación.\n\nEsperamos saber de ti.',
    },
    cta: { en: 'Open invitation', no: 'Åpne invitasjonen', sv: 'Öppna inbjudan', da: 'Åbn invitationen', pl: 'Otwórz zaproszenie', uk: 'Відкрити запрошення', es: 'Abrir invitación' },
  },
  partner_welcome: {
    subject: { en: 'Welcome — your seller account is active', no: 'Velkommen — selgerkontoen din er aktiv', sv: 'Välkommen — ditt säljarkonto är aktivt', da: 'Velkommen — din sælgerkonto er aktiv', pl: 'Witamy — Twoje konto sprzedawcy jest aktywne', uk: 'Ласкаво просимо — обліковий запис продавця активний', es: 'Bienvenido: tu cuenta de vendedor está activa' },
    intro: { en: 'Your seller account is active. Open the portal to start with products, materials, and links.', no: 'Selgerkontoen din er aktiv. Åpne portalen for produkter, materiell og lenker.', sv: 'Ditt säljarkonto är aktivt. Öppna portalen för produkter, material och länkar.', da: 'Din sælgerkonto er aktiv. Åbn portalen for produkter, materiale og links.', pl: 'Konto sprzedawcy jest aktywne. Otwórz portal, aby zacząć od produktów, materiałów i linków.', uk: 'Обліковий запис продавця активний. Відкрийте портал для продуктів, матеріалів і посилань.', es: 'Tu cuenta de vendedor está activa. Abre el portal para empezar con productos, materiales y enlaces.' },
    cta: { en: 'Open portal', no: 'Åpne portal', sv: 'Öppna portal', da: 'Åbn portal', pl: 'Otwórz portal', uk: 'Відкрити портал', es: 'Abrir portal' },
  },
  academy_completed: {
    subject: { en: 'Academy completed', no: 'Academy fullført', sv: 'Academy slutförd', da: 'Academy fuldført', pl: 'Ukończono Akademię', uk: 'Академію завершено', es: 'Academia completada' },
    intro: { en: 'You completed the required academy training.', no: 'Du har fullført nødvendig Academy-opplæring.', sv: 'Du har slutfört den obligatoriska Academy-utbildningen.', da: 'Du har fuldført den påkrævede Academy-uddannelse.', pl: 'Ukończyłeś wymagane szkolenie Akademii.', uk: 'Ви завершили обов’язкове навчання Академії.', es: 'Completaste la formación obligatoria de la Academia.' },
    cta: { en: 'View certificate', no: 'Se sertifikat', sv: 'Visa certifikat', da: 'Se certifikat', pl: 'Zobacz certyfikat', uk: 'Переглянути сертифікат', es: 'Ver certificado' },
  },
  sale_registered: {
    subject: { en: 'Sale registered', no: 'Salg registrert', sv: 'Försäljning registrerad', da: 'Salg registreret', pl: 'Sprzedaż zarejestrowana', uk: 'Продаж зареєстровано', es: 'Venta registrada' },
    intro: { en: 'A sale was registered on your attribution. Commission follows the program lifecycle when earned.', no: 'Et salg er registrert på din attribusjon. Provisjon følger programmets livssyklus når den er opptjent.', sv: 'En försäljning registrerades på din attribution. Provision följer programmets livscykel när den är intjänad.', da: 'Et salg er registreret på din attribuering. Provision følger programmets livscyklus, når den er optjent.', pl: 'Zarejestrowano sprzedaż na Twojej atrybucji. Prowizja podąża za cyklem programu, gdy zostanie naliczona.', uk: 'Продаж зареєстровано за вашою атрибуцією. Комісія йде за життєвим циклом програми, коли її нараховано.', es: 'Se registró una venta en tu atribución. La comisión sigue el ciclo del programa cuando se gana.' },
    cta: { en: 'View sales', no: 'Se salg', sv: 'Visa försäljning', da: 'Se salg', pl: 'Zobacz sprzedaż', uk: 'Переглянути продажі', es: 'Ver ventas' },
  },
  first_qualifying_sale: {
    subject: { en: 'First qualifying sale', no: 'Første kvalifiserende salg', sv: 'Första kvalificerande försäljningen', da: 'Første kvalificerende salg', pl: 'Pierwsza kwalifikująca sprzedaż', uk: 'Перший кваліфікаційний продаж', es: 'Primera venta calificada' },
    intro: { en: 'Your first qualifying sale is recorded. Keep using your personal sales link.', no: 'Ditt første kvalifiserende salg er registrert. Fortsett å bruke din personlige salgslenke.', sv: 'Din första kvalificerande försäljning är registrerad. Fortsätt använda din personliga säljlink.', da: 'Dit første kvalificerende salg er registreret. Fortsæt med at bruge dit personlige salgslink.', pl: 'Twoja pierwsza kwalifikująca sprzedaż została zapisana. Korzystaj dalej z osobistego linku sprzedaży.', uk: 'Ваш перший кваліфікаційний продаж записано. Продовжуйте використовувати персональне посилання.', es: 'Tu primera venta calificada está registrada. Sigue usando tu enlace de ventas personal.' },
    cta: { en: 'View details', no: 'Se detaljer', sv: 'Visa detaljer', da: 'Se detaljer', pl: 'Zobacz szczegóły', uk: 'Переглянути деталі', es: 'Ver detalles' },
  },
  commission_earned: {
    subject: { en: 'Commission earned', no: 'Provisjon opptjent', sv: 'Provision intjänad', da: 'Provision optjent', pl: 'Naliczono prowizję', uk: 'Комісію нараховано', es: 'Comisión ganada' },
    intro: { en: 'Commission was earned on a qualifying paid period. Registered or pending sales are not listed here.', no: 'Provisjon er opptjent for en kvalifiserende betalt periode. Registrerte eller ventende salg vises ikke her.', sv: 'Provision har intjänats för en kvalificerande betald period. Registrerade eller väntande försäljningar visas inte här.', da: 'Provision er optjent for en kvalificerende betalt periode. Registrerede eller afventende salg vises ikke her.', pl: 'Prowizja została naliczona za kwalifikujący opłacony okres. Zarejestrowane lub oczekujące sprzedaże nie są tu wymienione.', uk: 'Комісію нараховано за кваліфікаційний оплачений період. Зареєстровані чи очікувані продажі тут не показані.', es: 'Se ganó comisión en un periodo pagado calificado. Las ventas registradas o pendientes no aparecen aquí.' },
    cta: { en: 'View commissions', no: 'Se provisjoner', sv: 'Visa provisioner', da: 'Se provisioner', pl: 'Zobacz prowizje', uk: 'Переглянути комісії', es: 'Ver comisiones' },
  },
  commission_adjusted: {
    subject: { en: 'Commission adjusted', no: 'Provisjon justert', sv: 'Provision justerad', da: 'Provision justeret', pl: 'Skorygowano prowizję', uk: 'Комісію скориговано', es: 'Comisión ajustada' },
    intro: { en: 'A commission entry was adjusted (refund, chargeback, or correction). History is retained.', no: 'En provisjonspost er justert (refusjon, chargeback eller korreksjon). Historikk beholdes.', sv: 'En provisionspost justerades (återbetalning, chargeback eller korrigering). Historiken behålls.', da: 'En provisionspost er justeret (refundering, chargeback eller korrektion). Historikken bevares.', pl: 'Wpis prowizji został skorygowany (zwrot, obciążenie zwrotne lub korekta). Historia jest zachowana.', uk: 'Запис комісії скориговано (повернення, чарджбек або виправлення). Історію збережено.', es: 'Se ajustó una comisión (reembolso, contracargo o corrección). Se conserva el historial.' },
    cta: { en: 'View history', no: 'Se historikk', sv: 'Visa historik', da: 'Se historik', pl: 'Zobacz historię', uk: 'Переглянути історію', es: 'Ver historial' },
  },
  commission_paid: {
    subject: { en: 'Commission paid', no: 'Provisjon utbetalt', sv: 'Provision utbetald', da: 'Provision udbetalt', pl: 'Wypłacono prowizję', uk: 'Комісію виплачено', es: 'Comisión pagada' },
    intro: { en: 'A confirmed payout was completed. Planned or earned-only amounts are not paid notices.', no: 'En bekreftet utbetaling er gjennomført. Planlagte eller kun opptjente beløp er ikke utbetalingsvarsler.', sv: 'En bekräftad utbetalning har genomförts. Planerade eller endast intjänade belopp är inte utbetalningsmeddelanden.', da: 'En bekræftet udbetaling er gennemført. Planlagte eller kun optjente beløb er ikke udbetalingsvarsler.', pl: 'Potwierdzona wypłata została zrealizowana. Kwoty planowane lub tylko naliczone nie są zawiadomieniami o wypłacie.', uk: 'Підтверджену виплату завершено. Заплановані або лише нараховані суми не є повідомленнями про виплату.', es: 'Se completó un pago confirmado. Los importes planificados o solo ganados no son avisos de pago.' },
    cta: { en: 'Open payouts', no: 'Åpne utbetalinger', sv: 'Öppna utbetalningar', da: 'Åbn udbetalinger', pl: 'Otwórz wypłaty', uk: 'Відкрити виплати', es: 'Abrir pagos' },
  },
  payment_details_required: {
    subject: { en: 'Payment details required', no: 'Utbetalingsdetaljer kreves', sv: 'Utbetalningsuppgifter krävs', da: 'Udbetalingsoplysninger kræves', pl: 'Wymagane dane płatności', uk: 'Потрібні платіжні реквізити', es: 'Se requieren datos de pago' },
    intro: { en: 'Add payout details in the secure panel. Bank details are never included in this email.', no: 'Legg inn utbetalingsdetaljer i det sikre panelet. Bankdetaljer sendes aldri i denne e-posten.', sv: 'Lägg till utbetalningsuppgifter i den säkra panelen. Bankuppgifter ingår aldrig i det här e-postmeddelandet.', da: 'Tilføj udbetalingsoplysninger i det sikre panel. Bankoplysninger indgår aldrig i denne e-mail.', pl: 'Dodaj dane wypłaty w bezpiecznym panelu. Dane bankowe nigdy nie są umieszczane w tej wiadomości.', uk: 'Додайте реквізити виплати в захищеній панелі. Банківські дані ніколи не включаються в цей лист.', es: 'Añade los datos de pago en el panel seguro. Los datos bancarios nunca se incluyen en este correo.' },
    cta: { en: 'Update payment details', no: 'Oppdater utbetalingsdetaljer', sv: 'Uppdatera utbetalningsuppgifter', da: 'Opdater udbetalingsoplysninger', pl: 'Zaktualizuj dane płatności', uk: 'Оновити платіжні реквізити', es: 'Actualizar datos de pago' },
  },
  marketing_material_published: {
    subject: { en: 'New marketing material available', no: 'Nytt markedsmateriell tilgjengelig', sv: 'Nytt marknadsföringsmaterial tillgängligt', da: 'Nyt markedsføringsmateriale tilgængeligt', pl: 'Dostępne nowe materiały marketingowe', uk: 'Доступні нові маркетингові матеріали', es: 'Nuevo material de marketing disponible' },
    intro: { en: 'New approved marketing material is published for your program.', no: 'Nytt godkjent markedsmateriell er publisert for programmet ditt.', sv: 'Nytt godkänt marknadsföringsmaterial har publicerats för ditt program.', da: 'Nyt godkendt markedsføringsmateriale er udgivet til dit program.', pl: 'Opublikowano nowe zatwierdzone materiały marketingowe dla Twojego programu.', uk: 'Опубліковано нові затверджені маркетингові матеріали для вашої програми.', es: 'Se publicó material de marketing aprobado para tu programa.' },
    cta: { en: 'Open materials', no: 'Åpne materiell', sv: 'Öppna material', da: 'Åbn materiale', pl: 'Otwórz materiały', uk: 'Відкрити матеріали', es: 'Abrir materiales' },
  },
  announcement_published: {
    subject: { en: 'New announcement', no: 'Ny kunngjøring', sv: 'Nytt meddelande', da: 'Ny meddelelse', pl: 'Nowe ogłoszenie', uk: 'Нове оголошення', es: 'Nuevo anuncio' },
    intro: { en: 'A program announcement was published.', no: 'En programkunngjøring er publisert.', sv: 'Ett programmeddelande har publicerats.', da: 'En programmeddelelse er udgivet.', pl: 'Opublikowano ogłoszenie programu.', uk: 'Опубліковано оголошення програми.', es: 'Se publicó un anuncio del programa.' },
    cta: { en: 'Read announcement', no: 'Les kunngjøring', sv: 'Läs meddelandet', da: 'Læs meddelelsen', pl: 'Przeczytaj ogłoszenie', uk: 'Прочитати оголошення', es: 'Leer anuncio' },
  },
  message_received: {
    subject: { en: 'New message', no: 'Ny melding', sv: 'Nytt meddelande', da: 'Ny besked', pl: 'Nowa wiadomość', uk: 'Нове повідомлення', es: 'Nuevo mensaje' },
    intro: { en: 'You have a new message in the seller portal.', no: 'Du har en ny melding i selgerportalen.', sv: 'Du har ett nytt meddelande i säljarportalen.', da: 'Du har en ny besked i sælgerportalen.', pl: 'Masz nową wiadomość w portalu sprzedawcy.', uk: 'У вас є нове повідомлення на порталі продавця.', es: 'Tienes un mensaje nuevo en el portal de vendedor.' },
    cta: { en: 'Open messages', no: 'Åpne meldinger', sv: 'Öppna meddelanden', da: 'Åbn beskeder', pl: 'Otwórz wiadomości', uk: 'Відкрити повідомлення', es: 'Abrir mensajes' },
  },
  partner_suspended: {
    subject: { en: 'Seller access suspended', no: 'Selgertilgang suspendert', sv: 'Säljaråtkomst avstängd', da: 'Sælgeradgang suspenderet', pl: 'Dostęp sprzedawcy zawieszony', uk: 'Доступ продавця призупинено', es: 'Acceso de vendedor suspendido' },
    intro: { en: 'Your seller access was suspended. Contact your program administrator for next steps.', no: 'Selgertilgangen din er suspendert. Kontakt programadministrator for videre steg.', sv: 'Din säljaråtkomst har stängts av. Kontakta programadministratören för nästa steg.', da: 'Din sælgeradgang er suspenderet. Kontakt programadministratoren for næste trin.', pl: 'Twój dostęp sprzedawcy został zawieszony. Skontaktuj się z administratorem programu.', uk: 'Ваш доступ продавця призупинено. Зверніться до адміністратора програми.', es: 'Tu acceso de vendedor fue suspendido. Contacta al administrador del programa.' },
    cta: { en: 'Contact admin', no: 'Kontakt admin', sv: 'Kontakta admin', da: 'Kontakt admin', pl: 'Kontakt z administratorem', uk: 'Зв’язатися з адміністратором', es: 'Contactar administrador' },
  },
  partner_reactivated: {
    subject: { en: 'Seller access restored', no: 'Selgertilgang gjenopprettet', sv: 'Säljaråtkomst återställd', da: 'Sælgeradgang gendannet', pl: 'Przywrócono dostęp sprzedawcy', uk: 'Доступ продавця відновлено', es: 'Acceso de vendedor restaurado' },
    intro: { en: 'Your seller access is active again.', no: 'Selgertilgangen din er aktiv igjen.', sv: 'Din säljaråtkomst är aktiv igen.', da: 'Din sælgeradgang er aktiv igen.', pl: 'Twój dostęp sprzedawcy jest ponownie aktywny.', uk: 'Ваш доступ продавця знову активний.', es: 'Tu acceso de vendedor está activo de nuevo.' },
    cta: { en: 'Open portal', no: 'Åpne portal', sv: 'Öppna portal', da: 'Åbn portal', pl: 'Otwórz portal', uk: 'Відкрити портал', es: 'Abrir portal' },
  },
  sales_partner_subscription_welcome: {
    subject: { en: 'Sales Partner is ready for your organization', no: 'Sales Partner er klar for organisasjonen', sv: 'Sales Partner är redo för din organisation', da: 'Sales Partner er klar til organisationen', pl: 'Sales Partner jest gotowy dla Twojej organizacji', uk: 'Sales Partner готовий для вашої організації', es: 'Sales Partner está listo para tu organización' },
    intro: { en: 'Payment and entitlement are confirmed. Open admin to invite sellers and configure branding.', no: 'Betaling og rettigheter er bekreftet. Åpne admin for å invitere selgere og sette merkevare.', sv: 'Betalning och behörighet är bekräftade. Öppna admin för att bjuda in säljare och konfigurera varumärket.', da: 'Betaling og rettigheder er bekræftet. Åbn admin for at invitere sælgere og konfigurere branding.', pl: 'Płatność i uprawnienia zostały potwierdzone. Otwórz administrację, aby zapraszać sprzedawców i ustawić markę.', uk: 'Оплату й права підтверджено. Відкрийте адмінпанель, щоб запросити продавців і налаштувати бренд.', es: 'El pago y el derecho están confirmados. Abre administración para invitar vendedores y configurar la marca.' },
    cta: { en: 'Open admin', no: 'Åpne admin', sv: 'Öppna admin', da: 'Åbn admin', pl: 'Otwórz administrację', uk: 'Відкрити адмінпанель', es: 'Abrir administración' },
  },
  subscription_payment_failed: {
    subject: { en: 'Payment failed for Sales Partner', no: 'Betaling feilet for Sales Partner', sv: 'Betalningen misslyckades för Sales Partner', da: 'Betaling mislykkedes for Sales Partner', pl: 'Płatność za Sales Partner nie powiodła się', uk: 'Платіж за Sales Partner не вдався', es: 'Falló el pago de Sales Partner' },
    intro: { en: 'We could not process the latest payment. Update billing to keep access.', no: 'Vi kunne ikke behandle siste betaling. Oppdater fakturering for å beholde tilgang.', sv: 'Vi kunde inte behandla den senaste betalningen. Uppdatera faktureringen för att behålla åtkomst.', da: 'Vi kunne ikke behandle den seneste betaling. Opdater fakturering for at beholde adgang.', pl: 'Nie udało się przetworzyć ostatniej płatności. Zaktualizuj rozliczenia, aby zachować dostęp.', uk: 'Не вдалося обробити останній платіж. Оновіть оплату, щоб зберегти доступ.', es: 'No pudimos procesar el último pago. Actualiza la facturación para conservar el acceso.' },
    cta: { en: 'Update billing', no: 'Oppdater fakturering', sv: 'Uppdatera fakturering', da: 'Opdater fakturering', pl: 'Zaktualizuj rozliczenia', uk: 'Оновити оплату', es: 'Actualizar facturación' },
  },
  subscription_renewed: {
    subject: { en: 'Sales Partner renewed', no: 'Sales Partner fornyet', sv: 'Sales Partner förnyad', da: 'Sales Partner fornyet', pl: 'Odnawianie Sales Partner', uk: 'Sales Partner поновлено', es: 'Sales Partner renovado' },
    intro: { en: 'Your Sales Partner subscription renewed successfully.', no: 'Sales Partner-abonnementet er fornyet.', sv: 'Din Sales Partner-prenumeration förnyades.', da: 'Dit Sales Partner-abonnement er fornyet.', pl: 'Subskrypcja Sales Partner została odnowiona.', uk: 'Підписку Sales Partner успішно поновлено.', es: 'Tu suscripción de Sales Partner se renovó correctamente.' },
    cta: { en: 'View subscription', no: 'Se abonnement', sv: 'Visa prenumeration', da: 'Se abonnement', pl: 'Zobacz subskrypcję', uk: 'Переглянути підписку', es: 'Ver suscripción' },
  },
  subscription_upgraded: {
    subject: { en: 'Sales Partner upgraded', no: 'Sales Partner oppgradert', sv: 'Sales Partner uppgraderad', da: 'Sales Partner opgraderet', pl: 'Sales Partner ulepszono', uk: 'Sales Partner підвищено', es: 'Sales Partner actualizado' },
    intro: { en: 'Your plan capacity change is now effective.', no: 'Endringen i plankapasitet er nå aktiv.', sv: 'Ändringen av plankapacitet är nu aktiv.', da: 'Ændringen i plankapacitet er nu aktiv.', pl: 'Zmiana pojemności planu jest już aktywna.', uk: 'Зміну місткості плану вже застосовано.', es: 'El cambio de capacidad del plan ya está activo.' },
    cta: { en: 'View plan', no: 'Se plan', sv: 'Visa plan', da: 'Se plan', pl: 'Zobacz plan', uk: 'Переглянути план', es: 'Ver plan' },
  },
  subscription_downgraded: {
    subject: { en: 'Sales Partner plan changed', no: 'Sales Partner-plan endret', sv: 'Sales Partner-planen har ändrats', da: 'Sales Partner-plan ændret', pl: 'Zmieniono plan Sales Partner', uk: 'План Sales Partner змінено', es: 'Plan de Sales Partner cambiado' },
    intro: { en: 'Your plan capacity change is now effective.', no: 'Endringen i plankapasitet er nå aktiv.', sv: 'Ändringen av plankapacitet är nu aktiv.', da: 'Ændringen i plankapacitet er nu aktiv.', pl: 'Zmiana pojemności planu jest już aktywna.', uk: 'Зміну місткості плану вже застосовано.', es: 'El cambio de capacidad del plan ya está activo.' },
    cta: { en: 'View plan', no: 'Se plan', sv: 'Visa plan', da: 'Se plan', pl: 'Zobacz plan', uk: 'Переглянути план', es: 'Ver plan' },
  },
  cancellation_confirmed: {
    subject: { en: 'Cancellation confirmed', no: 'Kansellering bekreftet', sv: 'Avbokning bekräftad', da: 'Annullering bekræftet', pl: 'Anulowanie potwierdzone', uk: 'Скасування підтверджено', es: 'Cancelación confirmada' },
    intro: { en: 'Cancellation is confirmed. Access ends according to your agreement status.', no: 'Kansellering er bekreftet. Tilgang avsluttes i henhold til avtalestatus.', sv: 'Avbokningen är bekräftad. Åtkomst upphör enligt avtalsstatus.', da: 'Annullering er bekræftet. Adgang ophører i henhold til aftalestatus.', pl: 'Anulowanie zostało potwierdzone. Dostęp kończy się zgodnie ze statusem umowy.', uk: 'Скасування підтверджено. Доступ закінчується згідно зі статусом угоди.', es: 'La cancelación está confirmada. El acceso termina según el estado del acuerdo.' },
    cta: { en: 'View billing', no: 'Se fakturering', sv: 'Visa fakturering', da: 'Se fakturering', pl: 'Zobacz rozliczenia', uk: 'Переглянути оплату', es: 'Ver facturación' },
  },
  access_ended: {
    subject: { en: 'Sales Partner access ended', no: 'Sales Partner-tilgang avsluttet', sv: 'Sales Partner-åtkomst avslutad', da: 'Sales Partner-adgang afsluttet', pl: 'Zakończono dostęp do Sales Partner', uk: 'Доступ до Sales Partner завершено', es: 'Finalizó el acceso a Sales Partner' },
    intro: { en: 'Access to Sales Partner has ended for this organization.', no: 'Tilgang til Sales Partner er avsluttet for denne organisasjonen.', sv: 'Åtkomst till Sales Partner har avslutats för den här organisationen.', da: 'Adgang til Sales Partner er afsluttet for denne organisation.', pl: 'Dostęp do Sales Partner zakończył się dla tej organizacji.', uk: 'Доступ до Sales Partner для цієї організації завершено.', es: 'El acceso a Sales Partner ha terminado para esta organización.' },
    cta: { en: 'View options', no: 'Se alternativer', sv: 'Visa alternativ', da: 'Se muligheder', pl: 'Zobacz opcje', uk: 'Переглянути варіанти', es: 'Ver opciones' },
  },
  seller_capacity_warning: {
    subject: { en: 'Seller capacity almost full', no: 'Selgerkapasitet nesten full', sv: 'Säljarkapaciteten är nästan full', da: 'Sælgerkapacitet næsten fuld', pl: 'Pojemność sprzedawców prawie pełna', uk: 'Місткість продавців майже вичерпано', es: 'Capacidad de vendedores casi llena' },
    intro: { en: 'Active sellers are near your plan limit. Review capacity before inviting more.', no: 'Aktive selgere nærmer seg planens grense. Vurder kapasitet før du inviterer flere.', sv: 'Aktiva säljare närmar sig planens gräns. Granska kapaciteten innan du bjuder in fler.', da: 'Aktive sælgere nærmer sig planens grænse. Gennemgå kapacitet, før du inviterer flere.', pl: 'Aktywni sprzedawcy zbliżają się do limitu planu. Sprawdź pojemność przed kolejnymi zaproszeniami.', uk: 'Активні продавці наближаються до ліміту плану. Перевірте місткість перед новими запрошеннями.', es: 'Los vendedores activos están cerca del límite del plan. Revisa la capacidad antes de invitar a más.' },
    cta: { en: 'Review capacity', no: 'Se kapasitet', sv: 'Granska kapacitet', da: 'Se kapacitet', pl: 'Sprawdź pojemność', uk: 'Переглянути місткість', es: 'Revisar capacidad' },
  },
  seller_capacity_limit_reached: {
    subject: { en: 'Seller capacity reached', no: 'Selgerkapasitet nådd', sv: 'Säljarkapacitet nådd', da: 'Sælgerkapacitet nået', pl: 'Osiągnięto pojemność sprzedawców', uk: 'Досягнуто місткості продавців', es: 'Capacidad de vendedores alcanzada' },
    intro: { en: 'No additional sellers can be activated until capacity changes.', no: 'Ingen flere selgere kan aktiveres før kapasiteten endres.', sv: 'Inga fler säljare kan aktiveras förrän kapaciteten ändras.', da: 'Ingen flere sælgere kan aktiveres, før kapaciteten ændres.', pl: 'Nie można aktywować kolejnych sprzedawców, dopóki pojemność się nie zmieni.', uk: 'Не можна активувати інших продавців, доки не зміниться місткість.', es: 'No se pueden activar más vendedores hasta que cambie la capacidad.' },
    cta: { en: 'Manage plan', no: 'Administrer plan', sv: 'Hantera plan', da: 'Administrer plan', pl: 'Zarządzaj planem', uk: 'Керувати планом', es: 'Gestionar plan' },
  },
  new_partner_application: {
    subject: { en: 'New partner application', no: 'Ny partnersøknad', sv: 'Ny partneransökan', da: 'Ny partneransøgning', pl: 'Nowa aplikacja partnerska', uk: 'Нова партнерська заявка', es: 'Nueva solicitud de socio' },
    intro: { en: 'A new seller application is waiting for review.', no: 'En ny selgersøknad venter på vurdering.', sv: 'En ny säljaransökan väntar på granskning.', da: 'En ny sælgeransøgning venter på vurdering.', pl: 'Nowa aplikacja sprzedawcy czeka na przegląd.', uk: 'Нова заявка продавця очікує на розгляд.', es: 'Una nueva solicitud de vendedor espera revisión.' },
    cta: { en: 'Review application', no: 'Vurder søknad', sv: 'Granska ansökan', da: 'Gennemgå ansøgning', pl: 'Przejrzyj zgłoszenie', uk: 'Переглянути заявку', es: 'Revisar solicitud' },
  },
  payout_action_required: {
    subject: { en: 'Payout action required', no: 'Utbetaling krever handling', sv: 'Utbetalning kräver åtgärd', da: 'Udbetaling kræver handling', pl: 'Wypłata wymaga działania', uk: 'Виплата потребує дії', es: 'Se requiere acción de pago' },
    intro: { en: 'A payout step needs administrator attention.', no: 'Et utbetalingssteg krever handling fra administrator.', sv: 'Ett utbetalningssteg kräver administratörens uppmärksamhet.', da: 'Et udbetalingstrin kræver administratorens opmærksomhed.', pl: 'Krok wypłaty wymaga uwagi administratora.', uk: 'Крок виплати потребує уваги адміністратора.', es: 'Un paso de pago necesita atención del administrador.' },
    cta: { en: 'Open payouts', no: 'Åpne utbetalinger', sv: 'Öppna utbetalningar', da: 'Åbn udbetalinger', pl: 'Otwórz wypłaty', uk: 'Відкрити виплати', es: 'Abrir pagos' },
  },
  invoice_receipt: {
    subject: { en: 'Your invoice from {{brand}}', no: 'Faktura fra {{brand}}', sv: 'Din faktura från {{brand}}', da: 'Din faktura fra {{brand}}', pl: 'Twoja faktura od {{brand}}', uk: 'Ваш рахунок від {{brand}}', es: 'Tu factura de {{brand}}' },
    intro: { en: 'Your invoice is ready. Billing amounts come from the commercial source of record — Aipify prepares the notice; payment status follows confirmed billing.', no: 'Fakturaen din er klar. Beløp kommer fra kommersiell kilde — Aipify forbereder varselet; betalingsstatus følger bekreftet fakturering.', sv: 'Din faktura är klar. Belopp kommer från den kommersiella källan — Aipify förbereder meddelandet; betalningsstatus följer bekräftad fakturering.', da: 'Din faktura er klar. Beløb kommer fra den kommercielle kilde — Aipify forbereder varslingen; betalingsstatus følger bekræftet fakturering.', pl: 'Faktura jest gotowa. Kwoty pochodzą ze źródła rozliczeń — Aipify przygotowuje powiadomienie; status płatności wynika z potwierdzonego rozliczenia.', uk: 'Рахунок готовий. Суми беруться з комерційного джерела — Aipify готує повідомлення; статус оплати відповідає підтвердженому обліку.', es: 'Tu factura está lista. Los importes vienen del registro comercial: Aipify prepara el aviso; el estado de pago sigue la facturación confirmada.' },
    cta: { en: 'View invoice', no: 'Se faktura', sv: 'Visa faktura', da: 'Se faktura', pl: 'Zobacz fakturę', uk: 'Переглянути рахунок', es: 'Ver factura' },
  },
  payment_recovery: {
    subject: { en: 'Payment needs attention — {{brand}}', no: 'Betaling trenger oppmerksomhet — {{brand}}', sv: 'Betalningen behöver uppmärksamhet — {{brand}}', da: 'Betaling kræver opmærksomhed — {{brand}}', pl: 'Płatność wymaga uwagi — {{brand}}', uk: 'Платіж потребує уваги — {{brand}}', es: 'El pago necesita atención — {{brand}}' },
    intro: { en: 'A payment step needs attention. Access follows your agreement terms after confirmed recovery — no pressure language.', no: 'Et betalingssteg trenger oppmerksomhet. Tilgang følger avtalen etter bekreftet gjenoppretting — uten press.', sv: 'Ett betalningssteg behöver uppmärksamhet. Åtkomst följer avtalet efter bekräftad återställning — utan påtryckning.', da: 'Et betalingstrin kræver opmærksomhed. Adgang følger aftalen efter bekræftet gendannelse — uden pres.', pl: 'Krok płatności wymaga uwagi. Dostęp wynika z umowy po potwierdzonym odzyskaniu — bez presji.', uk: 'Крок платежу потребує уваги. Доступ відповідає угоді після підтвердженого відновлення — без тиску.', es: 'Un paso de pago necesita atención. El acceso sigue el acuerdo tras la recuperación confirmada, sin presión.' },
    cta: { en: 'Update payment', no: 'Oppdater betaling', sv: 'Uppdatera betalning', da: 'Opdater betaling', pl: 'Zaktualizuj płatność', uk: 'Оновити платіж', es: 'Actualizar pago' },
  },
  employee_invitation: {
    subject: { en: 'You are invited to {{brand}}', no: 'Du er invitert til {{brand}}', sv: 'Du är inbjuden till {{brand}}', da: 'Du er inviteret til {{brand}}', pl: 'Zapraszamy Cię do {{brand}}', uk: 'Вас запрошено до {{brand}}', es: 'Estás invitado a {{brand}}' },
    intro: { en: 'You have been invited to join the workspace. Accept when ready — Aipify will guide the next step.', no: 'Du er invitert til arbeidsområdet. Godta når du er klar — Aipify veileder neste steg.', sv: 'Du har bjudits in till arbetsytan. Acceptera när du är redo — Aipify guidar nästa steg.', da: 'Du er inviteret til arbejdsområdet. Acceptér, når du er klar — Aipify vejleder næste trin.', pl: 'Zaproszono Cię do przestrzeni roboczej. Przyjmij, gdy będziesz gotowy — Aipify poprowadzi dalej.', uk: 'Вас запрошено до робочого простору. Прийміть, коли будете готові — Aipify підкаже наступний крок.', es: 'Te invitaron al espacio de trabajo. Acepta cuando quieras: Aipify guiará el siguiente paso.' },
    cta: { en: 'Accept invitation', no: 'Godta invitasjon', sv: 'Acceptera inbjudan', da: 'Acceptér invitation', pl: 'Przyjmij zaproszenie', uk: 'Прийняти запрошення', es: 'Aceptar invitación' },
  },
  employee_invitation_accepted: {
    subject: { en: 'Invitation accepted', no: 'Invitasjon godtatt', sv: 'Inbjudan accepterad', da: 'Invitation accepteret', pl: 'Zaproszenie przyjęte', uk: 'Запрошення прийнято', es: 'Invitación aceptada' },
    intro: { en: 'An invited teammate accepted and can now use licensed access.', no: 'En invitert kollega har godtatt og kan nå bruke lisensiert tilgang.', sv: 'En inbjuden kollega har accepterat och kan nu använda licensierad åtkomst.', da: 'En inviteret kollega har accepteret og kan nu bruge licenseret adgang.', pl: 'Zaproszony współpracownik przyjął zaproszenie i może korzystać z licencjonowanego dostępu.', uk: 'Запрошений колега прийняв запрошення й може користуватися ліцензованим доступом.', es: 'Un compañero invitado aceptó y ya puede usar el acceso con licencia.' },
    cta: { en: 'Open team', no: 'Åpne team', sv: 'Öppna team', da: 'Åbn team', pl: 'Otwórz zespół', uk: 'Відкрити команду', es: 'Abrir equipo' },
  },
  seller_capacity_reminder: {
    subject: { en: 'Seller capacity is nearly full', no: 'Selgerkapasitet er nesten full', sv: 'Säljarkapaciteten är nästan full', da: 'Sælgerkapacitet er næsten fuld', pl: 'Pojemność sprzedawców jest prawie pełna', uk: 'Місткість продавців майже вичерпана', es: 'La capacidad de vendedores está casi llena' },
    intro: { en: 'Your active seller seats are approaching the package limit. Review capacity before onboarding more sellers.', no: 'Aktive selgerplasser nærmer seg pakkegrensen. Se over kapasitet før flere selgere onboarde.', sv: 'Aktiva säljarplatser närmar sig paketgränsen. Granska kapaciteten innan fler säljare onboardas.', da: 'Aktive sælgerpladser nærmer sig pakkegrænsen. Gennemgå kapacitet, før flere sælgere onboardes.', pl: 'Aktywne miejsca sprzedawców zbliżają się do limitu pakietu. Sprawdź pojemność przed onboardowaniem kolejnych.', uk: 'Активні місця продавців наближаються до ліміту пакета. Перевірте місткість перед онбордингом інших.', es: 'Los asientos de vendedor activos se acercan al límite del paquete. Revisa la capacidad antes de incorporar más.' },
    cta: { en: 'Review capacity', no: 'Se kapasitet', sv: 'Granska kapacitet', da: 'Se kapacitet', pl: 'Sprawdź pojemność', uk: 'Переглянути місткість', es: 'Revisar capacidad' },
  },
};

export function salesPartnerEmailCopy(key: string): SalesPartnerEmailCopyFields | null {
  return SALES_PARTNER_EMAIL_COPY[key] ?? null;
}

const SELLER_INVITE_GREETING: Record<
  SalesPartnerEmailLocale,
  { named: string; empty: string }
> = {
  en: { named: "Hi {name},", empty: "Hello!" },
  no: { named: "Hei {name},", empty: "Hei!" },
  sv: { named: "Hej {name},", empty: "Hej!" },
  da: { named: "Hej {name},", empty: "Hej!" },
  pl: { named: "Cześć {name},", empty: "Dzień dobry!" },
  uk: { named: "Вітаємо, {name}!", empty: "Вітаємо!" },
  es: { named: "Hola {name},", empty: "¡Hola!" },
};

export function resolveSellerInviteGreeting(locale: string, firstName: string): string {
  const copy =
    SELLER_INVITE_GREETING[(locale as SalesPartnerEmailLocale) || "en"] ??
    SELLER_INVITE_GREETING.en;
  const name = firstName.trim();
  if (!name) return copy.empty;
  return copy.named.replace("{name}", name);
}
