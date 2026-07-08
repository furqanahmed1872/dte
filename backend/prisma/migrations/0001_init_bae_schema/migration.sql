-- W01-BAE: Initial schema — 17 core entities + 7 AKR entities
-- Source: Data Dictionary + AKR Addendum | PostgreSQL 15

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "user_name" TEXT NOT NULL,
    "role_type" TEXT NOT NULL,
    "permission_level" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "active_flag" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_states" (
    "id" UUID NOT NULL,
    "workflow_name" TEXT NOT NULL,
    "workflow_stage" TEXT NOT NULL,
    "status_color" TEXT,
    "escalation_required_flag" BOOLEAN NOT NULL DEFAULT false,
    "approval_required_flag" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaigns" (
    "id" UUID NOT NULL,
    "campaign_name" TEXT NOT NULL,
    "campaign_type" TEXT NOT NULL,
    "campaign_objective" TEXT,
    "start_date" DATE,
    "end_date" DATE,
    "campaign_status" TEXT NOT NULL,
    "target_audience" TEXT,
    "associated_service_line" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sources" (
    "id" UUID NOT NULL,
    "source_name" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "source_url" TEXT,
    "source_classification" TEXT,
    "source_reliability_level" TEXT NOT NULL,
    "source_summary" TEXT,
    "jurisdiction_scope" TEXT,
    "freshness_status" TEXT,
    "contradiction_status" TEXT DEFAULT 'NOT_REVIEWED',
    "use_restriction" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topics" (
    "id" UUID NOT NULL,
    "topic_title" TEXT NOT NULL,
    "topic_type" TEXT NOT NULL,
    "source_reference_id" UUID,
    "source_url" TEXT,
    "topic_summary" TEXT,
    "financial_relevance" TEXT,
    "suggested_angle" TEXT,
    "target_audience" TEXT,
    "authority_score" DECIMAL(5,2),
    "seo_score" DECIMAL(5,2),
    "urgency_score" DECIMAL(5,2),
    "status" TEXT NOT NULL,
    "source_origin" TEXT,
    "source_reliability" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topic_sources" (
    "topic_id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topic_sources_pkey" PRIMARY KEY ("topic_id","source_id")
);

-- CreateTable
CREATE TABLE "topic_campaigns" (
    "topic_id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topic_campaigns_pkey" PRIMARY KEY ("topic_id","campaign_id")
);

