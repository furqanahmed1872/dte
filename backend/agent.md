# Admin-AEL Backend — Agent Guide

Guide for AI agents and developers working in `backend/`.

## Stack

- **Runtime:** Bun
- **API:** Express + TypeScript
- **DB:** PostgreSQL + Prisma
- **Queue:** RabbitMQ (`bae.blog.generate`, worker in `src/worker.ts`)
- **LLM / images:** OpenRouter (`OPENROUTER_API_KEY`, `BAE_IMAGE_MODEL`)
- **Storage:** S3-compatible (RustFS) for blog images

## DTE systems (closed loop)

| System | Role | Code |
|--------|------|------|
| **BAE** | Topic intelligence, drafts, source support, authority content | `src/modules/bae/` |
| **PAP** | Public journey, publish, leads, Calendly, blog ingest | `src/modules/pap/` |
| **GES** | Not built yet | `backend/docs/GES/` |

**Doctrine:** BAE discovers broadly. GES relies narrowly. PAP publishes only after approval. Fail closed — never guess on missing/stale sources or approvals.

**Client docs:** `backend/docs/` (canonical). Index: `.cursor/rules/dte-docs-index.mdc`.

## Architecture rules

Strict layer flow: **Routes → Controllers → Services → Repositories → Models**.

- Controllers: HTTP only — never pass `req`/`res` to services.
- Services: business logic, transport-agnostic.
- Repositories: database access only.
- No `any` / `unknown` without immediate mapping to typed interfaces.
- Update Swagger when routes or payloads change (`/docs`).

Full standards: `.cursor/rules/Backen-Agent-Rules.mdc`.

## Key paths

| Area | Location |
|------|----------|
| API entry | `src/server.ts`, `src/routes/index.ts` |
| Prisma schema | `prisma/schema.prisma` |
| BAE content jobs | `src/modules/bae/jobs/` |
| Blog generate processor | `src/modules/bae/jobs/blog-generate.processor.ts` |
| Draft graph | `src/modules/bae/agents/content-generation.graph.ts` |
| Work packet | `src/modules/bae/agents/work-packet/work-packet-pipeline.ts` |
| Blog images | `src/modules/bae/services/blog-*-image.service.ts`, `blog-image-retry.service.ts` |
| PAP publish | `src/modules/pap/services/article-publish.service.ts`, `blog-post.builder.ts` |
| Content lifecycle | `src/modules/bae/docs/content-lifecycle-state-machine.md` |

## Commands

```bash
bun run dev              # API server
bun run worker:dev       # RabbitMQ consumer (required for async blog jobs)
bun run typecheck
bun test src/modules/bae
bun run prisma migrate deploy   # apply migrations (prod/local DB up)
bun run prisma:generate
bun run audit:bae        # queue + job health check
```

## Environment

Copy `backend/.env.example` → `backend/.env`. Required: `DATABASE_URL`, `JWT_SECRET`, `RESEND_API_KEY`. For BAE drafts/images: `OPENROUTER_API_KEY`, S3 vars, `RABBITMQ_URL`.

## Migrations

**Convention:** `NNNN_snake_case_description` (e.g. `0022_add_my_table`) — not Prisma timestamps (`20260702150000_*`).

**Next ID:** highest `NNNN_` folder in `prisma/migrations/` + 1 (currently **`0025_*`**).

**Create after editing `schema.prisma`:**

```bash
mkdir -p prisma/migrations/0022_your_change_name
bun run prisma migrate diff \
  --from-migrations prisma/migrations \
  --to-schema-datamodel prisma/schema.prisma \
  --script > prisma/migrations/0022_your_change_name/migration.sql
bun run prisma migrate deploy
bun run prisma:generate
```

Do not use `bun run prisma:migrate` alone — it creates timestamp folder names. Rename to `NNNN_*` before commit if needed.

**After `git pull`:** `bun run prisma migrate status` then `bun run prisma migrate deploy`.

Commit `schema.prisma` + new migration folder together.

## BAE blog generation flow

1. Evidence fetch → draft (LangGraph) → persist `content_assets`
2. Sync `content_asset_image_meta` rows
3. Generate hero / banner / body images to S3
4. `retryMissingBlogImages` fills slots missing on DB or S3
5. Work packet assembly → approval queue

Regenerate bumps `versionNumber`; old image meta rows are pruned on persist.

## Before finishing a task

1. Which system owns it (BAE / PAP / shared)?
2. What approval gate applies?
3. `bun run typecheck` passes?
4. Relevant tests updated/run?
5. Swagger updated if API changed?
