# Cloud deployment runbook

## Resources provisioned

- Worker target name: `adnani-digital-brain`
- D1 database: `adnani-digital-brain-db`
- D1 database ID: `c37ecf35-dc67-453b-bb1e-856ce4b151a6`
- D1 jurisdiction: `eu`
- Tables: `conversations`, `messages`, `memories`, `tasks`

## Worker configuration

Bindings configured:
- `DB`: the dedicated EU D1 database above.
- `AI`: Workers AI.
- `MODEL_PROVIDER=workers-ai`.
- `WORKERS_AI_MODEL=@cf/zai-org/glm-4.7-flash`.

Secret configured:
- `APP_ACCESS_TOKEN`: stored as a Cloudflare Worker secret, not in GitHub.

The current model is documented by Cloudflare as available on the Workers Free plan. Usage remains subject to Cloudflare's current daily quota, capacity, and model availability. An OpenAI-compatible provider can be enabled later by setting `MODEL_PROVIDER=openai-compatible`, `MODEL_BASE_URL`, `MODEL_NAME`, and the `MODEL_API_KEY` secret.

## Release verification checklist

1. Confirm Worker upload returned success.
2. Confirm D1 binding points only to the dedicated ADNANI DIGITAL BRAIN database.
3. Confirm `GET /api/health` returns HTTP 200.
4. Confirm `GET /api/agents` returns seven agent profiles.
5. Confirm private routes reject missing/invalid tokens.
6. Confirm a valid token can create and retrieve a memory.
7. Confirm a configured model provider can complete a chat request.
8. Confirm no secrets are present in repository files or build logs.

Do not claim production readiness until these checks pass.
