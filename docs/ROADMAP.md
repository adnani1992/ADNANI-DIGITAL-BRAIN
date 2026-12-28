# Roadmap

## Phase 1: Secure foundation
- [x] Dedicated repository and EU D1 database
- [x] Persian mobile-first Worker interface
- [x] Token-protected API and health checks
- [x] Model-provider adapter contract and Workers AI binding
- [x] Specialist agent profiles
- [x] Private access secret configured
- [x] Invite-only accounts with PBKDF2 password hashes and hashed 30-day sessions (feature branch)
- [x] Owner-only global credential controls and admin user suspension
- [ ] Independent public HTTP/browser smoke test

## Phase 2: Memory, conversations and personal workspace
- [x] Conversation/message persistence and history UI
- [x] Explicit user-managed memories and lexical retrieval
- [x] Tenant isolation for conversations and memories (feature branch)
- [x] Per-user text document library: TXT, Markdown, CSV, JSON, XML (feature branch)
- [x] One-tap document-to-assistant analysis handoff (feature branch)
- [x] Per-user task CRUD and status tracking (feature branch)
- [x] Bounded user export of conversations, messages, memories, documents and tasks (feature branch)
- [ ] PDF/DOCX extraction and larger-file storage
- [ ] Import and restore from exported JSON
- [ ] Memory retention policy and semantic retrieval

## Phase 3: Agent orchestration and research
- [x] Specialist agent catalog
- [x] Independent researcher, coder and auditor role passes with synthesis (same configured model provider)
- [ ] Tool registry with per-tool permissions
- [ ] Bounded planner/executor loop
- [ ] Human approval for external or destructive actions
- [ ] Evaluation suite for agent quality and citations
- [x] Authenticated web search adapter with result URLs/snippets (DuckDuckGo; provider availability is external)

## Phase 4: Multimodal services
- [x] Authenticated FLUX image generation adapter and mobile UI
- [x] AI prompt optimization and style presets
- [x] Browser-native Persian speech input/output where supported
- [x] Local audio/video preview and microphone/camera recording in browser
- [ ] Server-side audio transcription and TTS
- [ ] Video job adapter/provider
- [ ] Queue-backed asynchronous task processing
- [ ] Provider capability and cost registry

## Phase 5: Production hardening
- [x] Fixed-window hashed-IP limits for registration, login and web search
- [x] Bounded request bodies, model timeouts and fail-closed private routes
- [x] One-time owner access-token rotation with SHA-256 digest storage
- [ ] Account-level abuse protection (chat/image intentionally have no artificial per-minute app cap)
- [ ] Observability, alerts and audit events
- [ ] Verified D1 backup and restore drill
- [ ] Multi-account browser integration tests
- [ ] Dependency and security scanning
- [ ] Load and provider-failure testing
- [ ] Documented rollback procedure and controlled production rollout

## Release policy
The feature branch is not production-ready until the unchecked release gates above are completed. Do not apply migrations to the production D1 database or deploy this branch until backup/restore, live browser tests, and rollback preparation are verified. No paid plan or paid external provider may be enabled without explicit approval.
