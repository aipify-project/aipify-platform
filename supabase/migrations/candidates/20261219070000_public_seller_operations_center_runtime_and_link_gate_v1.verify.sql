select
  to_regprocedure('public._gpo456_access()') is not null as gpo456_access,
  to_regprocedure('public._gpo456_seed(uuid)') is not null as gpo456_seed,
  position('certified' in pg_get_functiondef('public.resolve_growth_partner_public_link(text)'::regprocedure)) > 0 as resolve_requires_certified;
