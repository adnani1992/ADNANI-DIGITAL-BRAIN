# Delivery status — 2026-12-29

## Deployed infrastructure

- Public source repository: https://github.com/adnani1992/ADNANI-DIGITAL-BRAIN
- Cloudflare Worker: `adnani-digital-brain`
- App URL: https://adnani-digital-brain.tir140412.workers.dev
- Dedicated D1 database: `adnani-digital-brain-db`, EU jurisdiction, region EEUR.
- D1 tables: conversations, messages, memories, tasks, app_settings, rate_limits.
- Worker bindings: D1 as `DB`, Workers AI as `AI`.
- Model: `@cf/zai-org/glm-4.7-flash`.
- Workers AI model request previously succeeded for a short Persian response.
- Latest Worker deployment includes the FLUX image endpoint, access-token rotation endpoint/UI, authenticated JSON data export endpoint/UI, and the GLM-4.7-Flash output-budget fix plus downloadable one-time key backup.
- Latest deployment ID: `d6d9cb14-092e-4c55-a41f-04a2d44afc1c` (100% traffic); Worker version ID: `84468dc0-23b9-4210-a9e0-f98886567a51`.
- Worker deployment and bindings were verified through Cloudflare's API.

## Delivered application features

- Persian RTL mobile-first web interface.
- Seven specialist role profiles.
- Authenticated chat with D1 conversation/message persistence.
- Conversation history list and restore.
- User-managed memory create/list/search/delete, plus automatic lexical memory retrieval in chat.
- Health/model status and authenticated session validation.
- OpenAI-compatible provider adapter and Workers AI text adapter.
- Authenticated FLUX.1 schnell image generation endpoint and mobile UI (model inference still needs live smoke test).
- One-time access-token rotation: new token is generated in the browser session, only its SHA-256 digest is stored in D1, and the previous token is rejected after rotation.
- Hashed-IP fixed-window limits: 20 chat requests/minute and 3 image requests/minute.
- Request-size bounds, provider timeout, same-origin CORS policy, and fail-closed private routes.

## Verification

- GitHub Actions Node 22: `npm run check` passed.
- GitHub Actions Node 22: all 13 baseline API/security/UI tests passed on commit `c0bf06d9f070158dd48a56779ddea02e5a4c7aa6` (`npm run check` and `npm test`).
- After authenticated export was added, CI passed on PR #1: `npm run check` and all 15 tests passed (15/15); merged commit `84733c9d686fa9c2607d7f59e26a7eea13f03ddf`.
- PR #2 fixed GLM-4.7-Flash returning `message.content: null` when 512 tokens were consumed by reasoning; raised generation budget to 2048, added downloadable one-time key backup, and passed CI before merge (16 tests). Deployed Worker version is `05005a94376504d46d54f05d7a6caa30cf03d957`.
- The current Worker deployment and D1/AI bindings were confirmed through Cloudflare API reads.
- Independent HTTP/browser smoke test is still outstanding. The web retrieval environment could not open the workers.dev URL.
- The Cloudflare management connector does not execute image/audio/video inference models, so the FLUX model response could not be independently smoke-tested from that connector.

## Security action required

A prior assistant response displayed the then-current access token in the chat. Treat that token as exposed. The Worker now includes a rotation control. Open the app, connect using the existing token, press **تعویض کلید دسترسی**, copy the newly generated key, and store it privately. Once this action succeeds, the previous key is invalidated. Do not post the new key in chat or commit it to GitHub.

## Not yet delivered

- Independent browser-based end-to-end verification (public URL could not be opened from the available verification environment).
- Live FLUX inference verification from the deployed Worker.
- Restore/import workflow for exported JSON backups; current export is download-only.
- Audio transcription and text-to-speech UI.
- Video generation adapter/provider.
- Bounded multi-agent orchestration with permissioned tools and human approval.
- Queue-backed background jobs and isolated code execution.
- Per-user accounts/tenant isolation and broader abuse protection (chat/image fixed-window rate limits are implemented).
- Backup/restore drill, alerts, dependency scanning, load testing and rollback exercise.
- Semantic memory retrieval (conversation and memory export is now implemented).

## Free-tier constraints

Cloudflare Workers AI includes 10,000 Neurons per day on Workers Free. Requests beyond that daily allocation fail on the Free plan. FLUX.1 schnell is priced at 4.8 Neurons per 512x512 tile plus 9.6 Neurons per step. Audio and TTS models also consume Neurons; usage is not unlimited. Cloudflare controls model availability and quotas.

## Release gate

This is a deployed and CI-tested foundation with text chat, persistence, memory, access-token rotation, bounded JSON export, and an image-generation adapter. It is not yet a complete production-ready multimodal digital brain. Do not label the full project complete until the outstanding live tests, audio/video services, orchestration, isolation, rate limiting, backup, and recovery work are completed.


## Feature branch additions — 2026-12-29

Branch: `feature/full-capabilities-free-first` (PR #7, draft; not deployed).

- Invite-only accounts, PBKDF2 password hashes, hashed sessions and tenant-isolated conversations/memories.
- Browser Persian speech recognition and speech synthesis where supported.
- Independent role-prompt consensus (same configured model provider, not different vendors).
- Optimized FLUX prompts and 8-step generation configuration.
- Live web search adapter using DuckDuckGo HTML results, with source URLs and snippets; external availability is not guaranteed.
- Tenant-isolated text document library for TXT/Markdown/CSV/JSON/XML (50 KB/document, 50 documents/account). PDF/DOCX extraction is not yet available.
- Tenant-scoped task CRUD and status tracking.
- Migration sequence for feature branch: apply `0003_multi_user_accounts.sql` then `0004_documents.sql` after a tested D1 backup.
- Latest source CI previously passed for the account foundation. The first run including the new extension tests exposed one incorrect test assertion; the assertion has been corrected and a fresh full CI result is pending.
- No production Worker deployment, D1 migration, PR merge, paid plan change, or billing change has been performed.
- Server-side audio transcription/TTS, generative video, PDF/DOCX parsing, browser end-to-end testing, migration/restore rehearsal, and production rollout remain release gates.
