-- ROLLBACK / RECOVERY — corrected_v2
-- NONDESTRUCTIVE. Does NOT delete entitlement/audit/history rows.
--
-- D) product_chk must NOT shrink while ANY expanded-key rows exist
--    (active, revoked, OR expired). Shrinking would violate retained history.
--
-- Behaviour:
--   1) If any expanded-key rows exist (any status) → leave product_chk expanded;
--      only restore module_key mapper is optional and skipped to avoid breaking
--      reads of historical expanded-key rows via helper.
--   2) If zero expanded-key rows exist → may restore three-key product_chk.
--   3) Writers remain (v2 bodies). Full writer rollback requires separate YES
--      naming a known-good candidate.
--
-- Prefer leaving expanded CHK permanently once any expanded grants occurred.

begin;

do $guard$
declare
  v_expanded int := 0;
begin
  select count(*) into v_expanded
  from public.admin_commercial_product_entitlements e
  where e.product_key in (
    'faq_space_pack',
    'product_space_pack',
    'aipify_storage',
    'aipify_booking',
    'aipify_rental',
    'kompis_bedrift_extra_employee'
  );

  if v_expanded > 0 then
    raise notice 'rollback_v2_chk_unchanged_expanded_history:%', v_expanded;
    -- Intentionally do not alter product_chk
  else
    alter table public.admin_commercial_product_entitlements
      drop constraint if exists admin_commercial_product_entitlements_product_chk;

    alter table public.admin_commercial_product_entitlements
      add constraint admin_commercial_product_entitlements_product_chk
      check (
        product_key = any (
          array['kompis_web', 'website_kompis', 'kompis_bedrift']::text[]
        )
      );
  end if;
end;
$guard$;

select jsonb_build_object(
  'ok', true,
  'rollback', 'corrected_v2_nondestructive',
  'product_chk_shrunk_only_if_no_expanded_history', true,
  'data_deleted', false,
  'writers_unchanged', true
) as rollback_result;

commit;
