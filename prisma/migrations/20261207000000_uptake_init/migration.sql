-- uptake Phase 2: its own tables (prisma migrate diff, with billing's DROPs left out: removing billing's tables is not this phase's change).

-- CreateTable
CREATE TABLE "UseCase" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "businessOwnerId" UUID,
    "sponsorId" UUID,
    "stage" TEXT NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "UseCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageChange" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "useCaseId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "from" TEXT,
    "to" TEXT NOT NULL,
    "effectiveOn" DATE NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "actorId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StageChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RosterEntry" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "useCaseId" UUID NOT NULL,
    "personName" TEXT NOT NULL,
    "userId" UUID,
    "addedOn" DATE NOT NULL,
    "removedOn" DATE,
    "trainedOn" DATE,
    "trainingRecordedById" UUID,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "RosterEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckIn" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "useCaseId" UUID NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "activeCount" INTEGER NOT NULL,
    "note" TEXT NOT NULL,
    "recordedOn" DATE NOT NULL,
    "byOwner" BOOLEAN NOT NULL,
    "supersedesId" UUID,
    "authorId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Blocker" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "useCaseId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT,
    "openedOn" DATE NOT NULL,
    "resolvedOn" DATE,
    "reopensId" UUID,
    "openedById" UUID NOT NULL,
    "resolvedById" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Blocker_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UseCase_orgId_idx" ON "UseCase"("orgId");

-- CreateIndex
CREATE INDEX "StageChange_orgId_idx" ON "StageChange"("orgId");

-- CreateIndex
CREATE UNIQUE INDEX "StageChange_useCaseId_sequence_key" ON "StageChange"("useCaseId", "sequence");

-- CreateIndex
CREATE INDEX "RosterEntry_orgId_idx" ON "RosterEntry"("orgId");

-- CreateIndex
CREATE INDEX "RosterEntry_useCaseId_idx" ON "RosterEntry"("useCaseId");

-- CreateIndex
CREATE UNIQUE INDEX "CheckIn_supersedesId_key" ON "CheckIn"("supersedesId");

-- CreateIndex
CREATE INDEX "CheckIn_orgId_idx" ON "CheckIn"("orgId");

-- CreateIndex
CREATE INDEX "CheckIn_useCaseId_idx" ON "CheckIn"("useCaseId");

-- CreateIndex
CREATE INDEX "Blocker_orgId_idx" ON "Blocker"("orgId");

-- CreateIndex
CREATE INDEX "Blocker_useCaseId_idx" ON "Blocker"("useCaseId");

-- AddForeignKey
ALTER TABLE "UseCase" ADD CONSTRAINT "UseCase_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageChange" ADD CONSTRAINT "StageChange_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageChange" ADD CONSTRAINT "StageChange_useCaseId_fkey" FOREIGN KEY ("useCaseId") REFERENCES "UseCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterEntry" ADD CONSTRAINT "RosterEntry_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterEntry" ADD CONSTRAINT "RosterEntry_useCaseId_fkey" FOREIGN KEY ("useCaseId") REFERENCES "UseCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_useCaseId_fkey" FOREIGN KEY ("useCaseId") REFERENCES "UseCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_supersedesId_fkey" FOREIGN KEY ("supersedesId") REFERENCES "CheckIn"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Blocker" ADD CONSTRAINT "Blocker_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Blocker" ADD CONSTRAINT "Blocker_useCaseId_fkey" FOREIGN KEY ("useCaseId") REFERENCES "UseCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Blocker" ADD CONSTRAINT "Blocker_reopensId_fkey" FOREIGN KEY ("reopensId") REFERENCES "Blocker"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;


-- Facts the database can hold itself.
ALTER TABLE "UseCase" ADD CONSTRAINT "UseCase_stage_check" CHECK ("stage" IN ('idea', 'pilot', 'scaling', 'in_use', 'stalled', 'retired'));
ALTER TABLE "StageChange" ADD CONSTRAINT "StageChange_to_check" CHECK ("to" IN ('idea', 'pilot', 'scaling', 'in_use', 'stalled', 'retired'));
ALTER TABLE "StageChange" ADD CONSTRAINT "StageChange_from_check" CHECK ("from" IS NULL OR "from" IN ('idea', 'pilot', 'scaling', 'in_use', 'stalled', 'retired'));
ALTER TABLE "StageChange" ADD CONSTRAINT "StageChange_sequence_check" CHECK ("sequence" >= 1);
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_activeCount_check" CHECK ("activeCount" >= 0);

-- AC-9: StageChange and CheckIn are append-only. The one exception is the whole workspace's deletion (PRD §11): the
-- cascade from "Org" deletes rows whose org is already gone, and only those. TRUNCATE is left alone, as for AuditEvent's
-- row trigger, so tests can empty the tables.
CREATE FUNCTION uptake_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM "Org" WHERE "id" = OLD."orgId") THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER "StageChange_append_only" BEFORE UPDATE OR DELETE ON "StageChange" FOR EACH ROW EXECUTE FUNCTION uptake_append_only();
CREATE TRIGGER "CheckIn_append_only" BEFORE UPDATE OR DELETE ON "CheckIn" FOR EACH ROW EXECUTE FUNCTION uptake_append_only();
