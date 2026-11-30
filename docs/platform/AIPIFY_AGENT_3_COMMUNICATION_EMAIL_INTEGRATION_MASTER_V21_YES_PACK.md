# AIPIFY AGENT 3 — V21 YES PACK (exact owner tokens)

**Environment:** Production Aipify Core `qbcqoixhrvhnuwphefvw` · App aliases aipify.ai / app.aipify.ai  
**Code HEAD (this pack):** `643f54dbdd65e1ccb5ee3161cf34d6156d2b6576`  
**PR:** #691  
**Rule:** Each token is independent. This master file is **not** authorization. Prior YES does not transfer.

---

## TOKEN 1 — Do not reapply VoC SQL (already LIVE)

- **State:** `admin_reply_*` columns on `voc_feedback_submissions` + `reply_customer` in `record_voc_feedback_action` verified 2026-11-30
- **Candidates (reference only):**  
  - A `3107403072bb247da33a00ba486acae62e9dbeec63b7536657597ea5134255a2`  
  - B `b2a09b5db2d98b3c707f58db72eb3ec4cd36f0ce268a0ad7d1c5533141139765`
- **Owner action:** none for SQL; E2E reply test still needs browser session
- **Reply exactly:** `SKIP_V21_VOC_SQL_ALREADY_LIVE`

---

## TOKEN 2 — Shared system email transport activation

- **Current:** `SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED=false` · outbox suppress
- **Impact:** Enables Core outbox → Resend for inventoried system events only after sender verified
- **Prerequisites:** verified domain/sender; webhook secret present; no mass send
- **Rollback:** set transport flag false; drain/suppress queue
- **Reply exactly:** `YES_V21_SYSTEM_EMAIL_TRANSPORT`

---

## TOKEN 3 — Verified sender / provider config

- **Scope:** Resend domain SPF/DKIM/DMARC evidence + reply-to routing; no DNS change without this token
- **Impact:** Operational send readiness documentation + any approved DNS/provider change
- **Reply exactly:** `YES_V21_VERIFIED_SENDER_PROVIDER`

---

## TOKEN 4 — Bounded test recipient(s)

- **Scope:** One or more owner-approved addresses for single test sends (footer + locale + track click)
- **Impact:** Authorized test delivery rows; cleanup separately if needed
- **Must include:** exact address list in the YES reply
- **Reply exactly:** `YES_V21_BOUNDED_TEST_RECIPIENTS` + addresses

---

## TOKEN 5 — Marketing footer CTA policy

- **Scope:** When recruitment CTA may appear on merchant/program/system mail; tenant permission rules
- **Default until YES:** CTA off for transactional/support/auth; on only when caller passes `marketingEligible=true`
- **Reply exactly:** `YES_V21_MARKETING_FOOTER_POLICY`

---

## TOKEN 6 — Newsletter audience + template + schedule

- **Proposed:** 1st & 15th 10:00 Europe/Oslo; APP customers + Growth Partners; sellers excluded by default
- **Gates today:** `AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED=false` · `TRANSPORT=false` · `AUDIENCE=false`
- **Impact:** Activates recurrence + eligibility resolver; still no silent mass send on deploy
- **Reply exactly:** `YES_V21_NEWSLETTER_AUDIENCE_TEMPLATE_SCHEDULE`

---

## TOKEN 7 — Newsletter bounded test / dry-run

- **Scope:** Preview + optional single test send + schedule dry-run without completing audience
- **Prerequisites:** Tokens 2–4 and 6 as applicable
- **Reply exactly:** `YES_V21_NEWSLETTER_TEST_DRY_RUN`

---

## TOKEN 8 — Email track analytics persistence (optional)

- **Current:** `/r/email-salepartner` redirects only; no production write tests
- **Impact:** Aggregate raw request vs qualified visit counters in Core attribution taxonomy
- **Reply exactly:** `YES_V21_EMAIL_SALEPARTNER_TRACK_PERSISTENCE`

---

## TOKEN 9 — Authorized production message / VoC E2E writes

- **Scope:** Real support/VoC/platform/partner/seller message tests with persistence + cleanup plan
- **Never:** invent users, bypass auth, send to all customers
- **Reply exactly:** `YES_V21_PRODUCTION_MESSAGE_E2E` + case list

---

## Preflight (any activation token)

1. Confirm #691 merged and both Production aliases READY  
2. Confirm transport still fail-closed until Token 2  
3. Confirm VoC SQL not reapplied  
4. Confirm Website Kompis public chain untouched  

## Rollback / recovery

- Transport: flip allow flags false; suppress outbox  
- Newsletter: pause/cancel occurrence; `scheduleActivated` false  
- Track route: revert route files; destination remain allowlisted  

---
END OF YES PACK.
