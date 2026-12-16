-- PREPARED_ONLY — Production Core qbcqoixhrvhnuwphefvw ONLY
-- P0-2 Migrate approved commercial product copy (7 locales) into csp_product_locale_copy.
-- Source: sealed/customerCatalog commercial strings + owner-approved registry long copy
-- for kompis_web / kompis_bedrift. Does NOT migrate thin registry stubs that say
-- "Purchase stays closed until YES".
-- PREREQUISITE: csp_product_locale_media_foundation_v1 applied (benefits column + writers).
-- PREREQUISITE: production_p0_canonical_register_seed_v1 applied (11 product rows).
-- No Stripe writes. No customer deletes. Sets approved=true for migrated locales.

do $$
declare
  v_prod_id uuid;
  v_count int := 0;
begin
  if to_regclass('public.csp_product_locale_copy') is null then
    raise exception 'csp_product_locale_copy_missing';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='csp_product_locale_copy' and column_name='benefits'
  ) then
    raise exception 'csp_product_locale_copy_benefits_missing_apply_foundation_first';
  end if;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'Buddy Web', 'Website answers from approved content',
    'Aipify helps your business give visitors faster access to information from your own website, based on approved and available content.', '["Answers visitors from your approved website content","Works where customers already browse your site","Standard themes included with Buddy Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'Kompis Web', 'Nettstedssvar fra godkjent innhold',
    'Aipify hjelper bedriften din med å gi besøkende raskere tilgang til informasjon fra eget nettsted, basert på godkjent og tilgjengelig innhold.', '["Svarer besøkende ut fra godkjent nettstedsinnhold","Fungerer der kundene allerede er på nettstedet","Standardtemaer inkludert med Kompis Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'Kompis Web', 'Webbsvar från godkänt innehåll',
    'Aipify hjälper ditt företag att ge besökare snabbare tillgång till information från den egna webbplatsen, baserat på godkänt och tillgängligt innehåll.', '["Svarar besökare utifrån godkänt webbplatsinnehåll","Fungerar där kunderna redan är på webbplatsen","Standardteman ingår med Kompis Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'Kompis Web', 'Hjemmesidesvar fra godkendt indhold',
    'Aipify hjælper din virksomhed med at give besøgende hurtigere adgang til information fra jeres eget website, baseret på godkendt og tilgængeligt indhold.', '["Svarer besøgende ud fra godkendt websiteindhold","Fungerer der, hvor kunderne allerede er på websitet","Standardtemaer inkluderet med Kompis Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'Buddy Web', 'Odpowiedzi witryny z zatwierdzonych treści',
    'Aipify pomaga Twojej firmie szybciej udostępniać odwiedzającym informacje z własnej witryny na podstawie zatwierdzonych i dostępnych treści.', '["Odpowiada gościom na podstawie zatwierdzonych treści witryny","Działa tam, gdzie klienci już przeglądają witrynę","Standardowe motywy wliczone w Buddy Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'Buddy Web', 'Відповіді сайту зі схваленого вмісту',
    'Aipify допомагає вашому бізнесу швидше надавати відвідувачам інформацію з власного сайту на основі схваленого та доступного вмісту.', '["Відповідає відвідувачам за схваленим вмістом сайту","Працює там, де клієнти вже переглядають сайт","Стандартні теми включені з Buddy Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'Buddy Web', 'Respuestas del sitio desde contenido aprobado',
    'Aipify ayuda a tu empresa a dar a los visitantes un acceso más rápido a la información de tu propio sitio web, basada en contenido aprobado y disponible.', '["Responde a visitantes con el contenido aprobado del sitio","Funciona donde los clientes ya navegan su sitio","Temas estándar incluidos con Buddy Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'Buddy Business', 'Approved internal knowledge for teams',
    'Aipify helps your organisation make approved internal knowledge easier to find, share, and use across the team.', '["Internal knowledge for your company team","Guided workflows for everyday work questions","Keeps company procedures easy to find"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'Kompis Bedrift', 'Godkjent intern kunnskap for team',
    'Aipify hjelper organisasjonen din med å gjøre godkjent intern kunnskap enklere å finne, dele og bruke i teamet.', '["Intern kunnskap for teamet i bedriften","Veiledede arbeidsflyter for hverdagsspørsmål","Gjør bedriftens prosedyrer enkle å finne"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'Kompis Företag', 'Godkänd intern kunskap för team',
    'Aipify hjälper din organisation att göra godkänd intern kunskap lättare att hitta, dela och använda i teamet.', '["Intern kunskap för företagets team","Guidade arbetsflöden för vardagsfrågor","Gör företagets procedurer lätta att hitta"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'Kompis Bedrift', 'Godkendt intern viden til teams',
    'Aipify hjælper din organisation med at gøre godkendt intern viden lettere at finde, dele og bruge i teamet.', '["Intern viden til virksomhedens team","Vejledte arbejdsgange til hverdagsspørgsmål","Gør virksomhedens procedurer nemme at finde"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'Buddy Business', 'Zatwierdzona wiedza wewnętrzna dla zespołów',
    'Aipify pomaga Twojej organizacji ułatwić znajdowanie, udostępnianie i używanie zatwierdzonej wiedzy wewnętrznej w zespole.', '["Wiedza wewnętrzna dla zespołu firmy","Prowadzone procesy dla codziennych pytań","Ułatwia znajdowanie procedur firmowych"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'Buddy Business', 'Схвалені внутрішні знання для команд',
    'Aipify допомагає вашій організації зробити схвалені внутрішні знання доступнішими для пошуку, обміну та використання в команді.', '["Внутрішні знання для команди компанії","Керовані робочі процеси для щоденних запитань","Полегшує пошук процедур компанії"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'Buddy Business', 'Conocimiento interno aprobado para equipos',
    'Aipify ayuda a tu organización a facilitar el acceso, el intercambio y el uso del conocimiento interno aprobado en el equipo.', '["Conocimiento interno para el equipo de la empresa","Flujos guiados para preguntas del día a día","Facilita encontrar los procedimientos de la empresa"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'sales_partner_commercial';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'sales_partner_commercial';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'Sales Partner', 'Build your own seller network for your website and store — separate from Aipify Growth Partners.',
    'Build your own seller network for your website and store — separate from Aipify Growth Partners.', '["Recruit and organize your sellers","Same functionality at every level","Monthly subscription — no binding period"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'sales_partner_commercial';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'sales_partner_commercial';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'Sales Partner', 'Bygg og driv ditt eget selgernettverk for nettstedet og butikken din — med registrering, salgslenker, provisjon og oppgjør.',
    'Bygg og driv ditt eget selgernettverk for nettstedet og butikken din — med registrering, salgslenker, provisjon og oppgjør.', '["Rekrutter og organiser selgere","Samme funksjonalitet på alle nivåer","Månedlig abonnement — ingen bindingstid"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'sales_partner_commercial';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'sales_partner_commercial';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'Sales Partner', 'Bygg och driv ditt eget säljar nätverk för webbplats och butik — med registrering, säljlänkar, provision och utbetalning.',
    'Bygg och driv ditt eget säljar nätverk för webbplats och butik — med registrering, säljlänkar, provision och utbetalning.', '["Rekrytera och organisera säljare","Samma funktionalitet på alla nivåer","Månadsabonnemang — ingen bindningstid"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'sales_partner_commercial';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'sales_partner_commercial';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'Sales Partner', 'Byg og driv dit eget sælgernetværk til website og butik — med registrering, salgslinks, provision og afregning.',
    'Byg og driv dit eget sælgernetværk til website og butik — med registrering, salgslinks, provision og afregning.', '["Rekruttér og organisér sælgere","Samme funktionalitet på alle niveauer","Månedligt abonnement — ingen bindingsperiode"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'sales_partner_commercial';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'sales_partner_commercial';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'Sales Partner', 'Buduj i prowadź własną sieć sprzedawców dla strony i sklepu — rejestracja, linki sprzedażowe, prowizje i rozliczenia.',
    'Buduj i prowadź własną sieć sprzedawców dla strony i sklepu — rejestracja, linki sprzedażowe, prowizje i rozliczenia.', '["Rekrutuj i organizuj sprzedawców","Ta sama funkcjonalność na każdym poziomie","Subskrypcja miesięczna — bez okresu zobowiązania"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'sales_partner_commercial';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'sales_partner_commercial';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'Sales Partner', 'Побудуйте власну мережу продавців для сайту й магазину — окремо від Aipify Growth Partners.',
    'Побудуйте власну мережу продавців для сайту й магазину — окремо від Aipify Growth Partners.', '["Залучайте й організовуйте продавців","Однакова функціональність на всіх рівнях","Місячна підписка — без зобов’язань"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'sales_partner_commercial';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'sales_partner_commercial';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'Sales Partner', 'Crea y gestiona tu propia red de vendedores para tu sitio y tienda, con registro, enlaces de venta, comisiones y liquidaciones.',
    'Crea y gestiona tu propia red de vendedores para tu sitio y tienda, con registro, enlaces de venta, comisiones y liquidaciones.', '["Recluta y organiza a tus vendedores","Misma funcionalidad en cada nivel","Suscripción mensual — sin permanencia"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'design_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'design_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'Aipify Design Pack', 'Unlock premium themes for one website. One-time purchase. Requires active Buddy Web.',
    'Unlock premium themes for one website. One-time purchase. Requires active Buddy Web.', '["All current and future premium themes for the licensed website","One-time payment — no recurring subscription","Standard themes stay included with Buddy Web at no extra cost"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'design_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'design_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'Aipify Design Pack', 'Lås opp premiumtemaer for ett nettsted. Engangskjøp. Krever aktiv Kompis Web.',
    'Lås opp premiumtemaer for ett nettsted. Engangskjøp. Krever aktiv Kompis Web.', '["Alle nåværende og fremtidige premiumtemaer for det lisensierte nettstedet","Engangsbetaling — ingen løpende abonnement","Standardtemaer forblir inkludert med Kompis Web uten ekstra kostnad"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'design_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'design_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'Aipify Design Pack', 'Lås upp premiumteman för en webbplats. Engångsköp. Kräver aktiv Kompis Web.',
    'Lås upp premiumteman för en webbplats. Engångsköp. Kräver aktiv Kompis Web.', '["Alla nuvarande och framtida premiumteman för den licensierade webbplatsen","Engångsbetalning — inget återkommande abonnemang","Standardteman ingår fortfarande med Kompis Web utan extra kostnad"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'design_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'design_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'Aipify Design Pack', 'Lås premiumtemaer op for ét website. Engangskøb. Kræver aktiv Kompis Web.',
    'Lås premiumtemaer op for ét website. Engangskøb. Kræver aktiv Kompis Web.', '["Alle nuværende og fremtidige premiumtemaer til det licenserede website","Engangsbetaling — intet løbende abonnement","Standardtemaer forbliver inkluderet med Kompis Web uden ekstra omkostning"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'design_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'design_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'Aipify Design Pack', 'Odblokuj motywy premium dla jednej witryny. Zakup jednorazowy. Wymaga aktywnego Buddy Web.',
    'Odblokuj motywy premium dla jednej witryny. Zakup jednorazowy. Wymaga aktywnego Buddy Web.', '["Wszystkie obecne i przyszłe motywy premium dla licencjonowanej witryny","Płatność jednorazowa — bez subskrypcji cyklicznej","Motywy standardowe pozostają w Buddy Web bez dodatkowych kosztów"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'design_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'design_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'Aipify Design Pack', 'Розблокуйте преміум-теми для одного сайту. Разовий платіж. Потрібен активний Buddy Web.',
    'Розблокуйте преміум-теми для одного сайту. Разовий платіж. Потрібен активний Buddy Web.', '["Усі поточні та майбутні преміум-теми для ліцензованого сайту","Разовий платіж — без повторюваної підписки","Стандартні теми залишаються в Buddy Web без додаткової плати"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'design_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'design_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'Aipify Design Pack', 'Desbloquea temas premium para un sitio web. Compra única. Requiere Buddy Web activo.',
    'Desbloquea temas premium para un sitio web. Compra única. Requiere Buddy Web activo.', '["Todos los temas premium actuales y futuros para el sitio con licencia","Pago único — sin suscripción recurrente","Los temas estándar siguen incluidos con Buddy Web sin coste extra"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_booking';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_booking';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'Aipify Booking', 'Appointments, overnight stays and activities with bookable resources and calendar.',
    'Appointments, overnight stays and activities with bookable resources and calendar.', '["Bookable resources with clear capacity tiers","Native calendar for day-to-day operations","Independent entitlement from Rental"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_booking';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_booking';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'Aipify Booking', 'Timer, overnatting og aktiviteter med bookbare ressurser og kalender.',
    'Timer, overnatting og aktiviteter med bookbare ressurser og kalender.', '["Bookbare ressurser med tydelige kapasitetsnivåer","Innebygd kalender for daglig drift","Eget abonnement, separat fra Utleie"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_booking';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_booking';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'Aipify Booking', 'Tider, övernattning och aktiviteter med bokningsbara resurser och kalender.',
    'Tider, övernattning och aktiviteter med bokningsbara resurser och kalender.', '["Bokningsbara resurser med tydliga kapacitetsnivåer","Inbyggd kalender för den dagliga driften","Eget abonnemang, separat från Uthyrning"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_booking';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_booking';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'Aipify Booking', 'Tider, overnatning og aktiviteter med bookbare ressourcer og kalender.',
    'Tider, overnatning og aktiviteter med bookbare ressourcer og kalender.', '["Bookbare ressourcer med klare kapacitetsniveauer","Indbygget kalender til den daglige drift","Selvstændigt abonnement, separat fra Udlejning"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_booking';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_booking';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'Aipify Booking', 'Spotkania, noclegi i aktywności z rezerwowalnymi zasobami oraz kalendarzem.',
    'Spotkania, noclegi i aktywności z rezerwowalnymi zasobami oraz kalendarzem.', '["Rezerwowalne zasoby z jasnymi progami pojemności","Wbudowany kalendarz do codziennej pracy","Osobna licencja, niezależna od Wynajmu"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_booking';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_booking';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'Aipify Booking', 'Зустрічі, ночівлі та активності з ресурсами для бронювання й календарем.',
    'Зустрічі, ночівлі та активності з ресурсами для бронювання й календарем.', '["Ресурси для бронювання з чіткими рівнями місткості","Вбудований календар для щоденної роботи","Окрема ліцензія, незалежна від Оренди"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_booking';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_booking';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'Aipify Booking', 'Citas, estancias y actividades con recursos reservables y calendario.',
    'Citas, estancias y actividades con recursos reservables y calendario.', '["Recursos reservables con niveles de capacidad claros","Calendario nativo para la operación diaria","Licencia independiente del Alquiler"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_rental';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_rental';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'Aipify Rental', 'Rentable listings with availability, reservations, return and maintenance.',
    'Rentable listings with availability, reservations, return and maintenance.', '["Listings and availability in one place","Reservations and return workflows","Independent entitlement from Booking"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_rental';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_rental';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'Aipify Utleie', 'Utleieobjekter med tilgjengelighet, reservasjoner, retur og vedlikehold.',
    'Utleieobjekter med tilgjengelighet, reservasjoner, retur og vedlikehold.', '["Objekter og tilgjengelighet samlet","Reservasjon og retur-arbeidsflyter","Eget abonnement, separat fra Booking"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_rental';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_rental';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'Aipify Uthyrning', 'Uthyrningsobjekt med tillgänglighet, reservationer, retur och underhåll.',
    'Uthyrningsobjekt med tillgänglighet, reservationer, retur och underhåll.', '["Objekt och tillgänglighet på ett ställe","Reservation och returarbetsflöden","Eget abonnemang, separat från Booking"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_rental';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_rental';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'Aipify Udlejning', 'Udlejningsobjekter med tilgængelighed, reservationer, returnering og vedligeholdelse.',
    'Udlejningsobjekter med tilgængelighed, reservationer, returnering og vedligeholdelse.', '["Objekter og tilgængelighed samlet","Reservation og returneringsflows","Selvstændigt abonnement, separat fra Booking"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_rental';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_rental';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'Aipify Rental', 'Obiekty wynajmu z dostępnością, rezerwacjami, zwrotami i utrzymaniem.',
    'Obiekty wynajmu z dostępnością, rezerwacjami, zwrotami i utrzymaniem.', '["Obiekty i dostępność w jednym miejscu","Przepływy rezerwacji i zwrotów","Osobna licencja, niezależna od Booking"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_rental';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_rental';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'Aipify Rental', 'Об’єкти оренди з доступністю, бронюваннями, поверненням і обслуговуванням.',
    'Об’єкти оренди з доступністю, бронюваннями, поверненням і обслуговуванням.', '["Об’єкти та доступність в одному місці","Процеси бронювання та повернення","Окрема ліцензія, незалежна від Booking"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_rental';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_rental';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'Aipify Rental', 'Anuncios de alquiler con disponibilidad, reservas, devolución y mantenimiento.',
    'Anuncios de alquiler con disponibilidad, reservas, devolución y mantenimiento.', '["Anuncios y disponibilidad en un solo lugar","Flujos de reserva y devolución","Licencia independiente de Booking"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_storage';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_storage';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'Aipify Storage', 'Shared document capacity add-ons for compatible Kompis products.',
    'Shared document capacity add-ons for compatible Kompis products.', '["Five tiers from 5 GB to 250 GB","Shared pool across eligible modules","Monthly or annual billing with clear savings"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_storage';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_storage';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'Aipify Lagring', 'Delt dokumentkapasitet som tillegg for kompatible Kompis-produkter.',
    'Delt dokumentkapasitet som tillegg for kompatible Kompis-produkter.', '["Fem nivåer fra 5 GB til 250 GB","Delt pool på tvers av moduler","Måned eller år med tydelig besparelse"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_storage';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_storage';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'Aipify Lagring', 'Delad dokumentkapacitet som tillägg för kompatibla Kompis-produkter.',
    'Delad dokumentkapacitet som tillägg för kompatibla Kompis-produkter.', '["Fem nivåer från 5 GB till 250 GB","Delad pool över moduler","Månad eller år med tydlig besparing"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_storage';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_storage';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'Aipify Lagring', 'Delt dokumentkapacitet som tillæg til kompatible Kompis-produkter.',
    'Delt dokumentkapacitet som tillæg til kompatible Kompis-produkter.', '["Fem niveauer fra 5 GB til 250 GB","Delt pulje på tværs af moduler","Måned eller år med tydelig besparelse"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_storage';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_storage';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'Aipify Storage', 'Dodatkowa pojemność dokumentów dla zgodnych produktów Kompis.',
    'Dodatkowa pojemność dokumentów dla zgodnych produktów Kompis.', '["Pięć poziomów od 5 GB do 250 GB","Wspólna pula w modułach","Miesiąc lub rok z widoczną oszczędnością"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_storage';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_storage';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'Aipify Storage', 'Додаткова ємність документів для сумісних продуктів Kompis.',
    'Додаткова ємність документів для сумісних продуктів Kompis.', '["П’ять рівнів від 5 ГБ до 250 ГБ","Спільний пул між модулями","Місяць або рік із чіткою економією"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'aipify_storage';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'aipify_storage';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'Aipify Storage', 'Capacidad documental compartida como complemento para productos Kompis compatibles.',
    'Capacidad documental compartida como complemento para productos Kompis compatibles.', '["Cinco niveles de 5 GB a 250 GB","Pool compartido entre módulos","Mensual o anual con ahorro claro"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'faq_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'faq_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'FAQ Space Pack', '+3,000 canonical FAQ entries for Kompis Web or Bedrift.',
    '+3,000 canonical FAQ entries for Kompis Web or Bedrift.', '["Expand approved FAQ capacity","Compatible with active Web or Bedrift","Monthly or annual options"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'faq_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'faq_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'FAQ Space Pack', '+3 000 kanoniske FAQ-poster for Kompis Web eller Bedrift.',
    '+3 000 kanoniske FAQ-poster for Kompis Web eller Bedrift.', '["Utvid godkjent FAQ-kapasitet","Krever aktiv Web eller Bedrift","Måned eller år"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'faq_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'faq_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'FAQ Space Pack', '+3 000 kanoniska FAQ-poster för Kompis Web eller Business.',
    '+3 000 kanoniska FAQ-poster för Kompis Web eller Business.', '["Utöka godkänd FAQ-kapacitet","Kräver aktiv Web eller Business","Månad eller år"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'faq_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'faq_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'FAQ Space Pack', '+3.000 kanoniske FAQ-poster til Kompis Web eller Business.',
    '+3.000 kanoniske FAQ-poster til Kompis Web eller Business.', '["Udvid godkendt FAQ-kapacitet","Kræver aktiv Web eller Business","Måned eller år"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'faq_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'faq_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'FAQ Space Pack', '+3000 kanonicznych wpisów FAQ dla Kompis Web lub Business.',
    '+3000 kanonicznych wpisów FAQ dla Kompis Web lub Business.', '["Rozszerz zatwierdzoną pojemność FAQ","Wymaga aktywnego Web lub Business","Miesiąc lub rok"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'faq_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'faq_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'FAQ Space Pack', '+3000 канонічних записів FAQ для Kompis Web або Business.',
    '+3000 канонічних записів FAQ для Kompis Web або Business.', '["Розширте затверджену ємність FAQ","Потрібні активні Web або Business","Місяць або рік"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'faq_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'faq_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'FAQ Space Pack', '+3000 entradas FAQ canónicas para Kompis Web o Business.',
    '+3000 entradas FAQ canónicas para Kompis Web o Business.', '["Amplía la capacidad FAQ aprobada","Requiere Web o Business activos","Mensual o anual"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'product_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'product_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'Product Space Pack', '+50 active sellable parent products for your merchant catalog.',
    '+50 active sellable parent products for your merchant catalog.', '["Sell more product lines without duplication","Compatible with Sales Partner program","Monthly or annual options"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'product_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'product_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'Product Space Pack', '+50 aktive salgbare hovedprodukter i selgerkatalogen.',
    '+50 aktive salgbare hovedprodukter i selgerkatalogen.', '["Selg flere produktlinjer uten duplikater","Krever Sales Partner-program","Måned eller år"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'product_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'product_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'Product Space Pack', '+50 aktiva säljbara huvudprodukter i säljkatalogen.',
    '+50 aktiva säljbara huvudprodukter i säljkatalogen.', '["Sälj fler produktlinjer utan dubbletter","Kräver Sales Partner-program","Månad eller år"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'product_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'product_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'Product Space Pack', '+50 aktive salgbare hovedprodukter i sælgerkataloget.',
    '+50 aktive salgbare hovedprodukter i sælgerkataloget.', '["Sælg flere produktlinjer uden dubletter","Kræver Sales Partner-program","Måned eller år"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'product_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'product_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'Product Space Pack', '+50 aktywnych produktów nadrzędnych w katalogu sprzedaży.',
    '+50 aktywnych produktów nadrzędnych w katalogu sprzedaży.', '["Sprzedawaj więcej linii bez duplikatów","Wymaga programu Sales Partner","Miesiąc lub rok"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'product_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'product_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'Product Space Pack', '+50 активних батьківських продуктів у каталозі продажів.',
    '+50 активних батьківських продуктів у каталозі продажів.', '["Продавайте більше лінійок без дублікатів","Потрібна програма Sales Partner","Місяць або рік"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'product_space_pack';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'product_space_pack';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'Product Space Pack', '+50 productos padre activos en el catálogo de ventas.',
    '+50 productos padre activos en el catálogo de ventas.', '["Vende más líneas sin duplicados","Requiere el programa Sales Partner","Mensual o anual"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web_extra_domain';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web_extra_domain';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'Extra domain', 'Additional website on Standard or Pro plans (40% discount vs main plan).',
    'Additional website on Standard or Pro plans (40% discount vs main plan).', '["Separate site and install identity","Aligned with your main plan interval","Requires active Kompis Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web_extra_domain';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web_extra_domain';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'Ekstra domene', 'Ekstra nettsted på Standard eller Pro (40 % rabatt mot hovedplan).',
    'Ekstra nettsted på Standard eller Pro (40 % rabatt mot hovedplan).', '["Eget nettsted og installasjon","Samme periode som hovedplan","Krever aktiv Kompis Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web_extra_domain';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web_extra_domain';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'Extra domän', 'Extra webbplats på Standard eller Pro (40 % rabatt mot huvudplan).',
    'Extra webbplats på Standard eller Pro (40 % rabatt mot huvudplan).', '["Egen webbplats och installation","Samma period som huvudplan","Kräver aktiv Kompis Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web_extra_domain';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web_extra_domain';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'Ekstra domæne', 'Ekstra website på Standard eller Pro (40 % rabat mod hovedplan).',
    'Ekstra website på Standard eller Pro (40 % rabat mod hovedplan).', '["Eget website og installation","Samme periode som hovedplan","Kræver aktiv Kompis Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web_extra_domain';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web_extra_domain';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'Dodatkowa domena', 'Dodatkowa witryna Standard lub Pro (40% zniżki względem planu głównego).',
    'Dodatkowa witryna Standard lub Pro (40% zniżki względem planu głównego).', '["Osobna witryna i instalacja","Ten sam okres rozliczeniowy","Wymaga aktywnego Kompis Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web_extra_domain';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web_extra_domain';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'Додатковий домен', 'Додатковий сайт Standard або Pro (знижка 40% від основного плану).',
    'Додатковий сайт Standard або Pro (знижка 40% від основного плану).', '["Окремий сайт і інсталяція","Той самий період оплати","Потрібен активний Kompis Web"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_web_extra_domain';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_web_extra_domain';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'Dominio adicional', 'Sitio adicional Standard o Pro (40 % de descuento vs plan principal).',
    'Sitio adicional Standard o Pro (40 % de descuento vs plan principal).', '["Sitio e instalación separados","Mismo periodo de facturación","Requiere Kompis Web activo"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift_extra_employee';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift_extra_employee';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'en', 'Extra employee license', '+1 Kompis Bedrift employee seat on your current plan.',
    '+1 Kompis Bedrift employee seat on your current plan.', '["Add capacity without changing tier","Monthly or annual billing","Requires active Kompis Bedrift"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift_extra_employee';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift_extra_employee';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'no', 'Ekstra ansattlisens', '+1 Kompis Bedrift-ansatt på gjeldende plan.',
    '+1 Kompis Bedrift-ansatt på gjeldende plan.', '["Mer kapasitet uten å bytte nivå","Måned eller år","Krever aktiv Kompis Bedrift"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift_extra_employee';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift_extra_employee';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'sv', 'Extra anställdlicens', '+1 Kompis Business-anställd på aktuell plan.',
    '+1 Kompis Business-anställd på aktuell plan.', '["Mer kapacitet utan att byta nivå","Månad eller år","Kräver aktiv Kompis Business"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift_extra_employee';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift_extra_employee';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'da', 'Ekstra medarbejderlicens', '+1 Kompis Business-medarbejder på nuværende plan.',
    '+1 Kompis Business-medarbejder på nuværende plan.', '["Mere kapacitet uden at skifte niveau","Måned eller år","Kræver aktiv Kompis Business"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift_extra_employee';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift_extra_employee';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'pl', 'Dodatkowa licencja pracownika', '+1 pracownik Kompis Business w bieżącym planie.',
    '+1 pracownik Kompis Business w bieżącym planie.', '["Więcej miejsc bez zmiany poziomu","Miesiąc lub rok","Wymaga aktywnego Kompis Business"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift_extra_employee';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift_extra_employee';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'uk', 'Додаткова ліцензія співробітника', '+1 співробітник Kompis Business у поточному плані.',
    '+1 співробітник Kompis Business у поточному плані.', '["Більше місць без зміни рівня","Місяць або рік","Потрібен активний Kompis Business"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;

  select id into v_prod_id from public.csp_sales_products where product_key = 'kompis_bedrift_extra_employee';
  if v_prod_id is null then
    raise exception 'product_missing_for_locale_seed:%', 'kompis_bedrift_extra_employee';
  end if;
  insert into public.csp_product_locale_copy (
    product_id, locale, title, tagline, description, benefits, approved, updated_at
  ) values (
    v_prod_id, 'es', 'Licencia de empleado adicional', '+1 empleado Kompis Business en el plan actual.',
    '+1 empleado Kompis Business en el plan actual.', '["Más capacidad sin cambiar de nivel","Mensual o anual","Requiere Kompis Business activo"]'::jsonb, true, now()
  )
  on conflict (product_id, locale) do update set
    title = excluded.title,
    tagline = excluded.tagline,
    description = excluded.description,
    benefits = excluded.benefits,
    approved = true,
    updated_at = now();
  v_count := v_count + 1;


  -- Media paths (static brand assets; storage signed URLs remain separate YES)

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, '/brand/kompis-web-product-visual.png'),
    updated_at = now()
  where product_key = 'kompis_web';

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, '/brand/kompis-bedrift-product-visual.png'),
    updated_at = now()
  where product_key = 'kompis_bedrift';

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, null),
    updated_at = now()
  where product_key = 'sales_partner_commercial';

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, '/brand/design-pack-product-visual.png'),
    updated_at = now()
  where product_key = 'design_pack';

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, null),
    updated_at = now()
  where product_key = 'aipify_booking';

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, null),
    updated_at = now()
  where product_key = 'aipify_rental';

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, null),
    updated_at = now()
  where product_key = 'aipify_storage';

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, null),
    updated_at = now()
  where product_key = 'faq_space_pack';

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, null),
    updated_at = now()
  where product_key = 'product_space_pack';

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, null),
    updated_at = now()
  where product_key = 'kompis_web_extra_domain';

  update public.csp_sales_products
  set
    logo_path = coalesce(logo_path, '/website-kompis/design-v1/brand/aipify-mark.svg'),
    hero_path = coalesce(hero_path, null),
    updated_at = now()
  where product_key = 'kompis_bedrift_extra_employee';

  if v_count < 77 then
    raise exception 'p0_locale_content_incomplete_expected_77_got_%', v_count;
  end if;
end $$;

select 'PREPARED_ONLY_production_p0_canonical_locale_content_v1' as candidate_status;
