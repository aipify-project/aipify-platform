# Samlet SQL YES-pakke — Seller Communication Operational Complete V2

**Status:** forberedt — **ingen apply** uten separat eier-YES.  
**Agent 3** · PR #573 · HEAD `d7551566f3b695bed98a2573ad30c5993e233866`  
**Staging:** `auedugihkduoaikfusqe` · **Production:** `qbcqoixhrvhnuwphefvw`

Aktiveringsgrenser beholdes: ingen e-post, ingen Stripe, ingen DNS, ingen Website Kompis freeze, ingen Support Notify V3-reapply, ingen nye testbrukere, ingen manuell selgeraktivering, ingen Production massekringkasting.

---

## SHA-256 (full, verifisert lokalt)

| # | Fil | SHA-256 |
|---|---|---|
| 1 | `supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql` | `360adfabb9028078cc9744828437042c4a1914198a95f5c5e14a6d85e54d793c` |
| 2 | `docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql` | `a6862ce92425a8e7d2822b788b12941d172fe97647d1360df669e49e30803cea` |
| 3 | `docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql` | `7d596d72bcb82d0932ab89e9d198e04a83257e8d6b22351e58047227aadfbd0e` |
| 4 | `docs/platform/sql-candidates/global_announcement_audience_both_v1.sql` | `9a33ee148d9f642af86f640ee1912482eeaee1ea36d1064ccfaf7fc5c8bbc606` |

Recompute før apply: `shasum -a 256 <fil>`.

---

## Apply-rekkefølge og miljø

### A) Staging-only — Phase 272 GACC (blokkerer Staging Announcement Center)

| | |
|---|---|
| **Fil** | `supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql` |
| **Miljø** | **Kun Staging** `auedugihkduoaikfusqe` |
| **Production** | Allerede installert — **ikke reapply** |
| **Preflight** | `select to_regclass('public.global_announcements');` → NULL på Staging |
| **Avhengigheter** | Eksisterende platform-admin helpers (`is_platform_admin`, tenant helpers i migrasjonen) |
| **Grants** | Per migrasjon: security definer RPCs; table revoke/grant som i filen |
| **Post** | `get_global_announcement_center` som platform admin; UI forlater loading |

### B) Folder state (Archive / soft-delete / restore)

| | |
|---|---|
| **Fil** | `docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql` |
| **Miljø** | Staging først → Production etter Staging grønn |
| **Oppretter** | `public.csp_partner_message_user_state` · `csp_set_partner_message_folder(uuid[], text)` · `csp_restore_partner_message_folder(uuid[], text)` |
| **Avhengigheter** | `csp_partner_messages`, `_csp_messages_partner_for_auth(uuid)`, `_csp_messages_portal_status_ok(text)`, `is_platform_admin()` |
| **RLS** | `ENABLE` + `FORCE ROW LEVEL SECURITY` |
| **Table grants** | `REVOKE ALL … FROM public, anon, authenticated` (ingen direkte tabelltilgang) |
| **Function grants** | `REVOKE ALL` fra `public, anon`; `GRANT EXECUTE` til `authenticated` |
| **Hard delete** | Forbudt — aldri `DELETE FROM csp_partner_messages` |
| **Rollback** | Dropp folder-funksjoner; dropp `csp_partner_message_user_state` (meldingsrader urørt) |

### C) Unread-count RPC (rød badge)

| | |
|---|---|
| **Fil** | `docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql` |
| **Miljø** | Staging først → Production etter Staging grønn |
| **Oppretter** | `public.csp_partner_message_unread_count()` |
| **Avhengigheter** | Samme CSP message helpers **+** `csp_partner_message_user_state` fra steg B (ekskluderer archive/trash) |
| **Function grants** | `REVOKE ALL` fra `public, anon`; `GRANT EXECUTE` til `authenticated` |
| **Klient** | `GET /api/certified-sales-partner/messages/unread-count` + topbar (fail-closed; unavailable ≠ 0) |
| **Rollback** | `DROP FUNCTION public.csp_partner_message_unread_count()` |

### D) Valgfri separat YES — Begge / Both

| | |
|---|---|
| **Fil** | `docs/platform/sql-candidates/global_announcement_audience_both_v1.sql` |
| **Miljø** | Kun etter Phase 272 på målmiljø; egen YES |
| **Endrer** | `global_announcements_audience_check` → legger til `sellers_and_app_customers` |
| **Avhengigheter** | `public.global_announcements` (Phase 272) |
| **Grants** | Ingen nye EXECUTE — kun CHECK-constraint |
| **UI til YES** | Both forblir utilgjengelig; ingen dobbel uautorisert publisering |

---

## Planlagt funksjonell Staging-verifikasjon (etter YES + apply)

Bruk **kun eksisterende autoriserte Staging-sesjoner**. Ingen nye testbrukere. Ingen manuell CSP-aktivering.

1. **GACC:** Platform admin → `/platform/communications/announcement-center` laster (ikke stuck loading); forbidden/not_provisioned håndteres ærlig.  
2. **Mottakere:** Forhåndsvis Sellers (`growth_partners`) og APP-kunder (`all_customers`); Both fortsatt sperret uten steg D. Ingen e-post. Ingen Production-send.  
3. **DM:** Eksisterende aktiv partner — admin→partner melding persist; partner inbox; mark-read; partner reply; admin ser tråd.  
4. **Rød badge:** Ulest → topbar viser antall via count-RPC (ikke full-list); åpne/lest → antall synker; 0 → ingen rød badge. Unavailable uten RPC ≠ 0.  
5. **Mapper:** Arkiv/papirkurv/gjenopprett per bruker; motpartens historikk beholdes; ingen hard delete.  
6. **Negativ:** anon / non-partner / suspended / cross-partner folder → denial.  
7. **Cross-tenant/IDOR:** partner A ser ikke partner B.

Production folder+unread først etter Staging grønn + egen YES. Production Phase 272: ikke reapply.

---

## Explicit out of scope uten ny YES

SQL apply · grants utenom filene over · seeds · secrets · nye selgerkontoer · manuell lisens/aktivering · Production massekringkasting · e-post · Support Notify V3 · Website Kompis freeze · Stripe · DNS · hard delete av meldinger
