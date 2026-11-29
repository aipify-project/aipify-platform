-- PREPARED_ONLY — Staging auedugihkduoaikfusqe ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- AIPIFY Stripe V6 catalog unblock — presence helper shim
--
-- WHY
--   app_commerce_published_catalog_v1.sql calls public._presence_tenant_for_auth().
--   Staging has that helper ABSENT; Production already has the real helper.
--   Staging exposes public._app_resolve_customer_tenant_for_auth() returning jsonb.
--
-- EFFECT
--   Creates public._presence_tenant_for_auth() as a thin uuid adapter for catalog authz.
--   Does NOT replace Production helper. Do NOT apply on qbcqoixhrvhnuwphefvw.
--
-- NON-EFFECTS
--   No catalog table, no prices, no Stripe, no grants beyond EXECUTE revoke defaults.
--
-- ROLLBACK
--   DROP FUNCTION IF EXISTS public._presence_tenant_for_auth();

do $$
begin
  if to_regprocedure('public._presence_tenant_for_auth()') is not null then
    raise notice 'staging_presence_shim_skip_existing';
    return;
  end if;

  execute $fn$
    create function public._presence_tenant_for_auth()
    returns uuid
    language plpgsql
    stable
    security definer
    set search_path = public
    as $body$
    declare
      v jsonb;
      v_org uuid;
    begin
      if auth.uid() is null then
        return null;
      end if;

      -- Prefer APP tenant resolver when present (Staging).
      if to_regprocedure('public._app_resolve_customer_tenant_for_auth()') is not null then
        v := public._app_resolve_customer_tenant_for_auth();
        begin
          v_org := nullif(v->>'organization_id', '')::uuid;
        exception when others then
          v_org := null;
        end;
        if v_org is not null then
          return v_org;
        end if;
        -- Authenticated user may read global published catalog before org selection.
        return auth.uid();
      end if;

      return auth.uid();
    end;
    $body$;
  $fn$;

  revoke all on function public._presence_tenant_for_auth() from public, anon, authenticated;
  -- Invoked only inside security definer catalog RPC; no direct client EXECUTE.
end;
$$;
