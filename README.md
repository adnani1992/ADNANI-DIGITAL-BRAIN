# ADNANI DIGITAL BRAIN

A Persian-first, modular digital assistant platform. This repository is independent from ADNANI FUTURES AI and ADNANI VPN.

## Current implementation

- Cloudflare Worker API with a mobile-first Persian RTL interface.
- D1 persistence for conversations, messages, memories, task records, hashed access-token rotation metadata, and hashed-IP rate-limit counters.
- Bearer-token protection for private API routes.
- OpenAI-compatible model gateway with configurable provider URL/model; optional Workers AI adapter.
- Specialist agent profiles with explicit roles and prompts.
- Health, model, and agent discovery endpoints.
- GitHub Actions checks with Node's built-in test runner.

## Architecture

```text
Mobile browser
   | same-origin HTTPS
Cloudflare Worker
   |-- static Persian UI
   |-- authenticated JSON API
   |-- model router -> configured model provider
   |-- D1 -> conversations / messages / memories / tasks
```

Heavy image/video/audio generation is intentionally separated into provider adapters and asynchronous workers in later phases. The first release does not pretend that those workloads run on the free Worker CPU.

## Local checks

Requires Node.js 22 or later.

```bash
npm test
npm run check
```

## Cloudflare resources

The production database is a dedicated D1 database named `adnani-digital-brain-db` in the EU jurisdiction. Its ID is stored in the deployment notes, not as a credential.

Worker name: `adnani-digital-brain`

Required Worker bindings:
- `DB`: D1 database `adnani-digital-brain-db`
- `AI`: Workers AI binding

Required secret:
- `APP_ACCESS_TOKEN`: a high-entropy access token for the private API.

Active model configuration:
- `MODEL_PROVIDER=workers-ai`
- `WORKERS_AI_MODEL=@cf/zai-org/glm-4.7-flash` (selected from Cloudflare's documented free-plan model availability)

Optional OpenAI-compatible provider configuration:
- `MODEL_PROVIDER=openai-compatible`
- `MODEL_BASE_URL`: provider API base URL, default `https://api.openai.com/v1`.
- `MODEL_NAME`: provider model identifier.
- `MODEL_API_KEY`: provider API key stored only as a Worker secret.

Workers AI free-plan quotas and model availability are controlled by Cloudflare and can change.

Never commit credentials. The public repository contains source code only.

## Security model

- API routes that read or mutate user data require a bearer token.
- The token is held in browser-tab memory and is not written to local storage. A user can rotate it in the UI; after rotation only a SHA-256 digest is stored in D1 and the previous token is rejected.
- Health, model metadata, and public agent descriptions do not expose secrets or user data.
- The model router sends conversation content only to the provider configured by the operator.
- Image generation uses the Cloudflare-hosted FLUX.1 schnell model through the Workers AI binding; generation is authenticated, prompt length is bounded, and requests are rate-limited.
- Chat requests are limited to 20 per IP per minute; image generation to 3 per IP per minute. IP addresses are hashed before being stored.
- Workers AI includes 10,000 Neurons per day on the Free plan. Usage beyond that daily allocation is unavailable on Workers Free; paid usage is billed separately. Model costs differ.
- Code execution, shell access, external tool actions, and autonomous infrastructure changes are not enabled in this baseline.
- Provider calls have a timeout and bounded input size.

## API

- `GET /api/health`
- `GET /api/models`
- `GET /api/agents`
- `GET /api/auth/check` (authenticated)
- `POST /api/chat`
- `POST /api/auth/rotate` (authenticated, one-time token rotation)
- `POST /api/image` (authenticated FLUX image generation)
- `GET /api/export` (authenticated, bounded JSON backup of conversations/messages/memories; reports truncation)
- `GET /api/conversations`
- `GET /api/conversations/:id`
- `GET /api/memory`
- `POST /api/memory`
- `GET /api/memory/search?q=...`
- `DELETE /api/memory/:id`

Authenticated endpoints expect `Authorization: Bearer <APP_ACCESS_TOKEN>`.

## Deployment status

Source and database schema are the first delivery milestone. A deployed URL is only considered live after the Worker upload, binding verification, secret configuration, and HTTP smoke tests all succeed. Free-tier quotas and third-party model API pricing are controlled by their respective providers.
