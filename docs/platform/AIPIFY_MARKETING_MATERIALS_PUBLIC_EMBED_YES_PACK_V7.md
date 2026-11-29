# Marketing Materials — public embed URL YES pack V7

HTML embed for seller websites must **not** use private Storage signed URLs (TTL ≤120s).

## Exact YES (when ready)

```text
YES MARKETING MATERIALS PUBLIC EMBED V7
Scope: published + embed-approved banner assets only
Delivery: stable HTTPS public URL on owned Aipify host (or approved CDN)
Binding: program + tenant + material + locale + format
Revoke: withdraw / un-approve embed invalidates URL; cache invalidation required
Rate limit: required
Forbidden: public marketing-materials bucket open list; service_role in client;
           javascript/data URLs; long-lived signed private URLs as img src
SQL/grants: separate additive migration only after this YES — Agent 4 does not apply
```

Until YES: seller UI keeps HTML image embed **disabled** with clear status; personal sales link copy and private signed download remain available.
