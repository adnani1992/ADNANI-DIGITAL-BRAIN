# Cloud deployment runbook

## Resources provisioned

- Worker target name: `adnani-digital-brain`
- D1 database: `adnani-digital-brain-db`
- D1 database ID: `c37ecf35-dc67-453b-bb1e-856ce4b151a6`
- D1 jurisdiction: `eu`
- Tables: `conversations`, `messages`, `memories`, `tasks`

## Worker configuration

Bind D1 as `DB` using the database ID above.

Required Worker secrets:
- `APP_ACCESS_TOKEN`: a high-entropy private access token.
- `MODEL_API_KEY`: API key for the selected OpenAI-compatible provider (only needed for model responses).

Optional non-secret variables:
- `MODEL_PROVIDER=openai-compatible`
- `MODEL_BASE_URL=https://api.openai.com/v1`
- `MODEL_NAME=gpt-4o-mini`

For Workers AI, set `MODEL_PROVIDER=workers-ai`, configure the `AI` binding, and choose `WORKERS_AI_MODEL`.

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
