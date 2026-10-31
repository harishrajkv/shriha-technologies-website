BEGIN;

ALTER TABLE "Project"
    ADD COLUMN "quotationId" TEXT;

CREATE UNIQUE INDEX "Project_quotationId_key" ON "Project"("quotationId");

ALTER TABLE "Project"
    ADD CONSTRAINT "Project_quotationId_fkey"
    FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
