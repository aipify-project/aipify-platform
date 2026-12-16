-- AIPIFY KC P0 — Controlled live publication (public_aipify, exact reviewed set)
-- Token: YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1
-- Prerequisites (must already be applied): A + B — do NOT re-apply.
-- Editorial ACCEPT: 662 approved public · 12 quarantined · bound by id + updated_at version.
-- Does NOT delete content. Does NOT touch Website Kompis frozen chain.
-- Does NOT mutate UnoNight knowledge.

begin;

create table if not exists public._aipify_kc_live_publish_public_aipify_v1_backup (
  id uuid primary key,
  workflow_status text not null,
  published_at timestamptz,
  audience_classification_status text not null,
  visibility_purposes text[] not null,
  audiences text[] not null,
  locale text,
  prior_updated_at timestamptz not null,
  backed_up_at timestamptz not null default now()
);

create table if not exists public._aipify_kc_live_publish_public_aipify_v1_quarantine (
  id uuid primary key,
  quarantine_reason text not null,
  expected_updated_at timestamptz not null,
  slug text,
  backed_up_at timestamptz not null default now()
);

create table if not exists public._aipify_kc_live_publish_public_aipify_v1_reviewed (
  id uuid primary key,
  expected_updated_at timestamptz not null,
  sealed_at timestamptz not null default now()
);

alter table public._aipify_kc_live_publish_public_aipify_v1_backup enable row level security;
alter table public._aipify_kc_live_publish_public_aipify_v1_quarantine enable row level security;
alter table public._aipify_kc_live_publish_public_aipify_v1_reviewed enable row level security;

revoke all on table public._aipify_kc_live_publish_public_aipify_v1_backup from public, anon, authenticated;
revoke all on table public._aipify_kc_live_publish_public_aipify_v1_quarantine from public, anon, authenticated;
revoke all on table public._aipify_kc_live_publish_public_aipify_v1_reviewed from public, anon, authenticated;

-- Refuse accidental overwrite of existing rollback evidence
do $guard$
begin
  if exists (select 1 from public._aipify_kc_live_publish_public_aipify_v1_backup) then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: backup already populated; refusing overwrite of rollback evidence';
  end if;
  if exists (select 1 from public._aipify_kc_live_publish_public_aipify_v1_quarantine) then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: quarantine table already populated; refusing overwrite';
  end if;
  if exists (select 1 from public._aipify_kc_live_publish_public_aipify_v1_reviewed) then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: reviewed-set table already populated; refusing overwrite';
  end if;
end
$guard$;

