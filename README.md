# ADNANI DIGITAL BRAIN

A Persian-first, modular digital assistant platform. This repository is independent from ADNANI FUTURES AI and ADNANI VPN.

## Current implementation

- Cloudflare Worker API with a mobile-first Persian RTL interface, larger accessible typography, high-visibility focus and generous touch targets.
- D1 persistence for conversations, messages, memories, per-user text documents, project tasks, hashed access-token rotation metadata, and hashed-IP rate-limit counters.
- Invite-based multi-user accounts with independent bearer sessions and server-enforced data ownership.
- Admin-issued, hashed, expiring invitation codes with listing and revocation; account suspension revokes active sessions.
- Passwords are salted and hashed with PBKDF2-SHA-256; session tokens are stored only as SHA-256 digests.
- Legacy owner data remains isolated under the owner account.
- OpenAI-compatible model gateway with configurable provider URL/model; optional Workers AI adapter.
- Specialist agent profiles plus optional real multi-agent consensus: researcher, software engineer, and security auditor analyze independently, followed by a synthesis pass.
- Browser-native Persian voice input and spoken assistant replies where supported by the browser.
- Local media studio for audio/video file preview and browser microphone/camera recording (5-minute and 50 MB safety limits); media files are not uploaded to the server.
- Image prompt optimization before FLUX.1 schnell generation, with style presets and up to 8 supported generation steps.
- Live web search adapter using DuckDuckGo HTML results, with source URLs and snippets plus a one-tap handoff to assistant synthesis with source-link instructions; external availability is not guaranteed.
- Per-user text document library for TXT, Markdown, CSV, JSON, and XML (up to 50 KB per document and 50 documents per account), including a one-tap handoff to assistant analysis.
- Per-user project task tracking with create, list, status update, and delete operations.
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
   |-- D1 -> conversations / messages / memories / documents / tasks
   |-- Web search -> DuckDuckGo HTML results
```

Heavy image/video/audio generation is intentionally separated into provider adapters and asynchronous workers in later phases. Heavy media inference remains subject to the configured provider's availability and free-tier quotas. FLUX.1 schnell accepts a text prompt and up to 8 steps; the image prompt optimizer preserves the user's requested content and improves composition detail before generation.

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

- User routes require a bearer session token; the legacy owner key remains the superadmin credential.
- Each conversation and memory record is scoped to its owner in SQL queries. Existing records migrate to the owner account.
- Invite codes are random, hashed at rest, expire, and have bounded uses. Registration is closed without a valid invite.
- User passwords use PBKDF2-SHA-256 with a per-user random salt; raw passwords are never stored.
- Private workspace content is cleared from the page on logout and when switching accounts.
- Sessions expire after 30 days; suspending a user revokes all their sessions.
- Only the owner credential can rotate or change the global owner key. Regular users cannot alter global credentials.
- The HTML interface uses a per-response cryptographic CSP nonce for its inline script, same-origin API connections, and no object/embed content.
- The token is held in browser-tab memory and is not written to local storage. A user can rotate it in the UI; after rotation only a SHA-256 digest is stored in D1 and the previous token is rejected.
- Health, model metadata, and public agent descriptions do not expose secrets or user data.
- The model router sends conversation content only to the provider configured by the operator.
- Image generation uses the Cloudflare-hosted FLUX.1 schnell model through the Workers AI binding; generation is authenticated and prompt length is bounded. It has no artificial application-level per-minute cap; provider quotas still apply.
- Chat and image generation have no artificial per-user application quota; provider-side free-tier allowances, model availability, and abuse-prevention controls still apply.
- Browser-native speech recognition and speech synthesis provide Persian voice input and spoken assistant replies where the user's browser supports them.
- Workers AI includes 10,000 Neurons per day on the Free plan. Usage beyond that daily allocation is unavailable on Workers Free; paid usage is billed separately. Model costs differ.
- Code execution, shell access, external tool actions, and autonomous infrastructure changes are not enabled in this baseline.
- Provider calls have a timeout and bounded input size.

## API

- `GET /api/health`
- `GET /api/models`
- `GET /api/agents`
- `GET /api/auth/check` (authenticated)
- `POST /api/chat`
- `POST /api/auth/register` (invite code, username, password)
- `POST /api/auth/login` (username/password, returns a 30-day session token)
- `POST /api/auth/logout` (authenticated)
- `POST /api/auth/change` (owner only, user-selected access-key rotation)
- `POST /api/admin/invites` (admin only, returns a one-time display invitation code)
- `GET /api/admin/invites` and `POST /api/admin/invites/:id/revoke` (admin only)
- `GET /api/admin/users` (admin only)
- `POST /api/admin/users/:id/status` (admin only; active or suspended)
- `POST /api/auth/rotate` (owner only, one-time token rotation)
- `POST /api/image` (authenticated FLUX image generation)
- `GET /api/search?q=...` (authenticated live web search)
- `GET /api/export` (authenticated, bounded JSON backup of conversations/messages/memories/documents/tasks; reports truncation)
- `GET|POST /api/documents`, `GET|DELETE /api/documents/:id` (authenticated, tenant-scoped text document library)
- `GET|POST /api/tasks`, `POST|DELETE /api/tasks/:id` (authenticated, tenant-scoped project tasks)
- `GET /api/conversations`
- `GET /api/conversations/:id`
- `GET /api/memory`
- `POST /api/memory`
- `GET /api/memory/search?q=...`
- `DELETE /api/memory/:id`

Authenticated endpoints expect `Authorization: Bearer <session-or-owner-token>`. New users register only with an invitation code created by the owner account. The initial owner account continues to authenticate with the configured owner token.

## Deployment status

Source and database schema are the first delivery milestone. A deployed URL is only considered live after the Worker upload, binding verification, secret configuration, and HTTP smoke tests all succeed. Free-tier quotas and third-party model API pricing are controlled by their respective providers.


Latest feature-branch CI scope: multi-user isolation, Persian browser voice, optimized image generation, specialist consensus mode, web search, document and task APIs, invitation revocation, complete user export, and SQLite migration smoke tests.


## Added in feature branch 0.3.0

- Live web search through DuckDuckGo HTML results, returning source titles, links, and snippets, with a one-tap handoff to the assistant for source-linked synthesis. Search availability depends on the external provider.
- Per-user text document library for TXT, Markdown, CSV, JSON, and XML. Each document is bounded to 50 KB and isolated by user. PDF and DOCX extraction are not included yet.
- Per-user task tracking with create, list, status update, and delete operations.
- These capabilities are implemented on `feature/full-capabilities-free-first`; migration `0004_documents.sql` must be applied before enabling the branch. They are not deployed to production.
- No video generation or server-side audio transcription/TTS is claimed. Browser speech is only available where the browser provides it. Generative video is not included in this free-first build.
