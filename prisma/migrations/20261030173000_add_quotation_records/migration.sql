BEGIN;

CREATE TABLE "Quotation" (
    "id" TEXT NOT NULL,
    "quoteRequestId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'offered',
    "currency" TEXT NOT NULL DEFAULT 'GBP',
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "terms" TEXT NOT NULL,
    "offeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "acceptedById" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Quotation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "QuotationLineItem" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "lineTotal" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuotationLineItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Quotation_idempotencyKey_key" ON "Quotation"("idempotencyKey");
CREATE INDEX "Quotation_quoteRequestId_status_idx" ON "Quotation"("quoteRequestId", "status");
CREATE INDEX "Quotation_status_expiresAt_idx" ON "Quotation"("status", "expiresAt");
CREATE INDEX "Quotation_acceptedById_acceptedAt_idx" ON "Quotation"("acceptedById", "acceptedAt");
CREATE INDEX "Quotation_rejectedById_rejectedAt_idx" ON "Quotation"("rejectedById", "rejectedAt");
CREATE UNIQUE INDEX "Quotation_quoteRequestId_revision_key" ON "Quotation"("quoteRequestId", "revision");
CREATE INDEX "QuotationLineItem_quotationId_idx" ON "QuotationLineItem"("quotationId");
CREATE UNIQUE INDEX "QuotationLineItem_quotationId_position_key" ON "QuotationLineItem"("quotationId", "position");

ALTER TABLE "Quotation"
    ADD CONSTRAINT "Quotation_quoteRequestId_fkey"
    FOREIGN KEY ("quoteRequestId") REFERENCES "QuoteRequest"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Quotation"
    ADD CONSTRAINT "Quotation_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Quotation"
    ADD CONSTRAINT "Quotation_acceptedById_fkey"
    FOREIGN KEY ("acceptedById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Quotation"
    ADD CONSTRAINT "Quotation_rejectedById_fkey"
    FOREIGN KEY ("rejectedById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "QuotationLineItem"
    ADD CONSTRAINT "QuotationLineItem_quotationId_fkey"
    FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
