-- PREPARED_ONLY — Production Core qbcqoixhrvhnuwphefvw ONLY
-- ROLLBACK for production_p0_canonical_register_seed_v1.sql
-- Nondestructive: does NOT delete product rows, licenses, agreements, or commission data.
-- Clears only media paths this seed may have set when previously null — left as no-op safe.
-- Channel flags are not forced closed (collective publish has its own rollback).

select 'PREPARED_ONLY_production_p0_canonical_register_seed_v1_rollback_noop' as rollback_status;
