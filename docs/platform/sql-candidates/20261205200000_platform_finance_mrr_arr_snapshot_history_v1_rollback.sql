-- ROLLBACK candidate — MRR/ARR snapshot history V1
-- SQL_APPLY=NO · AUTOMATIC_ROLLBACK=NO
-- Separate owner YES required. No objects created by the refuse stub.

begin;

-- No-op while forward candidate only raises refuse exception and creates nothing.

select 'mrr_arr_snapshot_history_rollback_noop'::text as status;

commit;
