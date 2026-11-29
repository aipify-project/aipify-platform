# AIPIFY_GLOBAL_COMMUNICATION_SUPPORT_FINALIZATION_MASTER_V6 — SQL YES PACK

**Status: SKIP — do not apply**

No new SQL, grants, RLS, or function changes are required for V6.

Existing Production Core remains the source of truth:

- Seller communication B–F (already LIVE; Production A skip as previously installed)
- Support Notify V3 (already LIVE)
- GACC audience `sellers_and_app_customers` (already LIVE)

V5 optional candidates (identity enrichment RPC, waiting_for_aipify count split, mark-read) remain **not** included. They still need a separate named OWNER YES if desired. V6 does not reopen them.

## Containment

- No reapply
- No grants
- No Production writes
- Email / mass-send stay OFF
