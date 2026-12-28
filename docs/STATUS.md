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
- Latest Worker deployment includes the FLUX image endpoint and access-token rotation endpoint/UI.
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
- GitHub Actions Node 22: all 13 API/security/UI tests passed on commit `c0bf06d9f070158dd48a56779ddea02e5a4c7aa6` (`npm run check` and `npm test`).
- The current Worker deployment and D1/AI bindings were confirmed through Cloudflare API reads.
- Independent HTTP/browser smoke test is still outstanding. The web retrieval environment could not open the workers.dev URL.
- The Cloudflare management connector does not execute image/audio/video inference models, so the FLUX model response could not be independently smoke-tested from that connector.

## Security action required

A prior assistant response displayed the then-current access token in the chat. Treat that token as exposed. The Worker now includes a rotation control. Open the app, connect using the existing token, press **تعویض کلید دسترسی**, copy the newly generated key, and store it privately. Once this action succeeds, the previous key is invalidated. Do not post the new key in chat or commit it to GitHub.

## Not yet delivered

- Independent browser-based end-to-end verification.
- Live FLUX inference verification from the deployed Worker.
- Audio transcription and text-to-speech UI.
- Video generation adapter/provider.
- Bounded multi-agent orchestration with permissioned tools and human approval.
- Queue-backed background jobs and isolated code execution.
- Per-user accounts/tenant isolation and broader abuse protection (chat/image fixed-window rate limits are implemented).
- Backup/restore drill, alerts, dependency scanning, load testing and rollback exercise.
- Conversation export and semantic memory retrieval.

## Free-tier constraints

Cloudflare Workers AI includes 10,000 Neurons per day on Workers Free. Requests beyond that daily allocation fail on the Free plan. FLUX.1 schnell is priced at 4.8 Neurons per 512x512 tile plus 9.6 Neurons per step. Audio and TTS models also consume Neurons; usage is not unlimited. Cloudflare controls model availability and quotas.

## Release gate

This is a deployed and tested foundation with text chat, persistence, memory, access-token rotation, and an image-generation adapter. It is not yet a complete production-ready multimodal digital brain. Do not label the full project complete until the outstanding live tests, audio/video services, orchestration, isolation, rate limiting, backup, and recovery work are completed.
