# AIPIFY_APP_SETTINGS_SECURITY_OPERATIONAL_MASTER_V9 — Unified YES pack

**Status:** APPROVAL_READY · **no apply by Agent 2 in this job**  
**Staging:** `auedugihkduoaikfusqe` · **Production:** `qbcqoixhrvhnuwphefvw`  
**Feature owner:** CUSTOMER APP / Core SQL · Agent 1 commerce · Agent 3 support Core · Agent 4 email/Sales Partner

Supersedes sequencing notes for V9 while preserving SHAs from  
`docs/platform/AIPIFY_APP_OPERATIONAL_COMPLETE_MASTER_V8_YES_PACK.md`  
(and Continuation pack).

Ordinary APP code (settings/security UX) may merge without this pack.  
Apply only named items in order. No Production data copy. No public-chain edits without separate named freeze YES.  
**#584 must not merge** in current form.

**Verified 2026-11-29:** all listed SHA256 digests match repo bytes (re-hashed).

---

## 0) Already LIVE (do not reapply)

| Item | Evidence |
| --- | --- |
| Design Pack APP UI (#586) | `4e9623d16` · both Production projects success |
| Appearance / Design Studio continuation (#592) | `638cab310e` · both Production projects success |
| APP operational V8 (#595) | `a739f2c3e` · `dpl_8KdrAT74…` (aipify-platform) + `dpl_Jo23Z81W…` (aipify-platform-iz5z) Production READY |
| Production Appearance writer env | `AIPIFY_CORE_ENV=production` + `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=production` on `aipify-platform` |
| Kill-switch | `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE=false` (must stay false) |
| Publish constant | `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE=false` until item 4+5 |
| Bedrift invite cancel/expiry (#577) | LIVE — do not reapply |

---

## 1) Staging Core Identity/Team baseline (BLOCKING)

| Order | Authoritative migration (repo) | SHA256 |
| --- | --- | --- |
| 1.1 | `supabase/migrations/20260610250000_customer_workspace_automation.sql` | `a1defbe2e6aecb4b139ede6f1a392fe30a46127c751ae66d368bafd2595e8b85` |
| 1.2 | `supabase/migrations/20260707000000_identity_permissions_engine_phase_a2.sql` | `be4b2a9d86980cc0651ccbcc1e5703e3a0210024c4dc8befec9a207d6d62771c` |
| 1.3 | `supabase/migrations/20261933200000_app_foundation_canonical_tenant_scope.sql` | `5ec0137c87ab8a58bf4fc124aa6fc35a23dd060dc96696c079e9d4d5ec7348c9` |
| 1.4 | `supabase/migrations/20261936000000_app_production_experience_consistency_v1.sql` | `42151d54b1b1d5e809662601c9921e47cd7815ee68497bf3c171dc86a57b3048` |
| 1.5 | `supabase/migrations/20261570000000_app_portal_meetings_action_outcomes_phase283.sql` | `6b288aa1315381336583833ace3d759ea46fc619c4d057a1c4035f2dfc3debb2` |

**Preflight after 1.x:** Staging must present `get_customer_team_center`, `has_organization_permission`, `_app_is_non_production_identity`, `team_invitations`, `suspend_organization_user`, `update_organization_user_role`.

**Transitive deps / notes:** apply ledger-safe, skip-if-exists. Do not reapply objects already present. Schema only — no auth/customer data copy.

**Copy-paste YES:**  
> Staging YES: apply Identity/Team baseline migrations 1.1–1.5 (exact SHA256 above) to `auedugihkduoaikfusqe` only, ledger-safe, skip-if-exists. No Production. No Appearance publish. No freeze.

---

## 2) Staging Appearance writer env

| Env | Preview/Staging APP runtime |
| --- | --- |
| Keys | `AIPIFY_CORE_ENV=staging` · `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging` |

**Copy-paste YES:**  
> Staging YES: set `AIPIFY_CORE_ENV=staging` and `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging` on the isolated Staging/Preview APP runtime only. No Production env change. No publish-live.

---

## 3) V5 additive SQL candidates (unchanged SHAs — after §1 PASS)

| Order | File | SHA256 |
| --- | --- | --- |
| 3.1 | `docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql` | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` |
| 3.2 | `docs/platform/sql-candidates/restore_organization_user_v1.sql` | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` |
| 3.3 | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| 3.4 | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |

**Copy-paste YES (Staging batch):**  
> Staging YES: after §1 preflight green, apply 3.1→3.4 exact SHAs to `auedugihkduoaikfusqe` only. No Production. No publish-live flip. No freeze.

---

## 4) Publish activation · 5) Public Chain bind · 6) Production follow-on

Unchanged from Continuation YES pack. Separate named YES each.  
Freeze packet: `docs/platform/AIPIFY_APPEARANCE_VISITOR_BIND_FREEZE_YES_PACKET_V9.md`.  
Known freeze drift = 3 files — document only; do not rebaseline without named YES.

---

## 7) Agent 1 commerce handoffs (no Agent 2 apply)

| Product | Contract | Notes |
| --- | --- | --- |
| Design Pack | `lib/kompis-design-pack/agent1-contract.ts` | 249 NOK **not approved** · CTA false |
| Extra websites | `lib/kompis-multi-website/agent1-contract.ts` | 50% of ordinary · CTA false · no price hardcode |

---

## 8) Agent 3 / Agent 4

- Support Core / notifications: Agent 3 — APP consumes existing contracts only.
- Invite email / Product of Aipify: Agent 4 — `TEAM_INVITE_DELIVERY_CONNECTED=false` until YES.

---

## 9) Optional Core catalog hide (Stripe / Canva) — after APP filter

APP already hides `stripe` and `canva` from the customer-available catalog  
(`lib/app-portal/integrations/customer-catalog-visibility.ts`). Optional Core flag:

```sql
update public.app_portal_integration_providers
set is_available = false
where provider_key in ('stripe', 'canva');
```

**Copy-paste YES:**  
> Staging YES: set `app_portal_integration_providers.is_available = false` for `stripe` and `canva` on `auedugihkduoaikfusqe` only. Do not delete rows. Do not touch payment_provider_credentials. No Production until Staging verified.

---

## Explicitly OFF

Checkout live · provision · presence producers · new test users · Production testwrites · protected runtime edits · rebaseline freeze · merge #584 · SQL apply without named YES · install-key rotation · owner recovery-code rotation
