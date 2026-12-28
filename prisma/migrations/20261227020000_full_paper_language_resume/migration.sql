-- Persist the qualifying language so a paused full-paper generation can resume.
ALTER TABLE "GeneratedTest"
  ADD COLUMN "paperLanguage" TEXT;
