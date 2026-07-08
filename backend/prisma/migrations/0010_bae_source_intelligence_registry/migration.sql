-- BAE 02 — Source Intelligence registry fields + provenance audit tables

-- AlterTable: sources — registry fields
ALTER TABLE "sources" ADD COLUMN "business_key" TEXT;
ALTER TABLE "sources" ADD COLUMN "primary_url" TEXT;
ALTER TABLE "sources" ADD COLUMN "source_tier" TEXT;
ALTER TABLE "sources" ADD COLUMN "approval_state" TEXT;
ALTER TABLE "sources" ADD COLUMN "risk_level" TEXT;
ALTER TABLE "sources" ADD COLUMN "domain_use" TEXT;
ALTER TABLE "sources" ADD COLUMN "freshness_cadence" TEXT;
ALTER TABLE "sources" ADD COLUMN "permitted_use" TEXT;
ALTER TABLE "sources" ADD COLUMN "prohibited_use" TEXT;
ALTER TABLE "sources" ADD COLUMN "last_reviewed_at" TIMESTAMPTZ;
ALTER TABLE "sources" ADD COLUMN "last_checked_at" TIMESTAMPTZ;

CREATE UNIQUE INDEX "sources_business_key_key" ON "sources"("business_key");
CREATE INDEX "sources_source_tier_idx" ON "sources"("source_tier");
CREATE INDEX "sources_approval_state_idx" ON "sources"("approval_state");

-- AlterTable: citation_records — link to fetch log
ALTER TABLE "citation_records" ADD COLUMN "source_fetch_log_id" UUID;
CREATE INDEX "citation_records_source_fetch_log_id_idx" ON "citation_records"("source_fetch_log_id");

-- CreateTable: source_fetch_logs
CREATE TABLE "source_fetch_logs" (
    "id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "authority_source_id" UUID,
    "business_key" TEXT NOT NULL,
    "fetch_url" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "parser_used" TEXT,
    "excerpt_text" TEXT,
    "raw_payload" JSONB,
    "content_hash" TEXT,
    "fetched_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fetch_status" TEXT NOT NULL,
    "http_status" INTEGER,
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "source_fetch_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "source_fetch_logs_topic_id_idx" ON "source_fetch_logs"("topic_id");
CREATE INDEX "source_fetch_logs_source_id_idx" ON "source_fetch_logs"("source_id");
CREATE INDEX "source_fetch_logs_business_key_idx" ON "source_fetch_logs"("business_key");
CREATE INDEX "source_fetch_logs_fetched_at_idx" ON "source_fetch_logs"("fetched_at");
CREATE INDEX "source_fetch_logs_fetch_status_idx" ON "source_fetch_logs"("fetch_status");

-- CreateTable: source_approval_audits
CREATE TABLE "source_approval_audits" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "from_state" TEXT NOT NULL,
    "to_state" TEXT NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "source_approval_audits_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "source_approval_audits_source_id_idx" ON "source_approval_audits"("source_id");
CREATE INDEX "source_approval_audits_created_at_idx" ON "source_approval_audits"("created_at");

-- AddForeignKey
ALTER TABLE "citation_records" ADD CONSTRAINT "citation_records_source_fetch_log_id_fkey" FOREIGN KEY ("source_fetch_log_id") REFERENCES "source_fetch_logs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "source_fetch_logs" ADD CONSTRAINT "source_fetch_logs_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "source_fetch_logs" ADD CONSTRAINT "source_fetch_logs_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "source_fetch_logs" ADD CONSTRAINT "source_fetch_logs_authority_source_id_fkey" FOREIGN KEY ("authority_source_id") REFERENCES "authority_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "source_approval_audits" ADD CONSTRAINT "source_approval_audits_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "source_approval_audits" ADD CONSTRAINT "source_approval_audits_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