-- CreateTable
CREATE TABLE "destinations" (
    "id" UUID NOT NULL,
    "destination_type" TEXT NOT NULL,
    "destination_name" TEXT NOT NULL,
    "destination_url" TEXT NOT NULL,
    "destination_status" TEXT NOT NULL,
    "associated_service_line" TEXT,
    "seo_cluster" TEXT,
    "campaign_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "destinations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctas" (
    "id" UUID NOT NULL,
    "cta_text" TEXT NOT NULL,
    "cta_type" TEXT NOT NULL,
    "cta_objective" TEXT,
    "destination_id" UUID NOT NULL,
    "campaign_id" UUID,
    "tracking_code" TEXT,
    "risk_level" TEXT NOT NULL,
    "approval_required" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ctas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_assets" (
    "id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "campaign_id" UUID,
    "content_type" TEXT NOT NULL,
    "content_title" TEXT NOT NULL,
    "content_summary" TEXT,
    "content_body" TEXT,
    "platform_strategy" TEXT,
    "tone_classification" TEXT,
    "cta_id" UUID,
    "destination_id" UUID,
    "workflow_state_id" UUID,
    "risk_level" TEXT NOT NULL,
    "approval_required" BOOLEAN NOT NULL DEFAULT true,
    "version_number" INTEGER NOT NULL DEFAULT 1,
    "archived_flag" BOOLEAN NOT NULL DEFAULT false,
    "evidence_packet_id" UUID,
    "claim_map_id" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "content_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" UUID NOT NULL,
    "asset_type" TEXT NOT NULL,
    "asset_name" TEXT NOT NULL,
    "asset_location" TEXT NOT NULL,
    "approval_status" TEXT NOT NULL,
    "usage_restriction" TEXT,
    "uploaded_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_packs" (
    "id" UUID NOT NULL,
    "content_id" UUID NOT NULL,
    "platform_name" TEXT NOT NULL,
    "platform_copy" TEXT,
    "image_asset_id" UUID,
    "video_asset_id" UUID,
    "cta_id" UUID,
    "destination_id" UUID,
    "schedule_status" TEXT NOT NULL,
    "publish_status" TEXT NOT NULL,
    "scheduled_at" TIMESTAMPTZ,
    "published_at" TIMESTAMPTZ,
    "platform_url" TEXT,
    "analytics_status" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_packs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_records" (
    "id" UUID NOT NULL,
    "content_id" UUID NOT NULL,
    "platform_pack_id" UUID,
    "approver_user_id" UUID,
    "approval_status" TEXT NOT NULL,
    "approval_notes" TEXT,
    "revision_required_flag" BOOLEAN NOT NULL DEFAULT false,
    "approved_version" INTEGER,
    "approved_at" TIMESTAMPTZ,
    "evidence_packet_id" UUID,
    "release_support_status" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "approval_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "publication_records" (
    "id" UUID NOT NULL,
    "platform_pack_id" UUID NOT NULL,
    "platform_name" TEXT NOT NULL,
    "publish_status" TEXT NOT NULL,
    "published_at" TIMESTAMPTZ,
    "scheduler_reference" TEXT,
    "platform_post_url" TEXT,
    "error_status" TEXT,
    "retry_status" TEXT,
    "archived_flag" BOOLEAN NOT NULL DEFAULT false,
    "evidence_packet_id" UUID,
    "approval_id" UUID,
    "replay_metadata" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "publication_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_events" (
    "id" UUID NOT NULL,
    "content_id" UUID,
    "platform_pack_id" UUID,
    "event_type" TEXT NOT NULL,
    "event_source" TEXT,
    "metric_value" DECIMAL(18,4),
    "event_timestamp" TIMESTAMPTZ NOT NULL,
    "session_identifier" TEXT,
    "tracking_reference" TEXT,
    "destination_id" UUID,
    "evidence_packet_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" UUID NOT NULL,
    "lead_source" TEXT NOT NULL,
    "originating_content_id" UUID,
    "originating_platform" TEXT,
    "originating_cta" TEXT,
    "lead_name" TEXT,
    "lead_email" TEXT,
    "lead_phone" TEXT,
    "service_interest" TEXT,
    "lead_status" TEXT NOT NULL,
    "crm_reference_id" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consultations" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "consultation_type" TEXT NOT NULL,
    "consultation_date" TIMESTAMPTZ,
    "consultation_status" TEXT NOT NULL,
    "service_interest" TEXT,
    "assigned_owner" TEXT,
    "notes" TEXT,
    "outcome_status" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "consultations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "error_event_logs" (
    "id" UUID NOT NULL,
    "related_entity_type" TEXT NOT NULL,
    "related_entity_id" UUID NOT NULL,
    "error_type" TEXT NOT NULL,
    "error_message" TEXT NOT NULL,
    "recovery_status" TEXT NOT NULL,
    "failure_classification" TEXT,
    "escalation_severity" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ,

    CONSTRAINT "error_event_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kpi_snapshots" (
    "id" UUID NOT NULL,
    "snapshot_period" TEXT NOT NULL,
    "kpi_category" TEXT NOT NULL,
    "metric_name" TEXT NOT NULL,
    "metric_value" DECIMAL(18,4) NOT NULL,
    "metric_source" TEXT,
    "generated_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kpi_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "authority_sources" (
    "id" UUID NOT NULL,
    "business_key" TEXT NOT NULL,
    "source_id" UUID NOT NULL,
    "source_name" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "authority_level" TEXT NOT NULL,
    "source_reliability_level" TEXT NOT NULL,
    "jurisdiction_scope" TEXT NOT NULL,
    "publication_date" DATE,
    "freshness_date" DATE NOT NULL,
    "retrieval_reference" TEXT NOT NULL,
    "source_summary" TEXT NOT NULL,
    "source_use_restriction" TEXT NOT NULL,
    "contradiction_status" TEXT NOT NULL DEFAULT 'NOT_REVIEWED',
    "reviewer_reference" UUID,
    "workflow_state" TEXT NOT NULL,
    "approval_state" TEXT NOT NULL,
    "synchronization_state" TEXT NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "authority_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_packets" (
    "id" UUID NOT NULL,
    "business_key" TEXT NOT NULL,
    "runtime_packet_id" TEXT NOT NULL,
    "topic_id" UUID,
    "topic_intake_id" TEXT,
    "source_intake_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "content_id" TEXT,
    "evidence_packet_type" TEXT NOT NULL,
    "authority_level_summary" TEXT NOT NULL,
    "confidence_classification" TEXT NOT NULL,
    "jurisdiction_scope" TEXT NOT NULL,
    "freshness_status" TEXT NOT NULL,
    "claim_use_boundary" TEXT NOT NULL,
    "contradiction_status" TEXT NOT NULL DEFAULT 'NOT_REVIEWED',
    "review_required_flag" BOOLEAN NOT NULL DEFAULT false,
    "reviewer_reference" UUID,
    "workflow_state" TEXT NOT NULL,
    "approval_state" TEXT NOT NULL,
    "synchronization_state" TEXT NOT NULL,
    "version_reference" TEXT NOT NULL,
    "replay_metadata" JSONB NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "evidence_packets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_packet_authority_sources" (
    "evidence_packet_id" UUID NOT NULL,
    "authority_source_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_packet_authority_sources_pkey" PRIMARY KEY ("evidence_packet_id","authority_source_id")
);

-- CreateTable
CREATE TABLE "citation_records" (
    "id" UUID NOT NULL,
    "business_key" TEXT NOT NULL,
    "evidence_packet_id" UUID NOT NULL,
    "authority_source_id" UUID NOT NULL,
    "claim_id" TEXT,
    "claim_map_id" TEXT,
    "citation_type" TEXT NOT NULL,
    "support_sufficiency" TEXT NOT NULL,
    "source_excerpt_summary" TEXT NOT NULL,
    "reviewer_reference" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "citation_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "confidence_classifications" (
    "id" UUID NOT NULL,
    "business_key" TEXT NOT NULL,
    "evidence_packet_id" UUID NOT NULL,
    "confidence_level" TEXT NOT NULL,
    "confidence_basis" TEXT NOT NULL,
    "claim_use_effect" TEXT NOT NULL,
    "reviewer_reference" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "confidence_classifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jurisdiction_classifications" (
    "id" UUID NOT NULL,
    "business_key" TEXT NOT NULL,
    "authority_source_id" UUID,
    "evidence_packet_id" UUID,
    "jurisdiction_type" TEXT NOT NULL,
    "jurisdiction_detail" TEXT,
    "jurisdiction_claim_allowed" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jurisdiction_classifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_freshness_records" (
    "id" UUID NOT NULL,
    "business_key" TEXT NOT NULL,
    "authority_source_id" UUID NOT NULL,
    "freshness_date" DATE NOT NULL,
    "freshness_status" TEXT NOT NULL,
    "review_due_date" DATE,
    "refresh_owner" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "source_freshness_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_certifications" (
    "id" UUID NOT NULL,
    "business_key" TEXT NOT NULL,
    "evidence_packet_id" UUID NOT NULL,
    "reviewer_user_id" UUID NOT NULL,
    "review_scope" TEXT NOT NULL,
    "review_decision" TEXT NOT NULL,
    "review_notes" TEXT NOT NULL,
    "approval_reference" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_certifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "workflow_states_workflow_stage_idx" ON "workflow_states"("workflow_stage");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_states_workflow_name_workflow_stage_key" ON "workflow_states"("workflow_name", "workflow_stage");

-- CreateIndex
CREATE INDEX "campaigns_campaign_status_idx" ON "campaigns"("campaign_status");

-- CreateIndex
CREATE INDEX "sources_source_type_idx" ON "sources"("source_type");

-- CreateIndex
CREATE INDEX "sources_source_reliability_level_idx" ON "sources"("source_reliability_level");

-- CreateIndex
CREATE INDEX "topics_status_idx" ON "topics"("status");

-- CreateIndex
CREATE INDEX "topics_created_at_idx" ON "topics"("created_at");

-- CreateIndex
CREATE INDEX "destinations_destination_status_idx" ON "destinations"("destination_status");

-- CreateIndex
CREATE INDEX "ctas_tracking_code_idx" ON "ctas"("tracking_code");

-- CreateIndex
CREATE INDEX "content_assets_topic_id_idx" ON "content_assets"("topic_id");

-- CreateIndex
CREATE INDEX "content_assets_workflow_state_id_idx" ON "content_assets"("workflow_state_id");

-- CreateIndex
CREATE INDEX "content_assets_archived_flag_idx" ON "content_assets"("archived_flag");

-- CreateIndex
CREATE INDEX "media_assets_approval_status_idx" ON "media_assets"("approval_status");

-- CreateIndex
CREATE INDEX "platform_packs_content_id_idx" ON "platform_packs"("content_id");

-- CreateIndex
CREATE INDEX "platform_packs_publish_status_idx" ON "platform_packs"("publish_status");

-- CreateIndex
CREATE INDEX "platform_packs_scheduled_at_idx" ON "platform_packs"("scheduled_at");

-- CreateIndex
CREATE INDEX "approval_records_content_id_idx" ON "approval_records"("content_id");

-- CreateIndex
CREATE INDEX "approval_records_approval_status_idx" ON "approval_records"("approval_status");

-- CreateIndex
CREATE INDEX "publication_records_platform_pack_id_idx" ON "publication_records"("platform_pack_id");

-- CreateIndex
CREATE INDEX "publication_records_publish_status_idx" ON "publication_records"("publish_status");

-- CreateIndex
CREATE INDEX "analytics_events_event_type_idx" ON "analytics_events"("event_type");

-- CreateIndex
CREATE INDEX "analytics_events_event_timestamp_idx" ON "analytics_events"("event_timestamp");

-- CreateIndex
CREATE INDEX "analytics_events_content_id_idx" ON "analytics_events"("content_id");

-- CreateIndex
CREATE INDEX "leads_lead_status_idx" ON "leads"("lead_status");

-- CreateIndex
CREATE INDEX "leads_lead_email_idx" ON "leads"("lead_email");

-- CreateIndex
CREATE INDEX "consultations_lead_id_idx" ON "consultations"("lead_id");

-- CreateIndex
CREATE INDEX "consultations_consultation_status_idx" ON "consultations"("consultation_status");

-- CreateIndex
CREATE INDEX "error_event_logs_related_entity_type_related_entity_id_idx" ON "error_event_logs"("related_entity_type", "related_entity_id");

-- CreateIndex
CREATE INDEX "error_event_logs_recovery_status_idx" ON "error_event_logs"("recovery_status");

-- CreateIndex
CREATE INDEX "error_event_logs_failure_classification_idx" ON "error_event_logs"("failure_classification");

-- CreateIndex
CREATE INDEX "kpi_snapshots_snapshot_period_idx" ON "kpi_snapshots"("snapshot_period");

-- CreateIndex
CREATE INDEX "kpi_snapshots_kpi_category_metric_name_idx" ON "kpi_snapshots"("kpi_category", "metric_name");

-- CreateIndex
CREATE UNIQUE INDEX "authority_sources_business_key_key" ON "authority_sources"("business_key");

-- CreateIndex
CREATE UNIQUE INDEX "authority_sources_source_id_key" ON "authority_sources"("source_id");

-- CreateIndex
CREATE INDEX "authority_sources_authority_level_idx" ON "authority_sources"("authority_level");

-- CreateIndex
CREATE INDEX "authority_sources_workflow_state_idx" ON "authority_sources"("workflow_state");

-- CreateIndex
CREATE INDEX "authority_sources_approval_state_idx" ON "authority_sources"("approval_state");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_packets_business_key_key" ON "evidence_packets"("business_key");

-- CreateIndex
CREATE INDEX "evidence_packets_topic_id_idx" ON "evidence_packets"("topic_id");

-- CreateIndex
CREATE INDEX "evidence_packets_workflow_state_idx" ON "evidence_packets"("workflow_state");

-- CreateIndex
CREATE INDEX "evidence_packets_confidence_classification_idx" ON "evidence_packets"("confidence_classification");

-- CreateIndex
CREATE INDEX "evidence_packets_freshness_status_idx" ON "evidence_packets"("freshness_status");

-- CreateIndex
CREATE UNIQUE INDEX "citation_records_business_key_key" ON "citation_records"("business_key");

-- CreateIndex
CREATE INDEX "citation_records_evidence_packet_id_idx" ON "citation_records"("evidence_packet_id");

-- CreateIndex
CREATE INDEX "citation_records_support_sufficiency_idx" ON "citation_records"("support_sufficiency");

-- CreateIndex
CREATE UNIQUE INDEX "confidence_classifications_business_key_key" ON "confidence_classifications"("business_key");

-- CreateIndex
CREATE INDEX "confidence_classifications_evidence_packet_id_idx" ON "confidence_classifications"("evidence_packet_id");

-- CreateIndex
CREATE UNIQUE INDEX "jurisdiction_classifications_business_key_key" ON "jurisdiction_classifications"("business_key");

-- CreateIndex
CREATE INDEX "jurisdiction_classifications_jurisdiction_type_idx" ON "jurisdiction_classifications"("jurisdiction_type");

-- CreateIndex
CREATE UNIQUE INDEX "source_freshness_records_business_key_key" ON "source_freshness_records"("business_key");

-- CreateIndex
CREATE INDEX "source_freshness_records_authority_source_id_idx" ON "source_freshness_records"("authority_source_id");

-- CreateIndex
CREATE INDEX "source_freshness_records_freshness_status_idx" ON "source_freshness_records"("freshness_status");

-- CreateIndex
CREATE UNIQUE INDEX "review_certifications_business_key_key" ON "review_certifications"("business_key");

-- CreateIndex
CREATE INDEX "review_certifications_evidence_packet_id_idx" ON "review_certifications"("evidence_packet_id");

-- CreateIndex
CREATE INDEX "review_certifications_review_decision_idx" ON "review_certifications"("review_decision");

-- AddForeignKey
ALTER TABLE "topics" ADD CONSTRAINT "topics_source_reference_id_fkey" FOREIGN KEY ("source_reference_id") REFERENCES "sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topics" ADD CONSTRAINT "topics_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_sources" ADD CONSTRAINT "topic_sources_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_sources" ADD CONSTRAINT "topic_sources_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_campaigns" ADD CONSTRAINT "topic_campaigns_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_campaigns" ADD CONSTRAINT "topic_campaigns_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "destinations" ADD CONSTRAINT "destinations_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctas" ADD CONSTRAINT "ctas_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctas" ADD CONSTRAINT "ctas_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_assets" ADD CONSTRAINT "content_assets_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_assets" ADD CONSTRAINT "content_assets_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_assets" ADD CONSTRAINT "content_assets_cta_id_fkey" FOREIGN KEY ("cta_id") REFERENCES "ctas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_assets" ADD CONSTRAINT "content_assets_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_assets" ADD CONSTRAINT "content_assets_workflow_state_id_fkey" FOREIGN KEY ("workflow_state_id") REFERENCES "workflow_states"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_assets" ADD CONSTRAINT "content_assets_evidence_packet_id_fkey" FOREIGN KEY ("evidence_packet_id") REFERENCES "evidence_packets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_packs" ADD CONSTRAINT "platform_packs_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "content_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_packs" ADD CONSTRAINT "platform_packs_image_asset_id_fkey" FOREIGN KEY ("image_asset_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_packs" ADD CONSTRAINT "platform_packs_video_asset_id_fkey" FOREIGN KEY ("video_asset_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_packs" ADD CONSTRAINT "platform_packs_cta_id_fkey" FOREIGN KEY ("cta_id") REFERENCES "ctas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_packs" ADD CONSTRAINT "platform_packs_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_records" ADD CONSTRAINT "approval_records_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "content_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_records" ADD CONSTRAINT "approval_records_platform_pack_id_fkey" FOREIGN KEY ("platform_pack_id") REFERENCES "platform_packs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_records" ADD CONSTRAINT "approval_records_approver_user_id_fkey" FOREIGN KEY ("approver_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_records" ADD CONSTRAINT "approval_records_evidence_packet_id_fkey" FOREIGN KEY ("evidence_packet_id") REFERENCES "evidence_packets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publication_records" ADD CONSTRAINT "publication_records_platform_pack_id_fkey" FOREIGN KEY ("platform_pack_id") REFERENCES "platform_packs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publication_records" ADD CONSTRAINT "publication_records_evidence_packet_id_fkey" FOREIGN KEY ("evidence_packet_id") REFERENCES "evidence_packets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publication_records" ADD CONSTRAINT "publication_records_approval_id_fkey" FOREIGN KEY ("approval_id") REFERENCES "approval_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "content_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_platform_pack_id_fkey" FOREIGN KEY ("platform_pack_id") REFERENCES "platform_packs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_evidence_packet_id_fkey" FOREIGN KEY ("evidence_packet_id") REFERENCES "evidence_packets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_originating_content_id_fkey" FOREIGN KEY ("originating_content_id") REFERENCES "content_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultations" ADD CONSTRAINT "consultations_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "authority_sources" ADD CONSTRAINT "authority_sources_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "authority_sources" ADD CONSTRAINT "authority_sources_reviewer_reference_fkey" FOREIGN KEY ("reviewer_reference") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_packets" ADD CONSTRAINT "evidence_packets_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_packets" ADD CONSTRAINT "evidence_packets_reviewer_reference_fkey" FOREIGN KEY ("reviewer_reference") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_packet_authority_sources" ADD CONSTRAINT "evidence_packet_authority_sources_evidence_packet_id_fkey" FOREIGN KEY ("evidence_packet_id") REFERENCES "evidence_packets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_packet_authority_sources" ADD CONSTRAINT "evidence_packet_authority_sources_authority_source_id_fkey" FOREIGN KEY ("authority_source_id") REFERENCES "authority_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "citation_records" ADD CONSTRAINT "citation_records_evidence_packet_id_fkey" FOREIGN KEY ("evidence_packet_id") REFERENCES "evidence_packets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "citation_records" ADD CONSTRAINT "citation_records_authority_source_id_fkey" FOREIGN KEY ("authority_source_id") REFERENCES "authority_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "citation_records" ADD CONSTRAINT "citation_records_reviewer_reference_fkey" FOREIGN KEY ("reviewer_reference") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "confidence_classifications" ADD CONSTRAINT "confidence_classifications_evidence_packet_id_fkey" FOREIGN KEY ("evidence_packet_id") REFERENCES "evidence_packets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "confidence_classifications" ADD CONSTRAINT "confidence_classifications_reviewer_reference_fkey" FOREIGN KEY ("reviewer_reference") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jurisdiction_classifications" ADD CONSTRAINT "jurisdiction_classifications_authority_source_id_fkey" FOREIGN KEY ("authority_source_id") REFERENCES "authority_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jurisdiction_classifications" ADD CONSTRAINT "jurisdiction_classifications_evidence_packet_id_fkey" FOREIGN KEY ("evidence_packet_id") REFERENCES "evidence_packets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_freshness_records" ADD CONSTRAINT "source_freshness_records_authority_source_id_fkey" FOREIGN KEY ("authority_source_id") REFERENCES "authority_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_freshness_records" ADD CONSTRAINT "source_freshness_records_refresh_owner_fkey" FOREIGN KEY ("refresh_owner") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_certifications" ADD CONSTRAINT "review_certifications_evidence_packet_id_fkey" FOREIGN KEY ("evidence_packet_id") REFERENCES "evidence_packets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_certifications" ADD CONSTRAINT "review_certifications_reviewer_user_id_fkey" FOREIGN KEY ("reviewer_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_certifications" ADD CONSTRAINT "review_certifications_approval_reference_fkey" FOREIGN KEY ("approval_reference") REFERENCES "approval_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

