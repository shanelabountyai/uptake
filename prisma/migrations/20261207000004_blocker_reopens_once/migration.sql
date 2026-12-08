-- PRD-01 R3a (D-092): a resolved blocker can be reopened once, so two writers racing a reopen are refused by the
-- database as well as by the engine's ALREADY_REOPENED. Checked first: no existing data reopens one blocker twice.
-- CreateIndex
CREATE UNIQUE INDEX "Blocker_reopensId_key" ON "Blocker"("reopensId");
