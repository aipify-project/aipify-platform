# AIPIFY_KOMPIS_DESIGN_PACK_PROTECTED_RUNTIME_MASTER_V6 — YES pack

**Status:** CODE_READY · **not applied** · Agent 2 scope only  
**Feature owner:** CUSTOMER APP (presentation) · Core SQL · Agent 1 (catalog price/checkout)

Ordinary APP code may merge without this pack. SQL, publish activation, visitor bind, Stripe price, and protected-chain edits require exact owner YES per item.

---

## Order (Staging → Production)

### 1) Appearance published snapshot schema

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql` |
| SHA256 | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| Staging | `auedugihkduoaikfusqe` |
| Production | `qbcqoixhrvhnuwphefvw` |
| Depends | Appearance draft settings schema + grants already LIVE |
| Effect | published table + publish RPC + public get RPC (EXECUTE revoked until grants) |
| Rollback | DROP get · DROP publish · DROP TABLE |

### 2) Appearance published snapshot grants

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql` |
| SHA256 | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |
| Effect | RLS · publish EXECUTE authenticated · public get EXECUTE anon+authenticated |
| Rollback | REVOKE EXECUTE |

### 3) Publish activation (env only — after grants PASS)

Exact env pair per environment (never reuse Staging value on Production):

- Staging: `AIPIFY_CORE_ENV=staging` · `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging`
- Production: `AIPIFY_CORE_ENV=production` · `WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=production` · `VERCEL_ENV=production`
- Then flip `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE` only via separate named YES (code constant today = `false`)

### 4) Visitor public-chain bind (named freeze YES)

Named approval: **Website Kompis Public Chain**  
Packet: `docs/platform/AIPIFY_APPEARANCE_VISITOR_BIND_FREEZE_YES_PACKET_V9.md`  
Minimum diff only · exact file/hash · regression suite · no rebaseline of unrelated protected files.

### 5) Design Pack commercial (Agent 1)

| | |
| --- | --- |
| Product key | `design_pack` |
| Capability | `kompis_design_studio` |
| Surfaces | Kompis Web + Kompis Bedrift |
| Price | **249 NOK/mnd eks MVA is NOT approved** — do not seed Stripe or hardcode |
| Purchase CTA | Only when `COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed` flips (Agent 1) |
| Manual license | Forbidden |

### 6) V5 Bedrift remainder (retained — do not overwrite)

See `docs/platform/AIPIFY_KOMPIS_BEDRIFT_OPERATIONAL_ACTIVATION_MASTER_V5_YES_PACK.md`  
Team status · restore · invite transport · Staging fixture — separate YES; Staging Core identity drift may still block apply.

---

## Explicitly out of scope / OFF

- Invite email · system email transport
- Checkout / Stripe live writes
- Provision / presence producers
- Protected runtime file edits without named Public Chain YES
- Production testwrites / destructive ops
- Arbitrary CSS/HTML/JS or remote URL injection in Design Studio

---

## Copy-paste Staging schema YES

> Staging YES: apply `website_kompis_appearance_published_snapshot_v1.sql` SHA256 `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` to `auedugihkduoaikfusqe` only. No grants. No Production. No freeze. No Design Pack Stripe price.

## Copy-paste Staging grants YES

> Staging YES: apply `website_kompis_appearance_published_snapshot_grants_v1.sql` SHA256 `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` to `auedugihkduoaikfusqe` only after schema PASS. No Production. No publish-live flip. No freeze.

## Copy-paste Production schema YES

> Production YES: apply `website_kompis_appearance_published_snapshot_v1.sql` SHA256 `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` to `qbcqoixhrvhnuwphefvw` only after Staging schema+grants PASS and Staging smoke green. No grants yet. No freeze. No Design Pack Stripe price.

## Copy-paste Production grants YES

> Production YES: apply `website_kompis_appearance_published_snapshot_grants_v1.sql` SHA256 `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` to `qbcqoixhrvhnuwphefvw` only after Production schema PASS. Separate YES required to flip `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE` and visitor bind.
