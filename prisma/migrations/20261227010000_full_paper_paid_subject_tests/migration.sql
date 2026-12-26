-- Full TRE 4 papers on generated tests, plus paid unlock for those papers.

ALTER TABLE "GeneratedTest"
  ADD COLUMN "paperFormat" TEXT NOT NULL DEFAULT 'STANDARD',
  ADD COLUMN "paperLevel" TEXT,
  ADD COLUMN "isPaid" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "pricePaise" INTEGER NOT NULL DEFAULT 900,
  ADD COLUMN "accessDays" INTEGER NOT NULL DEFAULT 30;

ALTER TABLE "PaymentOrder"
  ALTER COLUMN "paidTestId" DROP NOT NULL,
  ADD COLUMN "generatedTestId" TEXT;

CREATE INDEX "PaymentOrder_generatedTestId_status_idx" ON "PaymentOrder"("generatedTestId", "status");

ALTER TABLE "PaymentOrder"
  ADD CONSTRAINT "PaymentOrder_generatedTestId_fkey"
  FOREIGN KEY ("generatedTestId") REFERENCES "GeneratedTest"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "GeneratedTestAccess" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "generatedTestId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GeneratedTestAccess_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GeneratedTestAccess_orderId_key" ON "GeneratedTestAccess"("orderId");
CREATE UNIQUE INDEX "GeneratedTestAccess_userId_generatedTestId_key" ON "GeneratedTestAccess"("userId", "generatedTestId");
CREATE INDEX "GeneratedTestAccess_userId_expiresAt_idx" ON "GeneratedTestAccess"("userId", "expiresAt");

ALTER TABLE "GeneratedTestAccess"
  ADD CONSTRAINT "GeneratedTestAccess_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GeneratedTestAccess"
  ADD CONSTRAINT "GeneratedTestAccess_generatedTestId_fkey"
  FOREIGN KEY ("generatedTestId") REFERENCES "GeneratedTest"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GeneratedTestAccess"
  ADD CONSTRAINT "GeneratedTestAccess_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "PaymentOrder"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
