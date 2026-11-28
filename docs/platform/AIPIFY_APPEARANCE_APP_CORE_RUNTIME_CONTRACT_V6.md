# Appearance APP → Core → runtime contract (V6)

## Chain

```
APP /app/website-kompis/appearance
  → GET|PATCH /api/app/website-kompis/appearance
  → get_|upsert_website_kompis_appearance_settings (after activation)
  → tenant-scoped website_kompis_appearance_settings
  → (future) published snapshot for visitor widget
```

## Same schema

APP preview + Core draft share: `accent_token` · `welcome_message` ≤ 160 · `show_branding`.  
No raw CSS. Tokens only: `companion_purple` | `soft_indigo` | `slate`.

## Public-chain freeze

Website Kompis public embed/widget files are **frozen**.  
This contract does **not** mutate them. Visitor runtime must keep reading an approved published snapshot (future YES).  

Documented freeze: `docs/integrations/website-kompis-public-chain-frozen-contract.md`  
Manifest: `docs/integrations/website-kompis-public-chain-frozen-manifest.json`

**Changes that would require named Website Kompis Public Chain approval:** any edit to protected loader/widget lifecycle, ranking, answer policy, or frozen hash files. Not requested in V6.

## Isolation

- Tenant from `get_app_organization_context()` only  
- No cross-tenant fallback  
- Anon/unlicensed: API 401/503 fail-closed  
- Missing RPC: writer_unavailable — never fake success  

## Naming

Kompis in NO/SV/DA · Buddy elsewhere · technical IDs unchanged.
