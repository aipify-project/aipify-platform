# AIPIFY_CORE_PRODUCT_CONFIGURATION_ACTIVATION_MASTER_V6

**Overall:** Activation scaffolding **LIVE** (APP code) · Appearance/provision/media/presence writers **BLOCKED** (fail-closed) · E2E **BLOCKED** · Not **COMPLETE**

| | |
| --- | --- |
| Branch | `agent/core-product-configuration-activation-master-v6-20261128` |
| PR | [#545](https://github.com/aipify-project/aipify-platform/pull/545) **MERGED** · merge `7718ac5a8` |
| #545 Production | **LIVE** — `app.aipify.ai` → `dpl_HH4Fn4nWab1XfJxC1QuarKkJCTu6` READY · commit `7718ac5a8` |
| Public-chain freeze | untouched |
| SQL apply / Stripe / provision / media / presence activation | **none** |

---

## Phase A–I

| Phase | Status | Delivery |
| --- | --- | --- |
| A Activation package | **LIVE** (docs) | Exact paths + full SHA for appearance schema/grants, presence, media; Staging YES text |
| B Appearance | **LIVE** (fail-closed adapter) / writer **BLOCKED** | Gate + server read/write + API 503 + local preview schema |
| C APP→Core→runtime | **LIVE** (contract) | Contract doc; preview `bindsPublicWidgetRuntime=false`; freeze documented, not edited |
| D Provision | **BLOCKED** | Gate remains false; Agent 1 entitlement coordination in package |
| E Product Center | **LIVE** (reads) / upload **BLOCKED** | #525/#530/#531 preserved; Production upload closed |
| F Web/Bedrift ops | **LIVE** (#538/#540) | Domains/connection/knowledge/usage/support reused; no invented quota |
| G Presence | **LIVE** (mount gated off) / activation **BLOCKED** | `AppLivePresenceProducer` in APP layout; `MOUNT_LIVE=false` |
| H Commercial/Support | **LIVE** (reads) | `purchaseCtaAllowed=false`; Support links Agent 3 |
| I QA | **LIVE** (local tests) / E2E **BLOCKED** | Unit/contract tests; no signed-in session |

---

## New vs reused

**New:** activation gate/server/preview · appearance API · grants SQL candidate · APP presence producer (gated) · activation package + runtime contract docs · V6 tests  

**Reused:** Connection install chrome · usage quota · commercial Agent 1 DTOs · Agent 4 heartbeat helper/API · media upload gate · #538/#540 hubs  

---

## Combined YES (do not execute here)

1. Staging appearance schema SHA `6a95f4dc9f1dcd3aaf12146da914de9034a576521c16a3fc44020b7ec614f696`  
2. Staging grants SHA `e9670e813b5040cec48b5c1402cbf3a97da96d52a875eeeca2c115d757d8c934` + APP writer gate  
3. Production appearance apply + activation (separate)  
4. Presence SQL/mount YES (coordinate Agent 4)  
5. Provision live YES (Agent 1 entitlement)  
6. Production media upload YES  
7. Stripe checkout YES (Agent 1)  
8. Signed-in E2E  

Full packet: `docs/platform/AIPIFY_CORE_PRODUCT_CONFIGURATION_ACTIVATION_PACKAGE_V6.md`
