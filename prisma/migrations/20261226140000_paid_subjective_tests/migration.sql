-- Paid subjective tests, Cashfree orders, 30-day access, and submissions.

CREATE TABLE "PaidTest" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "titleHi" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "descriptionHi" TEXT NOT NULL DEFAULT '',
    "descriptionEn" TEXT NOT NULL DEFAULT '',
    "pricePaise" INTEGER NOT NULL DEFAULT 900,
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "accessDays" INTEGER NOT NULL DEFAULT 30,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "PaidTest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PaidTest_slug_key" ON "PaidTest"("slug");
CREATE INDEX "PaidTest_status_createdAt_idx" ON "PaidTest"("status", "createdAt" DESC);

CREATE TABLE "PaidQuestion" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "questionHi" TEXT NOT NULL,
    "questionEn" TEXT NOT NULL,
    "modelAnswerHi" TEXT NOT NULL DEFAULT '',
    "modelAnswerEn" TEXT NOT NULL DEFAULT '',
    "maxMarks" INTEGER NOT NULL DEFAULT 10,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaidQuestion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PaidQuestion_testId_order_key" ON "PaidQuestion"("testId", "order");

CREATE TABLE "PaymentOrder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "paidTestId" TEXT NOT NULL,
    "cashfreeOrderId" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CREATED',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentOrder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PaymentOrder_cashfreeOrderId_key" ON "PaymentOrder"("cashfreeOrderId");
CREATE INDEX "PaymentOrder_userId_createdAt_idx" ON "PaymentOrder"("userId", "createdAt" DESC);
CREATE INDEX "PaymentOrder_paidTestId_status_idx" ON "PaymentOrder"("paidTestId", "status");

CREATE TABLE "PaidAccess" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "paidTestId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaidAccess_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PaidAccess_orderId_key" ON "PaidAccess"("orderId");
CREATE UNIQUE INDEX "PaidAccess_userId_paidTestId_key" ON "PaidAccess"("userId", "paidTestId");
CREATE INDEX "PaidAccess_userId_expiresAt_idx" ON "PaidAccess"("userId", "expiresAt");

CREATE TABLE "PaidSubmission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "paidTestId" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "aiFeedback" JSONB,
    "adminMarks" DOUBLE PRECISION,
    "adminFeedback" TEXT,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "PaidSubmission_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PaidSubmission_userId_submittedAt_idx" ON "PaidSubmission"("userId", "submittedAt" DESC);
CREATE INDEX "PaidSubmission_paidTestId_submittedAt_idx" ON "PaidSubmission"("paidTestId", "submittedAt" DESC);

ALTER TABLE "PaidQuestion" ADD CONSTRAINT "PaidQuestion_testId_fkey" FOREIGN KEY ("testId") REFERENCES "PaidTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentOrder" ADD CONSTRAINT "PaymentOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentOrder" ADD CONSTRAINT "PaymentOrder_paidTestId_fkey" FOREIGN KEY ("paidTestId") REFERENCES "PaidTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaidAccess" ADD CONSTRAINT "PaidAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaidAccess" ADD CONSTRAINT "PaidAccess_paidTestId_fkey" FOREIGN KEY ("paidTestId") REFERENCES "PaidTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaidAccess" ADD CONSTRAINT "PaidAccess_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "PaymentOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaidSubmission" ADD CONSTRAINT "PaidSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaidSubmission" ADD CONSTRAINT "PaidSubmission_paidTestId_fkey" FOREIGN KEY ("paidTestId") REFERENCES "PaidTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
