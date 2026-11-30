# AIPIFY_AGENT_2_DESIGN_PACK_OPERATIONAL_COMPLETION — YES pack

**Status:** APPROVAL_READY · **Agent 2 applied nothing gated in this job**  
**Staging:** `auedugihkduoaikfusqe` · **Production:** `qbcqoixhrvhnuwphefvw`  
**Ordinary APP code** in the companion PR may merge without this pack.  
Apply only named items below. No Production data copy. No public-chain edits without separate named freeze YES.

---

## 0) Already in place (do not redo)

| Item | Evidence |
| --- | --- |
| Appearance draft schema + get/upsert | Staging + Production present |
| Settings SQL SHA `6a95f4dc…` / grants `e9670e81…` | Applied historically — do not replay |
| Kill-switch `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE` | Must remain `false` |
| Publish constant `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE` | `false` until §3+§4 |
| #707 APP identity/entitlement hotfix | On `main` (`ef675a6d6`) — preserve |
| Design Studio / Appearance APP UI | Existing + this PR UX completion |

---

## 1) Owner price (Agent 1) — BLOCKING for purchase

| | |
| --- | --- |
| Open YES | `YES_DESIGN_PACK_OWNER_PRICE` |
| Forbidden until YES | Stripe price create · UI hardcode · seed 249 NOK · purchase CTA |
| After YES | Agent 1 binds catalog amount + Stripe + entitlement DTO `design_pack` |

**Copy-paste YES:**  
> YES_DESIGN_PACK_OWNER_PRICE: approve amount \<AMOUNT\> \<currency\> \<interval\> for product key `design_pack` only. Agent 1 owns Stripe bind and entitlement projection. Agent 2 must not invent price. purchaseCtaAllowed remains false until Agent 1 flips commercial runtime after bind smoke.

---

## 2) Site scope (owner) — BLOCKING before purchase activation

| | |
| --- | --- |
| Open YES | `YES_DESIGN_PACK_SITE_SCOPE` |
| Options | `workspace_all_sites` · `per_site_license` |
| Current draft storage | Organization workspace settings (site selector is UX context only) |
| Note | Choosing `per_site_license` requires a separate storage/RPC plan — do not activate purchase on per-site until that plan ships |

**Copy-paste YES (pick one):**  
> YES_DESIGN_PACK_SITE_SCOPE: `workspace_all_sites` — Design Pack entitlement covers all authorized sites in the organization workspace.  
> — or —  
> YES_DESIGN_PACK_SITE_SCOPE: `per_site_license` — Design Pack is per installation/site; Agent 1 + Agent 2 must ship per-site entitlement before purchase CTA.

---

## 3) Published snapshot SQL (Staging first)

Verified 2026-11-30: snapshot table/RPC **absent** on Staging and Production.

| Order | File | SHA256 |
| --- | --- | --- |
| 3.1 | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| 3.2 | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |

**Copy-paste YES (Staging):**  
> Staging YES: apply snapshot SQL 3.1→3.2 exact SHA256 to `auedugihkduoaikfusqe` only. No Production. No publish-live flip. No Public Chain bind.

**Copy-paste YES (Production after Staging green):**  
> Production YES: apply snapshot SQL 3.1→3.2 exact SHA256 to `qbcqoixhrvhnuwphefvw` only after Staging smoke. No publish-live. No Public Chain bind.

---

## 4) Publish activation (code constant)

Flip `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE` only via separate named PR after §3 grants PASS + authenticated publish smoke.

**Copy-paste YES:**  
> YES_APPEARANCE_PUBLISH_LIVE: allow PR that sets `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE=true` after snapshot SQL green on target env. No Public Chain bind in the same YES.

---

## 5) Visitor Public Chain presentation bind (separate freeze)

Named approval must say **Website Kompis Public Chain** and name exact presentation-only files/diff/hash.  
Default fallback + compatibility with existing installs required. No answer-engine/loader changes.

**Copy-paste YES:**  
> Website Kompis Public Chain YES: authorize only the named appearance presentation bind candidate \<paths+SHA256\> after §3+§4. Preserve known freeze drift=3; do not rebaseline. No answer/retrieval/lifecycle edits.

---

## 6) Named-org admin test grant (Agent 1) — optional bounded proof

Separate from price publication. No fake revenue or invoice.

**Copy-paste YES:**  
> YES_DESIGN_PACK_ADMIN_TEST_GRANT: Agent 1 may grant `design_pack` entitlement to named org \<ORG_ID\> for APP premium theme verification only. No Stripe charge. No invoice. Revocable.

---

## 7) Writer activation env (if Staging draft save still closed)

Production writer activation may already be set historically — do not re-set blindly.  
Staging/Preview may still need:

| Keys | `AIPIFY_CORE_ENV=staging` · `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging` |
| Never | Global kill-switch true · reuse production activation on Staging |

**Copy-paste YES:**  
> Staging YES: set Appearance writer activation env on isolated Staging/Preview APP runtime only. No Production env change. No publish-live.

---

## Order summary

1. `YES_DESIGN_PACK_SITE_SCOPE`  
2. `YES_DESIGN_PACK_OWNER_PRICE` (+ Agent 1 bind)  
3. Snapshot SQL Staging → Production  
4. `YES_APPEARANCE_PUBLISH_LIVE`  
5. Website Kompis Public Chain presentation bind  
6. Optional admin test grant for E2E  
7. Owner authenticated click-through: purchase/grant → Design Studio → Appearance save/reload → publish → public site

Until 1–5 (and E2E) pass: **COMPLETE remains no**.
