# AIPIFY_AGENT_2_DESIGN_PACK_FINAL_ACTIVATION — YES pack

**Status:** ACTIVATION_READY · **Agent 2 applied no gated side effects**  
**Owner policy already fulfilled:** `YES_DESIGN_PACK_SITE_SCOPE=per_site_license` · `YES_DESIGN_PACK_OWNER_PRICE=249 NOK ex VAT one-time`  
**Staging:** `auedugihkduoaikfusqe` · **Production:** `qbcqoixhrvhnuwphefvw`

Ordinary APP code in the companion PR may merge without this pack.  
Apply only named tokens below. No Production data copy. No public-chain edits without separate named freeze YES. No financial charge without financial YES.

---

## 0) Fulfilled (do not re-approve)

| Token | Decision |
| --- | --- |
| `YES_DESIGN_PACK_SITE_SCOPE` | `per_site_license` |
| `YES_DESIGN_PACK_OWNER_PRICE` | 249 NOK ex VAT · one-time · per website · requires active Kompis/Buddy Web · all premium themes · standard themes remain free |

---

## 1) Per-site appearance SQL (REQUIRED before publish/bind)

Org-scoped publish candidate alone is **insufficient** for per-website license. Prefer this path (Staging first).

| Order | File | Full SHA256 |
| --- | --- | --- |
| 1.1 | `docs/platform/sql-candidates/website_kompis_appearance_per_site_v1.sql` | `2bc5ae5be3f52a97af70e6b8f305666d2698f4573e407a7e8abad365cc74f9c5` |
| 1.2 | `docs/platform/sql-candidates/website_kompis_appearance_per_site_grants_v1.sql` | `d10b548c392acf90bddd6606006d5961d6f8f32b388c75004bfef3e8a09963db` |

**Dependencies:** `website_kompis_appearance_settings` (already present) · `get_app_organization_context` · `installations` · `customer_domains`  
**Security:** SECURITY DEFINER · `search_path=public` · revoke all · install must match org · public get allowlisted fields only · verified domain required  
**Do not apply** legacy org-only publish as the final Design Pack path:

| Legacy (superseded for per-site policy) | SHA256 |
| --- | --- |
| `website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| `website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |

**Copy-paste YES (Staging):**  
> YES_DESIGN_PACK_APPEARANCE_PER_SITE_SQL Staging: apply `website_kompis_appearance_per_site_v1.sql` SHA256 `2bc5ae5be3f52a97af70e6b8f305666d2698f4573e407a7e8abad365cc74f9c5` then grants `d10b548c392acf90bddd6606006d5961d6f8f32b388c75004bfef3e8a09963db` to `auedugihkduoaikfusqe` only. No Production. No publish-live. No Public Chain bind. No Stripe.

**Copy-paste YES (Production after Staging green):**  
> YES_DESIGN_PACK_APPEARANCE_PER_SITE_SQL Production: apply the same two files/SHAs to `qbcqoixhrvhnuwphefvw` only after Staging smoke. No publish-live. No Public Chain bind.

---

## 2) Stripe one-time price bind (Agent 1)

| | |
| --- | --- |
| Token | `YES_DESIGN_PACK_STRIPE_BIND` |
| Amount | 24900 minor NOK ex VAT |
| Mode | `one_time` |
| Product key | `design_pack` |
| Metadata | must include `installation_id` |
| Forbidden without YES | Stripe Price create · catalog seed as purchasable · Agent 2 hardcode |

**Copy-paste YES:**  
> YES_DESIGN_PACK_STRIPE_BIND: Agent 1 may create/bind Stripe one-time price 24900 NOK minor ex VAT for `design_pack` only, metadata requires installation_id. No live customer charge yet. No purchase CTA until YES_DESIGN_PACK_CHECKOUT_LIVE. No Agent 2 Stripe API calls.

---

## 3) Checkout + entitlement live (Agent 1)

| Token | `YES_DESIGN_PACK_CHECKOUT_LIVE` |
| Requires | §1 Staging smoke · §2 Stripe bind PASS |
| Effects | Flip `purchaseCtaAllowed` path for Design Pack · payment → idempotent `entitledInstallIds` |

**Copy-paste YES:**  
> YES_DESIGN_PACK_CHECKOUT_LIVE: allow Design Pack authenticated checkout for one-time per-website purchase after Stripe bind. Entitlement must project entitledInstallIds only. Invoice/receipt must appear in APP billing history. No org-wide premium unlock. No Public Chain bind.

---

## 4) Optional admin test grant (no revenue)

**Copy-paste YES:**  
> YES_DESIGN_PACK_ADMIN_TEST_GRANT: Agent 1 may grant `design_pack` for installation \<INSTALL_ID\> on org \<ORG_ID\> for APP premium verification only. No Stripe charge. No invoice. Revocable.

---

## 5) Optional bounded financial test

**Copy-paste YES:**  
> YES_DESIGN_PACK_FINANCIAL_TEST: allow one bounded test-mode purchase for named org/install \<ORG_ID\>/\<INSTALL_ID\>. No Production live customer charge beyond that test. Preserve lifetime/paid products.

---

## 6) Publish-live code constant

After §1 grants PASS + authenticated publish smoke:

**Copy-paste YES:**  
> YES_APPEARANCE_PUBLISH_LIVE: allow PR that sets `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE=true` on target env after per-site SQL green. No Public Chain bind in the same YES.

---

## 7) Website Kompis Public Chain presentation bind

Named approval must say **Website Kompis Public Chain** and name exact presentation-only files/diff/hash. Preserve known freeze drift=3. No answer/retrieval/lifecycle edits.

**Copy-paste YES:**  
> Website Kompis Public Chain YES: authorize only the named appearance presentation bind candidate \<paths+SHA256\> after §1+§6. Default fallback required. Existing installations must keep answering. No rebaseline of freeze drift=3.

---

## 8) Agent 3 email activation

Contracts prepared: `lib/kompis-design-pack/agent3-email-contract.ts`  
Transport remains Agent 3 · deliveryAllowed=false until Agent 3 YES.

**Copy-paste YES:**  
> YES_DESIGN_PACK_AGENT3_EMAIL: Agent 3 may activate Design Pack purchase_confirmed / invoice_available / payment_failed templates for locales en/no/sv/da/pl/uk/es after checkout live. No Agent 2 send.

---

## Order summary

1. `YES_DESIGN_PACK_APPEARANCE_PER_SITE_SQL` (Staging → Production)  
2. `YES_DESIGN_PACK_STRIPE_BIND` (Agent 1)  
3. `YES_DESIGN_PACK_CHECKOUT_LIVE` (Agent 1)  
4. Optional admin grant / financial test  
5. `YES_APPEARANCE_PUBLISH_LIVE`  
6. Website Kompis Public Chain presentation bind  
7. `YES_DESIGN_PACK_AGENT3_EMAIL`  
8. Owner E2E: purchase/grant → Design Studio unlock for that site only → Appearance save/reload → publish → public site · site B isolation

Until 1–6 + E2E: **COMPLETE remains no**.
