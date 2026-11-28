# Website Kompis Public Chain — freeze drift report V3

**No freeze-hash update · no locked-file edits · no gate bypass.**  
Manifest: `docs/integrations/website-kompis-public-chain-frozen-manifest.json`  
Baseline PR #146 · merge `4b7fd0b81e7acb2d571c6a1dd6ff754cd2a50696` · deploy `dpl_EdcvpRZ5wqstwhjRgBcVr5eiRdUG`

## Drift (exact)

| File | Expected SHA256 | Actual SHA256 |
|---|---|---|
| `components/embed/WebsiteKompisEmbedWidget.tsx` | `73585a579de9ee5127cb4b4c0cc258202eb7c37ddff243e8ae283325c1134863` | `4aa343c10595a8d39eb06a3badd77ddf1001792cd9dae598dc11fb6806201f4e` |
| `lib/marketing/website-kompis-public-answer-policy.ts` | `ae14aacb3aff82bc803b5ec2d6ac7de7cb2242f6571564a859c4bdc65c90b42a` | `24cde88546fa851ed726007b35a4f8d95f0c50df98bf6b57e326ec9bbb1d77f7` |
| `lib/marketing/website-kompis-answer-feedback-server.ts` | `00600726e501ec59661660a229b996deff085d9c412687cafa4bf4e4348e0f0a` | `1c4b273e59f2c2c7e4072a089080a8d2e4ad3e72648cd3035debb3349f64e14a` |

Remaining protected runtime files: hash match (ok).

## Cause / function needing change

Drift predates this activation job. Likely accumulated approved product changes after freeze baseline without a named **Website Kompis Public Chain** re-baseline YES. Agent 3 does **not** determine whether to restore baseline bytes or re-hash the manifest.

## Owner YES (choose one scope)

```text
YES Website Kompis Public Chain: restore the three drifted files to manifest SHA256
(listed in docs/platform/PUBLIC_CHAIN_FREEZE_DRIFT_REPORT_V3.md) and verify gate.
```

```text
YES Website Kompis Public Chain: re-baseline manifest SHA256 for the three drifted files
after owner review of diff; update docs/integrations/website-kompis-public-chain-frozen-manifest.json
only; preserve acceptance tests.
```
