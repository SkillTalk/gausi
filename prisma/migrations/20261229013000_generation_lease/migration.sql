-- Hold a short lease so a second generate request cannot bill GPT for the same paper.
ALTER TABLE "GeneratedTest"
  ADD COLUMN "generationLeaseUntil" TIMESTAMP(3);
