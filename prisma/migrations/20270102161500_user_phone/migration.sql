-- Link the checkout mobile number to the student account.
ALTER TABLE "User" ADD COLUMN "phone" TEXT;

-- Keep the latest valid checkout number already stored on payment orders.
UPDATE "User" AS u
SET "phone" = latest.phone
FROM (
  SELECT DISTINCT ON ("userId")
    "userId",
    CASE
      WHEN regexp_replace("customerPhone", '\D', '', 'g') ~ '^91[0-9]{10}$'
        THEN right(regexp_replace("customerPhone", '\D', '', 'g'), 10)
      WHEN regexp_replace("customerPhone", '\D', '', 'g') ~ '^[0-9]{10}$'
        THEN regexp_replace("customerPhone", '\D', '', 'g')
      ELSE NULL
    END AS phone
  FROM "PaymentOrder"
  ORDER BY "userId", "createdAt" DESC
) AS latest
WHERE u.id = latest."userId"
  AND latest.phone IS NOT NULL;
