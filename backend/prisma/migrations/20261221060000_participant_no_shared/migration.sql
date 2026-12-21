-- Nomor peserta dipakai bersama oleh seluruh pelamar pada formasi yang sama,
-- sehingga bukan constraint unik; cukup indeks biasa.
DROP INDEX IF EXISTS "applications_participantNo_key";

-- Seragamkan nomor peserta lama menjadi angka saja.
UPDATE "applications"
SET "participantNo" = regexp_replace("participantNo", '[^0-9]', '', 'g')
WHERE "participantNo" IS NOT NULL AND "participantNo" ~ '[^0-9]';

CREATE INDEX "applications_participantNo_idx" ON "applications"("participantNo");
