-- Keep a finished GPT batch response so a failed check or interrupted request
-- can reuse it instead of billing the same batch again.
CREATE TABLE "GeneratedBatchOutput" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "batchIndex" INTEGER NOT NULL,
    "rawJson" TEXT NOT NULL,
    "acceptedJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GeneratedBatchOutput_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GeneratedBatchOutput_testId_batchIndex_key" ON "GeneratedBatchOutput"("testId", "batchIndex");
CREATE INDEX "GeneratedBatchOutput_testId_idx" ON "GeneratedBatchOutput"("testId");

ALTER TABLE "GeneratedBatchOutput"
  ADD CONSTRAINT "GeneratedBatchOutput_testId_fkey"
  FOREIGN KEY ("testId") REFERENCES "GeneratedTest"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
