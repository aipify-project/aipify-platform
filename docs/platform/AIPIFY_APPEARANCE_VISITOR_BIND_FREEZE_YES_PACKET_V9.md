# Appearance → visitor widget bind — freeze YES packet (Master V9)

**Status:** APPROVAL_READY · **NOT executed** · Public-chain freeze untouched.

Adapter READY (`lib/website-kompis-appearance/public-appearance-dto.ts`) ≠ widget OPERATIVE.

---

## Exact freeze YES (future)

| | |
| --- | --- |
| Named approval | **Website Kompis Public Chain** |
| Effect | Allow published appearance snapshot read inside visitor widget runtime |
| Adapter (already) | Allowlisted `PublicAppearanceDtoV1` — no org/PII fields |
| Forbidden without YES | Edit `protectedRuntimeFiles` in freeze manifest; change loader/lifecycle/answer policy; rebaseline hashes |

### Affected frozen paths (review only — do not edit now)

See `docs/integrations/website-kompis-public-chain-frozen-manifest.json` — any bind must name exact files + SHA256 before/after.

### Risk

Visitor-facing presentation changes · cache/invalidation · locale/copy · regression on closed/open widget sizes

### Rollback

Revert freeze-approved snapshot bind; keep APP/Core settings rows intact

### Regression suite (required with YES)

- Public chain acceptance tests preserved
- Default/legacy appearance when no published snapshot
- No private fields in public DTO
- Entitlement/site identity binding unchanged

### Dependencies

1. Production appearance schema+grants (DONE V9)
2. Production writer activation (separate YES — packet V9)
3. Published snapshot pipeline (not authored)
4. Named Website Kompis Public Chain approval

### Copy-paste YES

> Website Kompis Public Chain YES: bind published appearance snapshot into visitor widget only; preserve acceptance tests; deliver exact file/hash diff; no unrelated freeze edits.
