# Website Kompis Public Chain — manifest drift note (Knowledge Evolution & Video V1)

This job documents the three existing observed manifest drifts. It does **not** overwrite, rebaseline, or “fix” them.

Source ledger (unchanged by this job):
`docs/integrations/website-kompis-public-chain-observed-drift.json`

## Recorded drifts (`files[]`)

1. `components/embed/WebsiteKompisEmbedWidget.tsx`  
   Manifest SHA256 `73585a579de9ee5127cb4b4c0cc258202eb7c37ddff243e8ae283325c1134863` · Observed `4aa343c10595a8d39eb06a3badd77ddf1001792cd9dae598dc11fb6806201f4e`  
   Reason: PR #272 page-content locale + reply bubble marking; later manifest refresh did not record this hash.

2. `lib/marketing/website-kompis-public-answer-policy.ts`  
   Manifest SHA256 `ae14aacb3aff82bc803b5ec2d6ac7de7cb2242f6571564a859c4bdc65c90b42a` · Observed `24cde88546fa851ed726007b35a4f8d95f0c50df98bf6b57e326ec9bbb1d77f7`  
   Reason: PR #272 English missing-price sentence unless locale is Norwegian or Spanish.

3. `lib/marketing/website-kompis-answer-feedback-server.ts`  
   Manifest SHA256 `00600726e501ec59661660a229b996deff085d9c412687cafa4bf4e4348e0f0a` · Observed `1c4b273e59f2c2c7e4072a089080a8d2e4ad3e72648cd3035debb3349f64e14a`  
   Reason: PR #275 review status on feedback overview; closing a review stays gated; manifest hash not updated.

## This job

- No edits to frozen public-chain runtime files
- No automatic manifest hash correction
- Any future correction requires an owner task that names **Website Kompis Public Chain** and the concrete goal
