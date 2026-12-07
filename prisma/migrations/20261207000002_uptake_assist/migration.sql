-- Plan 3.6 (D-052): AssistSuggestion. From prisma migrate diff, less billing's leftover tables (D-054), plus CHECKs.
-- CreateTable
CREATE TABLE "AssistSuggestion" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "useCaseId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "output" TEXT,
    "decision" TEXT NOT NULL,
    "blockerId" UUID,
    "decidedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssistSuggestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssistSuggestion_orgId_idx" ON "AssistSuggestion"("orgId");

-- CreateIndex
CREATE INDEX "AssistSuggestion_useCaseId_idx" ON "AssistSuggestion"("useCaseId");

-- AddForeignKey
ALTER TABLE "AssistSuggestion" ADD CONSTRAINT "AssistSuggestion_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistSuggestion" ADD CONSTRAINT "AssistSuggestion_useCaseId_fkey" FOREIGN KEY ("useCaseId") REFERENCES "UseCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The closed sets, held by the database too.
ALTER TABLE "AssistSuggestion" ADD CONSTRAINT "AssistSuggestion_kind_check" CHECK ("kind" IN ('summary', 'blocker_type'));
ALTER TABLE "AssistSuggestion" ADD CONSTRAINT "AssistSuggestion_source_check" CHECK ("source" IN ('fake', 'template'));
ALTER TABLE "AssistSuggestion" ADD CONSTRAINT "AssistSuggestion_decision_check" CHECK ("decision" IN ('accepted', 'declined'));
