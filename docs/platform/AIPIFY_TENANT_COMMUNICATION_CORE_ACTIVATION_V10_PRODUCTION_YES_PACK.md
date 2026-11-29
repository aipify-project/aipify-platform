# TCM Production YES pack — Agent 3 V10

Do **not** apply until owner pastes the tokens below. Staging already holds V8+V9. Production Core (`qbcqoixhrvhnuwphefvw`) still has **0** TCM tables and **0** TCM functions.

Attachments scan candidate is **not** in this pack.

## 1 — Production SQL (order locked)

Token: `YES_TENANT_COMMERCIAL_DIRECT_MESSAGES_V8`  
ENV=production PROJECT_REF=`qbcqoixhrvhnuwphefvw`  
FILE=`docs/sql-candidates/20261129_tenant_commercial_direct_messages_v8.sql`  
SHA256=`875e35a41a9cf85d98e5ba804beb6d3135a6fa9685d7c7c599c1b29290c83dd3`

Then, only after Production V8 postflight PASS:

Token: `YES_TENANT_COMMERCIAL_DIRECT_MESSAGES_V9_LICENSE_ACTOR`  
ENV=production PROJECT_REF=`qbcqoixhrvhnuwphefvw`  
FILE=`docs/sql-candidates/20261129_tenant_commercial_direct_messages_v9_license_actor_bind.sql`  
SHA256=`8f10ea0a7edd875b237332bb7b3f96110486f7be25b510b83545d8d5ad292747`

## 2 — Writer (separate, after Production postflight)

Token: `YES_TENANT_SELLER_MESSAGES_CORE_APPLIED`  
Flip `TENANT_SELLER_MESSAGES_CORE_APPLIED` in `lib/tenant-seller-messages/contract.ts` from `false` to `true` only after:

- both SQL files applied on Production
- FORCE RLS, grants, signatures match Staging postflight
- both Production aliases READY on a commit that contains the writer change

## Out of scope (need their own YES)

- Attachments: `docs/sql-candidates/20261129_communication_attachments_storage_scan_v8.sql` SHA256=`65bacde976f28869231760a63c189dc48751a665b6cbbd67b52a260b818acb58` — **not approved**
- New private bucket `tcm-message-attachments`
- Any malware scanner install (ClamAV / GuardDuty / R2)
- Email / mass-send
- DROP of TCM tables or functions
- Seed of licenses or tenant_commercial programs
