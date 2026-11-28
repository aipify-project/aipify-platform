# Staging authenticated E2E — minimal YES pack V4

No session/seed exists in Agent 4 scope. Fixture tests are **not** browser E2E.

## Exact YES (request)

```text
YES STAGING E2E SESSION marketing-materials
Roles: 1 Platform Admin (is_platform_admin) + 1 active CSP seller (portal status OK)
Scope: Staging auedugihkduoaikfusqe + Staging-bound app URL only
Create: temporary draft materials (banner/link/file/email) + optional category
Count: ≤ 4 materials, ≤ 1 category, 0 Production writes
Cleanup: withdraw materials; leave schema; no DROP; no user deletion
No new secrets; no Stripe; no email send
```

## Test plan (when session granted)

1. Admin: create draft → (optional) signed upload → preview metadata → publish  
2. Seller: list shows published only; favorite; copy personal CSP link; signed download  
3. Admin: withdraw  
4. Seller: material gone; new download for path denied  
5. Negatives: anon 401/403; ordinary APP user denied; cross-program IDOR denied  
6. Storage: reject SVG/HTML/oversized; path traversal rejected  

## TTL note

Signed URLs may remain valid up to **120 seconds** after issue even if material is withdrawn; new issues must fail after withdraw.
