-- Treated areas become free text. Existing enum values are converted to their Portuguese labels.
ALTER TABLE "treatment_sessions" ADD COLUMN "treated_areas_text" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "treatment_sessions" s
SET "treated_areas_text" = COALESCE((
  SELECT array_agg(
    CASE t.v
      WHEN 'FOREHEAD' THEN 'Testa'
      WHEN 'GLABELLA' THEN 'Glabela'
      WHEN 'EYES' THEN 'Olhos'
      WHEN 'NOSE' THEN 'Nariz'
      WHEN 'CHEEKS' THEN 'Bochechas'
      WHEN 'LIPS' THEN 'Lábios'
      WHEN 'CHIN' THEN 'Queixo'
      WHEN 'JAWLINE' THEN 'Mandíbula'
      WHEN 'NECK' THEN 'Pescoço'
      WHEN 'FULL_FACE' THEN 'Rosto inteiro'
      WHEN 'BODY' THEN 'Corporal'
      ELSE t.v
    END ORDER BY t.ord)
  FROM unnest(s."treated_areas"::TEXT[]) WITH ORDINALITY AS t(v, ord)
), ARRAY[]::TEXT[]);

ALTER TABLE "treatment_sessions" DROP COLUMN "treated_areas";
ALTER TABLE "treatment_sessions" RENAME COLUMN "treated_areas_text" TO "treated_areas";
DROP TYPE "FaceRegion";

-- The protocol field is no longer used.
DROP INDEX IF EXISTS "treatment_sessions_clinic_id_protocol_idx";
ALTER TABLE "treatment_sessions" DROP COLUMN "protocol";
