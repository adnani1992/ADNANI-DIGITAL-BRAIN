# Roadmap

## Phase 1: Secure foundation
- [x] Dedicated repository
- [x] EU D1 database and initial schema
- [x] Persian mobile-first Worker interface
- [x] Token-protected API and health checks
- [x] Model-provider adapter contract
- [x] Specialist agent profiles
- [x] Cloud Worker deployment and workers.dev route
- [x] Dedicated D1 and Workers AI bindings
- [x] Private access secret configured
- [ ] External HTTP smoke test from an independent network

## Phase 2: Memory and conversations
- [x] Conversation/message persistence
- [x] Explicit user-managed memories
- [x] Basic text search and automatic lexical memory retrieval
- [x] Conversation history list and restore UI
- [x] Authenticated bounded JSON export of conversations, messages, and memories.
- [x] Memory deletion controls
- [ ] Memory retention policy and semantic retrieval
- [ ] Semantic retrieval when a suitable provider is configured

## Phase 3: Agent orchestration
- [x] Specialist agent catalog
- [ ] Tool registry with per-tool permissions
- [ ] Bounded planner/executor loop
- [ ] Human approval for external or destructive actions
- [ ] Evaluation suite for agent quality

## Phase 4: Multimodal services
- [x] Authenticated FLUX image generation adapter and mobile UI
- [ ] Audio transcription and speech adapter
- [ ] Video job adapter
- [ ] Queue-backed asynchronous task processing
- [ ] Provider capability and cost registry

## Phase 5: Production hardening
- [x] Fixed-window hashed-IP rate limits for chat and image generation
- [ ] Broader abuse protection and account-level quotas
- [x] One-time access-token rotation with SHA-256 digest storage
- [ ] Observability, alerts, and audit events
- [ ] Backup and restore drill
- [ ] Dependency and security scanning
- [ ] Load and failure testing
- [ ] Documented rollback procedure
