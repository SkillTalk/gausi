-- Track the successful-purchase email so webhook retries do not send it twice.
ALTER TABLE "PaymentOrder" ADD COLUMN "receiptEmailSentAt" TIMESTAMP(3);
