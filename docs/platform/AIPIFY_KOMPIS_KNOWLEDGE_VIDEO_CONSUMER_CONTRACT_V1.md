# Kompis Knowledge Video — consumer contract (Agent 5)

Agent 5 owns the distribution contract. Agent 2 mounts APP surfaces. Agent 4 mounts Aipify Growth Partner / sales panels. Agent 3 owns public YouTube/site publishing separately.

## Admin

- Route: `/platform/knowledge/evolution-center` → Videos tab
- APIs: `GET /api/platform-kompis-knowledge-video/list`, `POST /api/platform-kompis-knowledge-video/actions`
- Fail-closed until `PLATFORM_KOMPIS_KNOWLEDGE_VIDEO_PERSISTENCE_ENABLED=true` **and** SQL YES applied

## Authorized read

- `GET /api/platform-kompis-knowledge-video/authorized?workspace=app|growth_partner|platform|support&locale=…&product_refs=…&panel_refs=…`
- Server resolves audiences; merchant_sales_partner / public workspaces rejected here
- UI helper: `KompisKnowledgeVideoReadList`

## Rules

- Empty audiences never retrieve
- Public status requires separate `public_publish_approved`
- No automatic publish of knowledge improvements
- No frozen Website Kompis chain changes in this job
