# AIPIFY_KOMPIS_DESIGN_PACK_OPERATIONAL_CONTINUATION — Unified YES pack

**Status:** APPROVAL_READY · **no apply by Agent 2 in this job**  
**Staging:** `auedugihkduoaikfusqe` · **Production:** `qbcqoixhrvhnuwphefvw`  
**Feature owner:** CUSTOMER APP / Core SQL · Agent 1 commerce · Agent 4 email

Ordinary APP code may merge without this pack. Apply only named items in order. No Production data copy. No public-chain edits without separate named freeze YES.

---

## 0) Already LIVE (do not reapply)

| Item | Evidence |
| --- | --- |
| Design Pack APP UI (#586) | Merged `4e9623d16` · Production deploys success on `aipify-platform` + `aipify-platform-iz5z` |
| Appearance draft schema+grants | Staging + Production (`get/upsert_website_kompis_appearance_settings`) |
| Production Appearance writer env | `AIPIFY_CORE_ENV=production` + `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=production` on `aipify-platform` |
| Kill-switch | `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE=false` (must stay false) |
| Publish constant | `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE=false` until item 4+5 |

---

## 1) Staging Core Identity/Team baseline (BLOCKING — must precede V5 candidates)

Read-only parity 2026-11-29: Staging missing Team/Invite/Meetings Core that Production has.

| Order | Authoritative migration (repo) | SHA256 | Brings |
| --- | --- | --- | --- |
| 1.1 | `supabase/migrations/20260610250000_customer_workspace_automation.sql` | `a1defbe2e6aecb4b139ede6f1a392fe30a46127c751ae66d368bafd2595e8b85` | `team_invitations` (+ related workspace automation) |
| 1.2 | `supabase/migrations/20260707000000_identity_permissions_engine_phase_a2.sql` | `be4b2a9d86980cc0651ccbcc1e5703e3a0210024c4dc8befec9a207d6d62771c` | `suspend_organization_user` · `update_organization_user_role` · invite stubs |
| 1.3 | `supabase/migrations/20261933200000_app_foundation_canonical_tenant_scope.sql` | `5ec0137c87ab8a58bf4fc124aa6fc35a23dd060dc96696c079e9d4d5ec7348c9` | `has_organization_permission(text)` |
| 1.4 | `supabase/migrations/20261936000000_app_production_experience_consistency_v1.sql` | `42151d54b1b1d5e809662601c9921e47cd7815ee68497bf3c171dc86a57b3048` | `_app_is_non_production_identity` · `get_customer_team_center` |
| 1.5 | `supabase/migrations/20261570000000_app_portal_meetings_action_outcomes_phase283.sql` | `6b288aa1315381336583833ace3d759ea46fc619c4d057a1c4035f2dfc3debb2` | meetings action outcomes |

**Preflight after 1.x:** Staging must present `get_customer_team_center`, `has_organization_permission`, `_app_is_non_production_identity`, `team_invitations`, `suspend_organization_user`, `update_organization_user_role`.

**Risk:** High — large baseline sync. Prefer Platform Core migration apply in ledger order; skip objects already present. No Production apply of baseline rewrites.

**Copy-paste YES:**  
> Staging YES: apply Identity/Team baseline migrations 1.1–1.5 (exact SHA256 above) to `auedugihkduoaikfusqe` only, ledger-safe, skip-if-exists. No Production. No Appearance publish. No freeze.

---

## 2) Staging Appearance writer env (draft save on Staging APP)

After Core draft RPCs already present:

| | |
| --- | --- |
| Env | Preview/Staging runtime for APP |
| Keys | `AIPIFY_CORE_ENV=staging` · `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging` |
| Never | Reuse `production` activation on Staging · set global kill-switch true |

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

## 4) Publish activation (code constant)

Flip `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE` only via separate named PR/YES after §3 grants PASS + smoke.

---

## 5) Visitor Public Chain bind (separate named freeze YES)

Packet: `docs/platform/AIPIFY_APPEARANCE_VISITOR_BIND_FREEZE_YES_PACKET_V9.md`  
Named approval: **Website Kompis Public Chain** · exact file/diff/hash · regression suite · no rebaseline of known 3-file drift.

---

## 6) Production follow-on (after Staging green)

| Order | Item |
| --- | --- |
| 6.1 | Apply 3.1–3.4 to `qbcqoixhrvhnuwphefvw` (same SHAs) |
| 6.2 | Publish-live YES |
| 6.3 | Public Chain bind YES |

Production draft writer env already set — do not re-set.

---

## 7) Design Pack commerce (Agent 1)

| | |
| --- | --- |
| Product key | `design_pack` |
| Capability | `kompis_design_studio` |
| Price | 249 NOK/mnd eks MVA **NOT approved** — no seed/Stripe |
| Contract | `lib/kompis-design-pack/agent1-contract.ts` |
| APP | Learn more available; purchase CTA false until Agent 1 |

---

## 8) Invite email (Agent 4)

`TEAM_INVITE_DELIVERY_CONNECTED=false` · Product of Aipify footer · no send without separate YES.

---

## Explicitly OFF

Checkout live · provision · presence producers · new test users · Production testwrites · protected runtime edits · rebaseline freeze
