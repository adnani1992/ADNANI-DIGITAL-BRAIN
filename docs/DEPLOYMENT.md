# Cloud deployment runbook

## Production resources

- Worker target name: `adnani-digital-brain`
- Public URL: `https://adnani-digital-brain.tir140412.workers.dev`
- D1 database: `adnani-digital-brain-db`
- D1 jurisdiction: `eu`, primary region previously verified as EEUR
- Worker bindings: `DB` (D1), `AI` (Workers AI)
- Model variables: `MODEL_PROVIDER=workers-ai`, `WORKERS_AI_MODEL=@cf/zai-org/glm-4.7-flash`
- Secret: `APP_ACCESS_TOKEN`, stored only in the Cloudflare Worker secret store

Never commit secrets or copy production credentials into a staging environment.

## Production schema observed on 2026-12-29

A read-only D1 inspection confirmed the deployed database currently contains:
- `conversations`, `messages`, `memories`, `tasks`
- `app_settings`, `rate_limits`

The production tables `conversations`, `memories`, and `tasks` do not yet have `user_id` columns. The `users`, `user_sessions`, `invite_codes`, and `documents` tables are not present. No `d1_migrations` tracking table was present in the inspection.

No production data was changed by this inspection.

## Feature branch migrations

Apply in this order to an isolated staging database first:
1. `migrations/0001_init.sql`
2. `migrations/0002_security_settings.sql`
3. `migrations/0003_multi_user_accounts.sql`
4. `migrations/0004_documents.sql`

Migrations 0001 and 0002 use `IF NOT EXISTS` for their existing tables/indexes. Migration 0003 adds the tenant ownership columns and account/session/invitation tables. Existing rows receive `user_id='owner'`. Migration 0004 adds the per-user text document library.

The GitHub CI migration smoke test applies all four files to a fresh SQLite database and checks:
- legacy records retain owner ownership;
- new user, session, document and task rows can be created;
- cross-tenant predicates return no other user's rows.

Do not apply these migrations to production until a staging test and backup/restore rehearsal pass. The current production database has no migration tracking table; use a migration procedure that explicitly accounts for its existing schema and does not accidentally re-run non-idempotent ALTER statements.

## Staging requirements

A dedicated free-tier staging Worker and D1 database have been created separately from production:

- Worker: `adnani-digital-brain-staging`
- URL: `https://adnani-digital-brain-staging.tir140412.workers.dev`
- D1: `adnani-digital-brain-staging` (EU jurisdiction, EEUR)
- D1 migrations 0001–0004 applied and schema verified.
- Worker observability, logs and traces enabled; preview URLs disabled.
- A newly generated staging-only `APP_ACCESS_TOKEN` is configured in Cloudflare secret storage. It is not committed to GitHub and is not the production secret.

- Use the staging-only owner key delivered separately to the project owner; run authenticated multi-user and provider smoke tests. Never bind a staging Worker to the production D1 database.
- Use a separate staging Worker name and a separately generated staging-only owner secret.
- Do not copy real user conversations or production secrets into staging.
- Run browser tests for registration/login/logout, invitations, user suspension, tenant isolation, export, document operations, task operations and image/chat flows.
- Verify web search and Workers AI behavior with actual provider requests.
- Verify logs do not contain access tokens, passwords, invitation codes, or document content.

The repository does not currently contain a Wrangler deployment configuration. Do not invent a deploy command or deploy this branch to the production Worker. First establish a reviewed, isolated staging deployment configuration and verify its resource bindings.

## Backup and rollback

1. Capture a verified D1 export/backup before any schema change.
2. Record the current Worker version and database recovery bookmark.
3. Rehearse restoring the backup into a separate test database and validate row counts/schema.
4. Apply migrations to staging and test the complete Worker.
5. For production, use a planned maintenance window and a schema-compatible Worker release.
6. Keep the prior Worker version and a tested D1 recovery plan. Worker code rollback alone does not roll back D1 schema or data.

Cloudflare D1 Time Travel retention depends on the plan. On Workers Free, the documented retention window is 7 days; do not treat that as a substitute for an independently verified export and restore rehearsal.

## Production release verification

- [ ] Staging Worker upload and binding verification succeeded.
- [ ] Staging D1 migrations 0001–0004 passed.
- [ ] Multi-user browser tests passed.
- [ ] Chat, image and search provider smoke tests passed.
- [ ] Tenant isolation and export tests passed.
- [ ] Backup and restore rehearsal passed.
- [ ] Rollback procedure tested.
- [ ] Production migration reviewed and explicitly approved.
- [ ] Production Worker upload and HTTP smoke tests passed.

Do not claim production readiness until every release check is complete.