insert into public._aipify_kc_live_publish_public_aipify_v1_reviewed (id, expected_updated_at)
values
  ('002ae6ff-eb94-43c6-b8dd-887385e105af'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('005ebe66-d817-4ade-adb3-044112441b89'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('00e38da3-6436-4f27-9033-c903e9d7280a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0109b777-c10e-4be8-9d72-557389ea3b85'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0141499a-1888-49cc-8261-852caf811360'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('01448f11-d727-4143-a3fa-13075a94d250'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('01b1aed2-93b1-498b-9de1-c57fda303027'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('01ba24b8-84ce-4c04-9253-893651290c8b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('01bfe804-8e55-41fc-865a-60bfa90cc852'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('01f6cd6c-6bfc-465e-8c31-c43392fa4827'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('023bc16a-5c7e-4f86-b3c1-4962658f566f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('032357f5-e43d-4815-b3d5-065e71d8e9bf'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0361f315-fa1f-4a78-867d-29279ee5cfe6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('036702cd-9f52-441f-a220-a92609716e14'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('03c87d4d-fe1a-4a6e-a6bd-c3064a072a84'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('03d5ceb8-100a-4e7c-b826-240a0ee3d5fc'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('03da1f0e-fd6b-4d3d-9a00-98524446417f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('03f5360a-d288-4b79-a197-35c8687e2772'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('04207e62-a4d3-47d8-b102-64ac07b67343'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0463a848-9132-4092-bcf9-0a6accbf60ab'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('047b071f-fdbd-49cf-a654-92b558480035'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0492892b-14e9-42eb-83dc-c753762d1465'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('04e95881-9256-466f-a782-731a98072332'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('05b3ad0f-d73d-42f6-8987-ba4b8ab056a1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('05be73a8-4ead-4eb5-9efb-17c413ace857'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('06c86a84-1107-4a9d-8252-5eddba4b0ce0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('070ae63a-2363-4107-85c9-c2b18672e2d8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('074813c4-afa2-4ca2-8878-170ce37d3b28'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('07ba81a4-9a42-4c88-86c7-dea0bb252e1c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('07e28a4c-47f2-477f-8b4c-86a61d3262f5'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('08fdd918-544a-48f8-8c42-0a7a31791945'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('093a9c68-f7b6-4ba4-bcaa-1b1cd809e3b7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('094007b7-7511-4e93-8353-37ebec218998'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0973119e-3044-42ff-bd29-5adbc1848f10'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0a323ecb-aa80-45a8-a684-a35e055171c9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0aa0ca71-fe44-45aa-ba73-f8b8ff37d85d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0b3c5142-6418-429d-ad95-3500d9b7b948'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0b45e349-7edb-4cfe-ad01-ab00b4681413'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0b4e1276-ef1c-4b83-a439-bb8b4025b8b9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0bbe3d38-8741-4fca-a835-fc5fcf90303f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0c20bc4a-5818-4eb7-bb04-318e4810f7fe'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0c22dbb5-ddaf-4069-bef4-32db54a4a3d0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0ce9921a-a07d-434b-a970-671d0934a77b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0d0b8c5e-8f9b-48d6-ab15-d30f8720f0f7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0d5ef1be-ecc3-4d76-a5e3-40cab7487ad8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0d98d79e-e17e-47c9-8689-7f5b3eca01da'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0ddbc88f-34f7-41ba-bf45-6ad1b7aaea02'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0ed129d1-631a-4140-a2a4-8ee0e8652a81'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0f4dd745-b5ae-40f0-86bd-acb28ded6748'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('0f9122c0-54a0-439f-918d-b13d6067a038'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1055c87c-4595-4655-a99d-498a5a85dcc1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1077d7cc-d374-4847-9f24-1c427353cbfd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('111cdf37-f2fe-4cbd-93a3-401ece65c1d9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('11e53273-b7c6-4b2f-b0c7-f00954de6d72'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('12d99c57-2933-4a54-9ddc-fa36ca83941a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1324f9a4-6d2d-4954-806c-cb6028da5e18'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('136c5358-8064-436a-acc9-34dce0eaa71b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1376b239-6439-4646-ab97-9f95d5b0339d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('13e5ca84-09b9-4c31-a185-cdeccb1cf596'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1423df60-9943-41a9-a7b5-88bedb3ab935'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1474f92e-48e2-459c-a445-747411c75a02'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('148a88e6-41c3-4dae-bd66-246d24278a42'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('14aff713-c1f5-420b-8b78-a76eeb0a3d83'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('14ee8e2e-a095-4ea4-b5d1-6ab3a86bba7d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('159c1011-cd2d-4eda-891d-4ae662e42230'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1646e7c7-3d28-41da-a507-a59aee0200c0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('16e506f7-c188-4af2-a51f-01eebf50b856'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1752a1a5-0951-44fa-bd34-09031d5edfc5'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1757a9d8-8029-4085-9488-16371aa11ad6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('179c3fd8-1979-4661-8e05-b23bae15b8b2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('17e7f4bb-9443-40f1-9c51-8138664c50b9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('18298d55-6f8d-49f3-b4cd-2e184af5cb9d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('19098586-d3bd-45a4-b619-b3ea3ee797ab'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('192622ad-5bb8-41ca-b0a1-5bd49f442857'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('193c9d96-564f-400a-9297-4a6784bb6288'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1951945d-5a83-417b-8819-670faf8058e5'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1ad3d0f2-c7dc-4bc5-9cfa-450638b25979'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1b54fc7f-82ec-46fd-bdd2-8c1193a9cd8e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1b8770a7-056a-4aee-8ca8-cc911e692a99'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1c92cdad-88ee-48aa-8108-dcc4adcabf42'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1cc5965b-65e0-4da6-ac17-7367173eba8f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1cd4020b-bda3-408f-84b7-d444ed978b0a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1cf19e95-6450-428c-83d0-f8c079773db0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1d239c46-1ccb-49b7-ad4e-97e88b16e0ff'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1d9a887d-a21b-4ba5-8315-08d9f870c797'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1da052db-5285-4689-99a2-d055145b9b76'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1e23b207-ad6e-4f12-8449-fd0d1a37d6bf'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1e878b95-a90b-4dcb-b710-ebe3b8d29564'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1f7f2ec2-1704-4f1e-b6fd-43e5a13a2f84'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1fc3cc2b-ca95-4b91-a38b-93ec71c37b91'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1ffbd2fc-c44b-41da-bea2-ac76a0d91338'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('1fffe730-441a-443f-a210-583a74697714'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('20d3d461-38be-4483-b7af-134102c257a9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('20d756f9-5ecb-4c86-b9f7-e1c11b202180'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2107acda-8451-47d3-8aa8-299ac15d2b54'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('211a01db-bcb2-4612-be57-2eab3d5ddf0c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('212a04d9-8e64-4a53-8d6b-6a8746480fe8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('21313c6b-0e18-4a83-a6a8-e83760210679'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('21c045d8-56b7-4151-a0f5-f9e28f7b1875'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('21d51098-3544-437e-b397-ca7ad0ac1d0c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('221f749f-4ae3-40a4-91f8-d142fc368d88'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2268256f-80fd-40c9-874a-98a514157009'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2268e296-0efb-4cd8-bc37-839cf498a825'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('22da571e-27f3-4377-96b6-6b0519238bc3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('23284c8f-b5b2-4134-b6aa-a0991877db5c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('23924da7-5514-4535-a3c9-deeae0f59943'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('23c1f100-b0e6-406b-adae-48a7cd852857'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('24b7e514-f4a9-47fb-ad09-a4b4cfa28ab2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('26ca29fd-8fbb-40a4-8b4c-acb12fce5d36'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2700cf14-1981-45d3-96fe-2d4247214bfe'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('273e91cd-1d2d-45ab-8765-d7634fbc680b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2760505e-cded-40c0-8c27-075e90735338'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('277a5764-4c3f-4eda-92ea-bcc4af4780c2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('278103dc-1dd2-4641-ab49-04d2561cc53b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('27824c2a-2f6d-4574-8abb-a28eb0872bc0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2867ea6c-e331-4dab-98df-4e644d44393e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('28b5697b-9853-4cbd-a3a6-8f427ee5dd36'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('29926d63-d8f2-4d00-b10f-c68a77f5943a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('29c53f12-5a3c-4eff-acef-43c958056055'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2aacf4ea-a177-4648-8426-32034d79e53a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2ae4d3de-afd3-4d55-af56-50e80af783b1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2afa8e50-4f2c-4fb3-8bf6-1c048177925a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2be1bdf4-6ad4-43c2-9d1d-93d7c70bf335'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2c31f438-81af-4de0-81fd-6be6ea289877'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2c6a77d9-3fbe-418b-b628-d3c8258177f2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2c6ae349-756d-4321-8783-2a0c26930cd3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2cc9a8bb-fa63-432a-ac3f-6facf0984ec0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2db77231-a151-4941-a91c-4ea4b7699e7f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2e54de08-4a22-4150-a55f-adfe4bee2a3f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2e8d6a1c-7ac2-4eef-8605-f47626111982'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2eae4b90-698d-4122-b70b-a57538eb9673'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2ec7bca5-76ae-4d5b-9e18-01a920bf1766'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2f1c3891-2c63-4bd5-aecf-0f58ac0cdf3c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2f291bff-4aef-4cb8-837c-a28090ae775c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('2fb7ffa0-acba-4837-b717-7fd3a57cac50'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('30067c24-34e1-4f80-a6c2-ae9ac6250c23'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3007182e-72be-4f63-bc69-a87ed794358d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('307cc7ca-d3b4-4af4-9284-77b1ee43b01a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('30ada113-749e-4d6e-9dea-090d8996babf'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('30b4f311-7d7b-4d5b-ab02-f6788606cdeb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('30c9170d-908a-46b3-b47b-1a806455920e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('31cedead-8fbf-44a3-a6f4-366170951111'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('31ecd04a-f8e0-4968-800d-4ee86e26efa7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('32a87e85-73a2-429d-8f41-1ba012bea31d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('332977f3-4123-4aae-9962-7f25145310b9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3395c4e2-b930-4375-8a78-48a727877ad2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('34b0c7b0-d068-45f6-a6fd-3d4c7374917f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3521e16c-6e16-4026-a5cd-cb33e7daf74b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('35d4a889-a18f-4356-af00-d56c9988c0fa'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('35ed94bc-e086-4c3f-a3c4-446f2085b934'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3618bc34-4667-436c-9457-48e6b4cd5538'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('363eeeef-aaae-43af-b830-fd017513faf1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('36494d9c-8e99-4b9e-8d8a-23190f4f0c05'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('36b1aa58-9917-49c1-91c8-44a7d1f6ea68'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3703778b-821f-4fd3-a5eb-1ccb544bb03b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('37079519-15be-4713-a10d-c3ed6c7ebb5b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('370c72dd-5460-4f26-a63b-bf0944f15fbe'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('37238031-b8c1-46cf-8016-ca637b795ec8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('37a02d72-2bbc-48cf-a8e5-b613969add4e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('387d99ac-cd9e-4d6f-aac7-8dee9a92897b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3882b08e-725e-44d5-929f-4786e97014c6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('38a8302d-4075-48f3-8889-46f4dbe0070e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('392bdfe3-4f34-419f-adc5-696746245a12'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('39623e9c-4e4c-47c7-b298-83eac6440237'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3a54d8cc-6862-4a79-adee-4915ec488707'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3ad181e8-782d-4803-9b40-ee2058b0517c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3ad6fe82-3e77-468f-a3f9-52f7bd128af4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3c953b0d-7e5f-490b-8bb4-d76e69969fd3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3cb1626b-306f-43d4-95c6-e69ef0f0700e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3d27f9d3-d45c-4e18-8b37-0fc6fe6b0a91'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3d4f5fb0-5f9d-417e-91f7-3b08a81b00b7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3d8b484e-b98b-49c2-85b2-5332c3d9c203'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3e36a60c-e332-4436-b358-95dee9a12389'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3f394963-3b8a-4e86-9e3d-ed06cb8e4853'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3f78e14c-9b9f-45c6-9fad-30689232613a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('3fb4861a-17d4-42ab-895a-2c4baa3ce21d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4000c796-0d78-49d9-8061-c9507acc712b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('40b17d2d-6dea-4dbb-830d-bb9856711d3a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4140a25d-bee3-41db-b6a8-dffb7e491e88'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('418f9a45-3381-4cd0-adad-05c5f091acab'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('41cde60e-bd0e-44c1-906b-acae1cd3126e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('41f3d9a5-6479-4272-a667-8d40a88e2302'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('42c327f3-75d8-4766-a1a3-9073775ca7a6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('42ea5ab2-9471-4339-b25c-40e601abceed'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('42f1a15e-ea79-4cfe-843e-da054eb9cb0f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('430bc4bf-b3ed-4b6d-a958-db54cd62e8a1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('43104e2e-a934-452e-8b37-ca7666e66efd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4435a8a9-31d0-46e1-9954-b9f8a5cacd1a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4453d52c-1e0d-4cc4-a398-d7be91dde0ef'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('44b9790d-b94a-4fa4-abad-fe476fd1548f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('45cd1444-c2de-4f26-8e9a-9a6eda1fc511'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('460fd759-22d5-45f5-ab63-d2e9a1614e2b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('47a27cf8-8917-4daa-8d4f-74a4f2757f11'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('492a4d01-115a-41b3-b06a-90c7fe6a5ced'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('49911073-16b2-445a-a54b-e2643f981186'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('49fb6459-10cc-4641-a2e7-f44a24bab720'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4a633b86-ecc0-42cb-9bb2-8f12606009b7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4aafd4e2-2783-4525-b8f2-7543a580a27e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4ac923cc-42cd-44e8-ae75-c9027f7ed381'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4b6757f8-8c0a-4587-8da2-45251d8af29f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4b6a96ab-160f-42f5-bbc5-216f5e26beb9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4c0ba0ef-a277-48fd-b93d-c93b1c54b8a3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4cb50286-c524-44b1-8ed9-6b361c5a14d4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4e226355-92b0-4bc2-8790-22524af0e233'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4e75e36d-74c7-4ef2-a1ed-cbe164778603'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4eb2db47-9387-4c5d-844e-560468db419c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4f43f05a-5806-4c02-b1f0-86fbc770648b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4f4a6ea6-da3e-4873-9a56-a088e410a8a2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4f78900c-767e-443b-86e3-359288fea3df'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('4fc5e086-46b2-4dba-91af-a5223fc03e08'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5010baf9-b758-405c-b167-fcb6a03024f7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('50fb1146-c5b7-4c98-81c8-c16155c60a4a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('517cb088-97d6-4efa-b4bd-639f8a90726c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('51a39a70-8728-422b-b8d0-44e09c802c64'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('51eb2af2-b3c7-4447-900c-e0d295e1ee1f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('523974a4-8954-4feb-a392-495ac7a815b0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5260e864-008a-4fc3-9442-d781374fc49a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('526a79c0-e861-43cc-b04c-ac8d336128aa'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('526fc5cf-a608-45e8-887d-4d08216e4c40'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('527580d2-c503-4674-8de4-8721ebdaef3f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('53d49639-1a41-44a9-aeb7-a0c0e1e5ed7d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('53ff0f4b-8f65-45fa-b973-b6ee5266cb2c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('541a422d-c5fd-4b0e-970a-4cc669737cfd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('54a3f9b7-28d7-48d8-a485-118230c0a5f9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('54d86133-3753-481b-b498-816497bdb052'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5568e09e-dbf1-41f9-8c3b-8fba7d6fcc26'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('564ebd50-6c26-4162-b73a-4e271bba0149'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('568f35bc-0188-4b93-8e85-00c84e6c4489'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('57457f87-c01f-41d0-a3ac-7b4aad1f9740'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('578e46fc-705b-4ece-b4c0-52c0dc596d7c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('586f1035-ffb1-48d2-8e61-c2fd07ed62ff'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('58e8b96a-82bf-4374-bd8e-7e50035b71f3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('591e236f-06d6-4ddb-90e8-b8eade867e44'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5977be7f-5f4b-4463-b46b-216851dfcb60'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('59794dec-e397-4000-b578-6be9ae2b045f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('59a122c7-4f56-4f36-ae0f-41cc1fd6ae36'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('59d6c069-75eb-4ad0-a642-a010bcdd884e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5a950a9f-7647-4ffa-a616-d1f1e6d5fae3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5ae23a7b-8526-47ae-ab54-38a42edcddaf'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5b6d9e7f-edca-452a-8ae4-acc7fa06bb63'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5b82d770-8076-4144-8cd7-3df6c3a66b22'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5d487988-1f89-4c8e-9724-368d056a2142'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5d633bda-e37a-4f6c-9b29-78836bc21574'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5dada1a4-1020-4008-b596-d1bd2bc4c719'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5e06bbe8-2556-4359-96fb-aceed0b2460d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5e087317-81e7-4c31-a2d2-ad0bc7fefc8f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5e788f04-ed46-4c48-9f4e-1a4e670e7767'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5f75b18a-f658-4649-8fc9-214103429268'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5f776b89-1f1c-4cb3-aed6-dfe4ef8e647a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('5fdfac7b-0ecd-458c-998a-9775db85e4ba'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('602f092d-1082-4986-bd4f-4f521f205200'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('60b896df-2431-468f-aa19-21f2d021bbf6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('60bdbe65-6695-4759-b40d-4eb0766e7634'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('61083c2e-24c9-421c-8180-e93a5c1a3367'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6173fa02-6df5-47f2-af78-2b04359e98a7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('61d779f6-6720-4426-a189-ae9edf9517bb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('636512bf-817e-4703-92df-bdbf5adf295e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('636c916c-2c83-4472-a54a-4634f8e75582'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('65282551-33d7-4fbc-bfcd-a21e7d49511b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('66e6ccc3-797c-4a56-97de-47d2e6430142'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6725851f-4d5c-4dbd-a283-b5ef64aa02ca'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('678087e2-0474-4fd7-832f-5920bd36ae0c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('68ed1028-8de8-4e74-8a93-9b1d4f2a6085'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('69781092-0560-4ff2-ab7d-63e86256af89'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6994cd31-42c8-4fcd-8364-297370db2b0f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6a0898d2-e8c0-44c7-9878-230c23499c9c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6aeca77b-09a0-4d82-a684-f299d5ce97fb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6b5bcd3f-f346-4882-a301-67ef8164bdcc'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6b9b7cd1-d2dc-4f15-90f7-906a2fd91a39'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6c465220-b6f7-4f9a-aa66-6707318244ec'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6cb68511-852c-4f7a-805b-af64abefbdc3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6d4a0a1b-04fa-4a8d-a1f0-cf88a7168125'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6dd4dc5a-f19d-4cde-9647-953b6f70fc69'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6ddf8a96-8d8a-42e4-bf9a-29555a67804b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6e72cd75-156f-4e59-aaf3-9f21269a5c53'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6e902e7d-87bd-4fb7-baae-67d74f8ffc03'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6f0eb9cf-213a-4130-9839-deeece09d5b6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('6fd21253-ef84-4c45-959c-a879877ebe4e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('70164802-fb45-4bf2-b783-2b6b7b816278'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7175f851-da0c-43ce-9eb9-0148682fa7ea'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('71d30214-7da0-485b-8094-3799e070e2b4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('71e88388-87ab-4e83-991e-ec02898097eb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7260011f-6ab5-46c6-a524-4b6e73f1a7af'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('740e1a75-a319-4823-bf0a-1a4038f87b90'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('74a4225a-8bf0-4c93-913f-b8eaa234e4fe'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('74da7cd8-a323-446d-a503-b63c5bbe21b8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('756e07e2-702d-4e6c-bbc6-23c11d5e4d51'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('763820a4-37d5-4996-acac-aa0602b1c5db'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('76e1121f-9c8c-42e3-86c0-8ff9fad896f8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('76f82764-a157-4f4b-bb38-c6faa6af13e3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7731839a-cb7a-4bb0-baf5-47d7eae2d36a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7738c58e-ee7e-4dcd-b44f-3533e343ea76'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7800e73c-8e2e-4f0c-919b-96b9262cd1e4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('78b5bde2-08d8-48c1-a25e-52a2fa331ee4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('78ebf076-98b9-495b-949c-2d5573cfa8b6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('78fd259f-9c29-40c1-935f-930d5fae8fe9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('793ef0e2-400d-4612-ab6f-6b1fbcc356b2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7956bf17-482e-4cae-962f-59d52f2e4615'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7978c620-262b-4539-82d2-327bf2a03256'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7996b9e0-b3b1-402d-bbc8-0044eba88fb2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('79cec5e8-c8cb-442d-a59f-f7c60cec95ab'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('79e67cf6-db58-438e-9ff7-fab3defc7143'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7a260002-9f0a-4319-9fff-f70b60dcfa2e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7a4c3c97-a993-4e22-88a8-cbf35e6817b2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7a5d323e-fd4b-46c0-aa71-4eaf42713636'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7a709ee8-8943-477c-981f-26525cca02d8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7a752a2c-c7d9-48e7-bcf4-df544a0d0a6e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7ac167b6-bedf-40e5-a31c-5380e48d08e2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7b179a18-7037-4f98-9a88-c86a1b7fd22b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7c310da0-3a3b-4620-a1d2-38c63c3125e1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7cbddeb9-86b7-4c36-900f-a52bee28d02a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7cd67e88-2d5d-4f20-b591-409c9ec00e32'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7d7aabf1-0f5e-47e8-8cdd-92680c3c8222'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7da7a2d8-115a-4875-8bd5-59c6ea887ace'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7daa439a-9074-4df7-8f62-80b69d86668a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7e1c4996-ab69-4662-a2bf-65a9b0e39c92'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7e3392fb-e46d-4350-b160-849319199954'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7e4ae786-34f9-48e8-8cd1-4ba7b535d8cd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7e7264df-a366-4474-9f6f-4af5fea755ab'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7eaf8efb-19d9-4c09-a110-8cc5cd78522e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7f5dc722-159d-4503-9adb-03fcf35b7c05'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7f783f74-6204-4879-ae08-b60e03ade79c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7f9a1aaa-a94f-4ac5-9829-e1616aff74e0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('7fa7e75b-0d74-4e5f-bd14-06f22ced2c1b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8118adf0-527b-4605-8e1c-e8a50b2f27a6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8146cb67-98cb-40c3-bf37-ea072edae173'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('81c98cf2-434a-48e2-99dc-03479007a359'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('83631c6a-13f1-4369-a2a0-ae5f8fd35caf'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('842ea925-3904-4174-a967-3ef69dbdfddd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8439397a-d7ad-4241-b5d6-8751f530ae9a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8443567e-7a17-4849-9b67-0d714a060df8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('849e9058-0a3e-45af-a89f-e6897236566d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('84cb86e8-300f-4353-a839-8b09531e3e75'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('85ec4209-e9dd-418a-9dd8-9967be64a090'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8619cf89-6fa6-4bd3-aabf-c035779cbb2e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('864398c2-8b98-4894-8f1b-7aa4132df4bc'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('864b0ddb-dd82-4f1b-994f-f086650afecb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('865690dd-4e2a-436a-ba97-cfaf03b3992a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('86abfcd4-5176-4d5b-839f-e79c50944984'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('871cfb49-5ccb-497a-83d7-07a527d92580'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8812af3e-ab9b-4705-9d8f-df43d3165e29'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('88252397-e78b-49ac-b20c-3cb4d4b55b1c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('888ec129-896e-42bf-bbbd-22ff17e21a84'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('88fa6b86-8108-4516-b126-3be5911c770f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('892fa72b-c1b9-4c7e-a7e2-9f2ae0e39b27'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('89e511a4-45a3-4ebf-970d-eebe34c2e508'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8a55efad-c834-4eef-ba77-1fd24a14f915'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8a8a4474-7e76-49aa-ae01-e3989d1ca3eb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8ab80d2c-bc9d-4923-8a4f-7996d0abc129'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8ac5d5a8-43a3-44d4-9ed9-b0e69ec362ec'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8b1034c3-5820-4c86-9b6f-a01a5c5d78fd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8c12895b-0db6-4ac8-a9ca-8215c361ce92'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8c3706a1-a75b-4659-8cdb-d8a5036e3721'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8c9ea36f-e3db-4159-b313-19c791aad076'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8d4199b1-82c8-4d66-971b-046958517c42'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8de40d9c-a231-4077-8c9b-032bf7812c86'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8e6e0b7f-467d-4f45-a510-d569a3cf2d61'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('8efcdff9-9079-425c-a6d8-78b3a2c798e6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('90ab9afd-c148-4b6b-950d-d8c7a7f02392'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('92462ac1-0af6-4209-8f23-79ae1c68e1aa'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('92543546-1b9b-4ade-a102-0522efc5f0b5'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9321d3e3-6c8c-4164-84a2-b7dba2a2482e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('93acad0a-5830-4642-b8fd-cb426e327467'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('93d834c1-9aaf-456b-9b72-9b2950a2341d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('944f1f88-799a-49d8-98af-c85fe49ad52d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('94cd8a8c-c4c5-4a75-ba48-066ae070b776'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('95d1fe82-e62b-4099-92d3-caffe9251279'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('95dcf5e0-d71f-4a1d-a4fa-4b7069a4a4bd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9630475b-108b-4bf0-9f22-38357b84e2ec'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('97949b04-2652-4c93-9cc7-e4a3555b2fc7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('979af0f8-f9de-444f-95a6-6ca9c7790030'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('97a1c104-0deb-4716-96e0-5773d32a0fdc'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('97ada38a-19fa-43d4-a9d8-0185a12d0732'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('97b6d15b-0444-4cd1-9096-b7a59be21207'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('987f0748-43bd-4642-b882-9b238f2bb1ba'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('988a6657-e54b-4754-8dbb-8d3a2b8fd2e7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('98b4bfab-7c13-4aa9-a572-d44fa4b8bdec'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('98b51e67-8b42-44b6-81ea-dc8f27c69280'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('98e8e4cf-9d9b-44cb-aea6-676a935d418f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('990e5197-63e4-4ee9-8351-8f1ddac36b75'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('994233d5-68f3-4703-bb95-4f5fb646e239'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('994365f3-4af3-47ea-bec7-89110c11a488'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('994c0efa-2414-4842-bd19-ae0a7ee67a40'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('99956e57-807a-429c-8f8d-1a931c71ff5c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9a2d528b-e147-4698-8f14-113cfe30cb6a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9a94db22-62f1-4c8e-8b55-a255c6d341f1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9ac25a23-24d3-43b8-acf0-6e39d86a0b93'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9b22834f-3b08-4f79-8184-48683394f760'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9b6a589b-65c5-40c3-bb6b-d3c43a076d72'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9b7a4c61-2748-4361-aae3-0f4a9cfe47ef'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9c1e0edd-e3af-4765-94b2-9d80c9f7f4ba'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9c2458e8-ae39-4c7b-8624-6ee82e3566cb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9ce9284b-3045-483a-9c93-61d2a6dbc4cd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9cf8ce10-69e4-44d0-9a37-e5ce5041c791'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9d2de5f0-81af-49cc-b6d7-e55bc9346be0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9d5bf71b-8fc2-4445-ae37-9cd9a9833d12'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9dcd500f-67ea-447f-b5d1-e879bf6947c4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9dd9c99f-2089-4e40-8cd9-4495e4396d32'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9ee25f5f-b228-4535-a65d-c5875695f8cc'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9f49a17a-5c94-4c17-9cd0-c470bf99246b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('9fbd84da-ce25-48fd-aa9f-526398280d9b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a02bf200-c6fa-4b12-bbd9-71e396e06b81'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a07bc834-8c6c-4fb8-95d5-f05015143747'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a0baf292-2fb0-430f-99ba-f7be73f09884'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a0c5050a-e742-4b1e-9179-856e6bcfe4d2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a11914f6-1bee-425d-b88b-c02030c2bb21'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a149422d-ebf5-410f-bb7a-905ceadb0407'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a17bf39e-8939-4cb6-a767-5fb0050d4b8e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a18bd055-4418-4fbe-99b7-f335480ba4c5'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a1fda4d4-820c-483e-82f9-495d932d990c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a3248875-5510-46c3-823d-f672dd979aac'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a328fd29-cd6c-4451-ae48-25636c4f39cb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a33613d8-1b3a-4a16-83dc-3d20595c44d4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a365b2ba-c0da-49f0-a41e-f204ebe0e7a6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a3e22198-db35-4bc8-b3de-d7ca1063ba98'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a41e1ea9-d436-4fd2-91b6-63a3cf3e125f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a4524f4f-895b-4354-b844-3983d0e53a5c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a4b3924a-454e-47aa-b266-e88f980509ef'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a5087d31-c3d7-4b01-ab1f-d29f9500524f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a5debfe1-94b0-4ae5-bef3-b0d09809d7c7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a67554e6-08b4-42ed-ae68-cdea4901a984'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a71b4832-985c-47a8-b3d3-68cfdb181ba7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a72cd927-b3ce-4b07-9d0d-dfc5b3861ba4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a7cfb4ca-9f23-4566-8cac-25a9d72a7eea'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a85b60b8-45a8-4c76-a8d0-0aa768c4cf35'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a8995ea0-593f-4043-83d8-7a29e033283e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a8f370fc-ab15-4318-b449-32bf1f599103'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a991e6b7-8602-4e60-9b54-41e1453a0024'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('a9d3ac35-40f2-4228-bb44-86145c55f438'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('aa470630-6ad4-4c57-acb1-07bba14e86f6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('aae27726-c67b-467f-aa27-31a5ba11aa5c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ab3b1b6b-ea54-439f-bba4-32e74e8239b4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ab74fef9-e6cf-4b9b-876e-df351e9ebca2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('abbb145c-bd6a-4ccd-92a8-f8e8d37678fb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ac39f3da-4079-45c8-86f7-716be1fbe0f3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ac9b2df5-a4c7-453b-a6fc-8617c0c3aee8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ad4545dc-1e72-4633-850c-ef5b19d1965c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ae1eb706-3895-4400-9954-b19620cc0761'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('aea8446f-7534-432d-93a5-3941882927a8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('af58fa9a-7dbe-440d-ad18-e9b5df43b6c9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('afc2cdcf-1fb3-4922-906e-da11561b5323'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('afe1d3a8-d060-4059-82f0-cd66b568107b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b0077bd5-2894-4ce3-9fa7-43fee19ace2d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b019edeb-12dd-43e5-a04e-21f70180b67c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b0a791ba-d85d-463a-a9d4-2350b70782e3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b0abfe4e-7064-47e2-b425-4b9e714d894d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b1beca60-46d3-43bc-a123-5d161a01802f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b1e57ba3-aff5-42dd-882d-682beb963bab'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b1ea8f79-d03b-45d6-8281-3c8605cf304e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b1f0104c-d44f-4d46-9e58-8932d28e4daf'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b329fce2-976a-4cfa-a163-bef97edeb612'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b4e82e09-fb33-488f-8a48-65034c7f46ec'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b5719991-f561-4d1c-bfad-1d6f644daa07'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b5769708-f74d-4f30-b3b2-22e82a87dd58'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b5b19a81-e485-49b5-ba22-a5ebae0d18ce'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b645ca09-5391-42dc-9541-185d8acf983c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b6546a22-099c-4929-aabd-c6221245325d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b732c42d-1e9d-40ed-ae3b-cb966c6e40a6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b73f5137-c6ae-4a1c-8429-96384f274c82'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b74fd20f-0e1b-492d-b89a-eb486184cbb7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b75aeca7-5ece-4b2b-a6cd-6e8e8c916411'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b7620333-f0bb-45ea-bc35-8b344845c59b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b77e519b-c63c-426f-9eca-bf27e07188ff'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b79576fc-a5d7-4222-b0c0-f849b08daf8f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b7d46a18-b65b-4ea2-b370-3e53a255a402'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b7e1cf7d-4919-4afa-b5b7-8186b024de9d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b82d3d68-dbc9-4ecb-9234-96b2438389fe'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b839110c-8384-433d-b752-cddfd6a79954'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b857f613-316f-424a-bfae-34e9742a8f4f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b8cf94a7-4d03-4ee4-8546-d97b4e04c17d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b8d24a62-f89c-47ed-89d1-04916d461cf3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b939a301-7214-4d73-8e98-2e88364dba9f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b9857225-a465-41b8-97ce-6a03c8c7da81'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b99d2cb6-e7be-4a3c-b26e-943ef93f2276'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('b9f27e1c-5d34-4364-b48f-033128204bc3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ba653eb0-4200-45dd-8681-2f45d047a305'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('bb664239-0cc3-4d83-b48b-e1903fa5a933'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('bd1bfa8f-5a5e-41ab-989f-a12a0d9894b9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('bd2df21d-9909-4856-a81f-2b3e8992bdc9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('bd90cbf8-69f3-468b-b505-82c649340971'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('be031c10-5dec-4f46-9313-1527f1ffc863'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('be088136-1f2d-4fe9-91d8-1493b2b08d9e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('be45535a-b078-4fe7-a5ed-bed1f87e5ffe'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('be772620-87ee-4f0e-9eec-73463cdd6173'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('beb23f98-f6ba-4b9f-82ab-38ea573261b1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('bef96fab-d9e8-4be2-b7b1-52cfb01c6ca9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c08422be-1b08-4ee0-9a07-bf5d647d5c24'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c0b2c261-2a35-4d7b-aa43-8c866856e12d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c0bac678-2278-4dcd-9b0a-539855133fd3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c0bf2198-1d1e-4a30-8b57-791542804306'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c0df3cd2-6a00-49ca-93c9-7094fbcbbc06'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c1352865-971b-4447-9151-ac7cb61b6ba5'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c139752a-a964-405b-b782-d4480537a88b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c13a3e42-52d9-4da9-84a7-227166469dc5'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c1420094-f5e3-4cbd-b41c-be1abb6c16d0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c162209a-7f27-4890-bda3-500ecffd2bb1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c1da1509-b066-4891-8a5e-99f910e6f6fe'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c2432d38-1a59-43c2-a3b2-53d1a011b790'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c2545641-350a-41ed-b601-cce5db42bc28'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c3d87b34-161d-4d1d-9fca-c5ffd115c2d7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c42d445e-f52e-4069-82a1-2a768c578fbd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c5c2feb6-3907-4b2a-8299-7638c4ad3d92'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c5d6213c-cfa6-42e9-bf54-42ef70f8714c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c5dba9cf-d4cf-44f6-89cd-b092face2c9a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c63ab79b-bbad-4879-9d43-46435cf5cb58'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c651a80c-082c-4b4e-bbf4-b0f684e67640'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c6d66f04-1e82-4c51-8185-948d118e9757'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c7465b76-5668-4288-8f2b-34b76abd31ab'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c7b2baa9-fc0e-4668-adcc-d699d8f42e42'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c7fc3628-ca80-407d-9801-3117e075838c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c831dc46-1722-4aba-aa35-d308419ac06b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c8518976-5b4f-4731-9415-5692a935d886'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c89b6447-37a7-48f0-87e0-386d16991456'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c8bbeb56-33b6-40c2-9927-0af65dd12018'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c8d0983f-ef5f-4605-8830-87ceb1133b67'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c8d92055-c079-4e27-8dac-44f02b2a7343'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('c9665b54-fa7a-4e4c-8994-d89c16d51aef'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ca87cfe7-a834-41a4-9d64-3f56c7717a9a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ca9d3163-4322-4410-a155-6b0daf38b3a2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('cb0cb8f7-7fbf-423f-ae40-14f9072dc073'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('cbbda2a6-cddc-4228-a8bf-6a0d35200fd5'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('cc6ab868-b0a5-4155-afa4-b0a1e6c8d995'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ccf7db09-869d-453e-a9c1-4a8fcd1b93ae'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ccfee394-770a-4899-8a4c-f0b17d74990b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('cd3ad809-3119-45e7-9f39-cb47d85e0a46'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('cdc04571-8aa6-42f5-8c77-d0ef7b1c8b4c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('cf0f63f2-0217-40b4-a302-c2565ca9eee0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('cfb9735e-5023-46cd-883c-c2f91e8d7bb0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d0021f31-4a56-4d85-b117-3fa8349f964e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d00b902a-c9e1-43a1-a2f1-23dbce96693d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d00fa8ed-a677-4109-89e9-b44a2a18fafe'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d0572990-44cf-440d-8057-b65a13a1e654'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d07db7a7-544b-4250-8223-b77e3117e352'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d17093bc-53e6-4f72-9b19-487c1118d31d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d2692752-a662-48ce-958e-d8ccf0b742d1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d2979858-35ca-4bb1-bbe6-89b8ce4d18e1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d2a0b14a-55f5-4e61-a1ee-306c414350fa'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d3ecede4-1f44-4567-bc70-e652dc35d002'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d421e74a-8050-4742-82df-95917a043062'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d4ce3c13-2ea9-4310-b4df-595a5faff48a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d5dab608-6e0b-4dd9-a0cd-cadabfc7ba4e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d6931558-c0d7-413a-af1b-fa068375e028'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d6d1b8c8-445f-407e-8ef3-eb46781a2ba6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d77f3e40-4438-4f7d-84a8-a49e95942897'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d87e17bf-7c43-490c-8209-aef4c10848af'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d8889297-3fef-400f-b2e3-d042f59cfea7'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d8ffeab2-bab3-43bc-8f2d-eba6efa2fff3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d92de1b7-5712-40ca-916c-949111cd9374'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d9722b21-e8cb-496d-9b8d-7006c42ad5a9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d9ed8e58-28e9-42e0-906c-b2de3f762aee'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('d9f115b6-ffae-4cfc-9b9a-54bcbc6ab0e6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('da373e33-7d5f-4b5d-9b8c-fe5a86977c0d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('da86b4a9-47c8-40e7-9e43-5b4c0be6e8df'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('db500ddb-c14b-4271-bf69-c14685dae77a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('dbad4384-f657-41cf-8ece-24a43a17fd0d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('dbaed87a-dd82-4898-bcb1-92c149f42a7e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('dbc1d10d-4153-41e8-894c-2b6e72220070'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('dc3fad20-a48d-4deb-8115-07f01e7df72a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('dc7dc3df-7c44-4f16-bf05-d20fa0fc28a0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('dc80c450-0ee6-4e03-8bc0-48789ab9b3fa'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('dd333698-f48f-4194-b9c8-1d61005a2b57'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('de386f43-928d-4174-a0f5-a3461e4c2a35'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('de6649ea-11b8-49df-8925-3ed92969659b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ded9f89f-48a4-43a7-ab22-d15b53442c38'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('df00bc91-c821-47bd-98d6-d2cd9ce89a41'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('df4bb442-b750-4003-a9a5-2ed96c2c4f26'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('dfacf2d3-7fee-4f19-af2b-5890e74e40bd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e08e076e-fd89-44c0-9692-10124d1fcb7f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e0ddad87-5160-455e-af77-006449d796d5'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e1622e82-0620-4ec8-bf6f-bc450696a676'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e1c2ecb0-2d30-412b-9a6d-e4fd5f9e47d4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e1f6e915-84d4-44d5-b3c0-a45f085e8bd0'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e2a88cf9-7b67-41d9-b5fb-fa2e8d61a407'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e2f4ebe9-202f-4dc0-bbb4-b8bde19ff7a3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e3210a1a-962c-4fac-93c6-db20d7832d9c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e4b6516a-616b-4dff-b4ec-0eedbe1a133f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e6a1f0df-7499-44a1-bad3-365d99b729a9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e70b148f-7caf-4684-a223-ecd9450c9c78'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e7182f79-3d97-402d-8310-88720e6a42ad'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e7a1fa59-4db6-4d65-97db-414ce2dd82e1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e7ac9c9b-f84c-4814-afa5-a7111982c83a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e7dcb4c0-3107-47ee-89f8-3bcb473caa05'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e8680610-1a15-4989-9db9-551a6dd95d81'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e87007cd-6815-4c7e-81e1-26908873123e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e8c4e8b5-eb8f-4b88-903b-9c908d55def6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e933edaa-a2ab-47c1-8b34-862fec193b78'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e93ce451-eee0-41f7-b47c-9432109fb893'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('e9d3d287-eb6c-472e-98f3-4cb7a400dcce'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('eab24aaa-d611-449a-b0ab-1a5f2463d637'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('eac3d930-ac46-4485-85d5-1c47571601f4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ead59869-951e-48e6-8ad8-7c40adc24624'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('eaff67ea-26c0-4128-8755-2481bcd405c6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('eb68f94f-7bda-4eb2-9321-a5bd579e1473'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('eb7ae21d-978d-4f8a-9efc-a8bbf0773226'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('eb9e0ad2-8803-4873-a53a-9d91c36611cb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ebab81d6-3c9f-454e-9eab-2ebd6358d2f8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ec3fd373-6ba3-498d-9792-60d65e467f09'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ec8b3cd9-5b9e-4e62-903f-fef8bd82852c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ecdca5cf-0352-4882-84e0-64439f5147ab'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ed33582d-979a-4ecf-8a11-50ee7104e579'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ed63e3e2-ae0c-4118-9024-1dc9ef74cf66'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ed796777-b2eb-4e2a-b798-232b41713c0e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ee1de161-f62a-4838-8c1d-9f2d51f9b220'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ee3a2a23-b040-4d50-aa25-e3276bcc9e8c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ee51f3a5-ab27-4599-b611-e0b0a88b4ab3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ef1b6c2b-37e1-4d1c-8b2f-ff87e033e50d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ef38109f-e21c-49c0-b42c-0435ff1ca943'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ef404af4-8081-46ed-8a48-f56a9915e71b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('efb61c47-84b6-4da6-9625-e36ea207c32e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f015ee27-1e14-4180-89f5-ab0c5506e526'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f06a181b-8e99-4157-9c3b-bdf56b5d8511'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f09338e6-0d8e-43bb-885c-baff2c470820'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f0ae77b3-7385-48c4-b48d-83c4f3c32c40'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f16510a3-6080-4f46-a318-1e05c138c1f3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f1d55f5a-ab3b-43ea-9d7b-df3a30dd17e4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f1e449e3-6757-4864-8d7f-f3ad11a8c22f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f1ee6015-1e70-4d11-9042-0a0b8a18eee3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f24e47cc-fc79-4725-8858-5832a2de9cf1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f2d1de96-80cd-4eb2-999f-33e98df34f8c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f2d38901-ab10-4e7b-8f60-d1ef883e9719'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f2e9b5ab-1323-4f8d-8fef-62acd9deaee1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f2eddd0f-a394-40f2-bb59-6a4217c737a6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f37d8682-50d1-4d47-88d2-ba766dbc70a5'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f427003b-c0b5-4743-bf80-4d9b748865df'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f429fd80-cc93-4460-965e-2c46b656a85c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f43b6766-b93f-44cc-8abe-e254be924b22'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f46c934a-2e29-4f96-90b4-472c98ca7215'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f62b95ef-cbd0-42a0-be2e-de690004c9f1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f68593bd-c6af-4538-baba-c5f57c03166f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f79a16d3-e547-4b1e-b65c-1a9e00d5aab6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f7d371b5-96f8-4dfa-8045-17d4b6a5e004'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f84be2b1-d003-4976-8ba9-8593ad0cdbd1'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f85a73b9-e9fc-4359-b169-8e330aa7f764'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f925d4a8-615f-458f-9873-8caaa11df331'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f947972f-45eb-44e2-8b56-8f0498e6ac19'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f979b314-f8a0-46bc-8733-10e916407b61'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f9807a52-9cde-43be-a9a5-976ed335cbeb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f993270b-aac7-4511-bbf8-edd277f523f8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('f9c591e1-5cd0-47f6-b34e-59c1660bbda6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fa724e6b-d7e3-45c3-a3ea-7328c7e15be8'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fa991618-fff3-4993-bce6-765015a67422'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fb0e91b4-654f-4aae-8ed7-68dd6affafae'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fb1fa11f-7b7f-4fbf-82c6-e972ca5ad51b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fb73a2e6-2c8e-4522-a615-ab10a7ed61e4'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fb8d27e4-c5ca-456e-b3ef-aa1aa6fe1b2e'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fbbb9c7c-8c59-40e0-ad47-fa9a149ca75a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fbcf915c-250a-4195-a236-a216d6b76a27'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fbe2b881-e311-4bd9-9408-3db18bede911'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fc0de393-a89c-4b89-9828-1b41b2a663e2'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fc120b95-a5cf-411b-89c7-d96d75f106a3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fc2c19f5-08de-4471-9b73-81e3b1f1f70a'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fc2d1419-d558-46ba-98f4-d5ee23c100c9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fc978683-3ec9-45db-a6d9-08ddeacb8bbb'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fcc06ba0-d649-4ee7-aa36-aa06e2f68ae3'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fce42d05-6e6f-42fb-8299-0982aaa2088f'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fd7e99b1-3453-4739-b12f-006185a394fc'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fd8159a8-1ba0-4443-89a6-75e179c3912c'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fdb8235e-7af3-46a3-9437-654bba6e780d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fde8362d-3492-4ee0-b8c8-8124e339f721'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fe0299c7-54a3-4146-b7fe-768391659ff9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('fe452c73-4cf5-4472-ad98-d80965c28f0b'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz),
  ('ff464e7f-059f-4f38-9233-b8d5df14d670'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz);

insert into public._aipify_kc_live_publish_public_aipify_v1_quarantine (id, expected_updated_at, quarantine_reason)
values
  ('2d065fed-bb86-484c-9319-a51f3eea8930'::uuid, '2026-12-09T12:08:46.226484+00:00'::timestamptz, 'null_locale_unverified_draft'),
  ('d8bdf45b-eddb-4d2a-91ac-8a61879cc1ef'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed'),
  ('fc3242f8-5da4-4e20-8ff3-c8b48cada9bd'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed'),
  ('5bd1e7b6-6591-4ac0-b45f-72fbe43b9c75'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed'),
  ('ea65c149-edda-4b52-b09e-cc2b70dc1f3d'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed'),
  ('1ef2317c-f4b1-4b86-9f1e-b62140c6ebb6'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed'),
  ('8f0384ab-ac57-46be-8e77-1acdec8ffe90'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed'),
  ('5b3a4bc0-b53b-4467-ab2f-310fd587ce37'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed'),
  ('5ad402db-88dc-461a-9957-e45b84216bdc'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed'),
  ('0b1033bf-3f2f-411c-9c22-a2254e6f6f26'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed'),
  ('8a083d30-2d2d-4955-88c2-4b8905182f15'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed'),
  ('b42c882e-5629-4a32-858c-88b65086aee9'::uuid, '2026-12-16T07:26:20.533378+00:00'::timestamptz, 'audience_boundary_app_customer_mixed');

-- In-transaction pre-mutation asserts
do $assert$
declare
  v_reviewed int;
  v_quarantine int;
  v_reviewed_match int;
  v_quarantine_match int;
  v_overlap int;
begin
  select count(*) into v_reviewed from public._aipify_kc_live_publish_public_aipify_v1_reviewed;
  select count(*) into v_quarantine from public._aipify_kc_live_publish_public_aipify_v1_quarantine;

  if v_reviewed <> 662 then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: expected 662 reviewed publish candidates, found %', v_reviewed;
  end if;
  if v_quarantine <> 12 then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: expected 12 quarantined, found %', v_quarantine;
  end if;

  select count(*) into v_overlap
  from public._aipify_kc_live_publish_public_aipify_v1_reviewed r
  join public._aipify_kc_live_publish_public_aipify_v1_quarantine q on q.id = r.id;
  if v_overlap <> 0 then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: reviewed/quarantine overlap=%', v_overlap;
  end if;

  select count(*) into v_reviewed_match
  from public._aipify_kc_live_publish_public_aipify_v1_reviewed r
  join public.knowledge_evolution_articles a on a.id = r.id
  where a.updated_at = r.expected_updated_at
    and a.ownership_scope = 'aipify_internal'
    and 'public_aipify' = any(coalesce(a.audiences, '{}'::text[]))
    and a.audience_classification_status = 'classified'
    and a.workflow_status in ('draft', 'review_required', 'approved')
    and (
      'faq_display' = any(coalesce(a.visibility_purposes, '{}'::text[]))
      or 'kompis_retrieval' = any(coalesce(a.visibility_purposes, '{}'::text[]))
    );

  if v_reviewed_match <> 662 then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: reviewed id/version match=% (expected 662); refusing mutation', v_reviewed_match;
  end if;

  select count(*) into v_quarantine_match
  from public._aipify_kc_live_publish_public_aipify_v1_quarantine q
  join public.knowledge_evolution_articles a on a.id = q.id
  where a.updated_at = q.expected_updated_at;

  if v_quarantine_match <> 12 then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: quarantine id/version match=% (expected 12); refusing mutation', v_quarantine_match;
  end if;
end
$assert$;

-- Backup exact sealed universe (662 + 12) before mutation
insert into public._aipify_kc_live_publish_public_aipify_v1_backup (
  id, workflow_status, published_at, audience_classification_status,
  visibility_purposes, audiences, locale, prior_updated_at
)
select
  a.id,
  a.workflow_status,
  a.published_at,
  a.audience_classification_status,
  coalesce(a.visibility_purposes, '{}'::text[]),
  coalesce(a.audiences, '{}'::text[]),
  a.locale,
  a.updated_at
from public.knowledge_evolution_articles a
where a.id in (
  select id from public._aipify_kc_live_publish_public_aipify_v1_reviewed
  union all
  select id from public._aipify_kc_live_publish_public_aipify_v1_quarantine
);

do $backup$
declare
  v_backup int;
begin
  select count(*) into v_backup from public._aipify_kc_live_publish_public_aipify_v1_backup;
  if v_backup <> 674 then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: backup_rows=% (expected 674)', v_backup;
  end if;
end
$backup$;

update public._aipify_kc_live_publish_public_aipify_v1_quarantine q
set slug = a.slug
from public.knowledge_evolution_articles a
where a.id = q.id;

-- Quarantine mutations (version-matched)
update public.knowledge_evolution_articles a
set
  workflow_status = 'review_required',
  updated_at = now()
from public._aipify_kc_live_publish_public_aipify_v1_quarantine q
where a.id = q.id
  and a.updated_at = q.expected_updated_at;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  q.id,
  'article_updated',
  'Quarantined from public_aipify live publish pending ownership/audience fix.',
  jsonb_build_object(
    'quarantine_reason', q.quarantine_reason,
    'slug', q.slug,
    'expected_updated_at', q.expected_updated_at,
    'pack', 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1',
    'heal', 'live_publish_public_aipify_v1_quarantine',
    'prior_workflow', b.workflow_status
  ),
  now()
from public._aipify_kc_live_publish_public_aipify_v1_quarantine q
join public._aipify_kc_live_publish_public_aipify_v1_backup b on b.id = q.id;

-- Publish exact reviewed set (version-matched)
update public.knowledge_evolution_articles a
set
  workflow_status = 'published',
  published_at = coalesce(a.published_at, now()),
  updated_at = now()
from public._aipify_kc_live_publish_public_aipify_v1_reviewed r
where a.id = r.id
  and a.updated_at = r.expected_updated_at;

do $post$
declare
  v_published int;
  v_quarantined int;
begin
  select count(*) into v_published
  from public.knowledge_evolution_articles a
  join public._aipify_kc_live_publish_public_aipify_v1_reviewed r on r.id = a.id
  where a.workflow_status = 'published';

  select count(*) into v_quarantined
  from public.knowledge_evolution_articles a
  join public._aipify_kc_live_publish_public_aipify_v1_quarantine q on q.id = a.id
  where a.workflow_status = 'review_required';

  if v_published <> 662 then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: post-publish reviewed published=% (expected 662)', v_published;
  end if;
  if v_quarantined <> 12 then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1: post-quarantine review_required=% (expected 12)', v_quarantined;
  end if;
end
$post$;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  r.id,
  'publication_completed',
  'Controlled live publication for public_aipify audience (P0 exact reviewed set).',
  jsonb_build_object(
    'prior_workflow', b.workflow_status,
    'next_workflow', 'published',
    'expected_updated_at', r.expected_updated_at,
    'pack', 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1',
    'heal', 'live_publish_public_aipify_v1',
    'reviewed_set', true
  ),
  now()
from public._aipify_kc_live_publish_public_aipify_v1_reviewed r
join public._aipify_kc_live_publish_public_aipify_v1_backup b on b.id = r.id;

commit;
