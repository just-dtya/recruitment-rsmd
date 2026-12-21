-- Kode angka pendidikan untuk nomor peserta; boleh sama untuk beberapa jenjang
-- (mis. 1 = SMA & D1, 2 = D2 & D3).
ALTER TABLE "education_levels" ADD COLUMN "participantCode" VARCHAR(3);

-- Isi awal dari urutan tampil yang sudah dikelompokkan (1, 2, 3, ...).
UPDATE "education_levels"
SET "participantCode" = NULLIF(LEFT(regexp_replace("sortOrder"::text, '[^0-9]', '', 'g'), 3), '')
WHERE "participantCode" IS NULL;

-- Hitung ulang nomor peserta lamaran yang sudah terkirim agar memakai kode angka baru.
UPDATE "applications" a
SET "participantNo" = (
  SELECT
    regexp_replace(split_part(v."formationCode", '-', 1), '[^0-9]', '', 'g') ||
    regexp_replace(split_part(v."formationCode", '-', 2), '[^0-9]', '', 'g') ||
    COALESCE(
      NULLIF(regexp_replace(el."participantCode", '[^0-9]', '', 'g'), ''),
      NULLIF(regexp_replace(split_part(v."formationCode", '-', 3), '[^0-9]', '', 'g'), ''),
      el."sortOrder"::text
    ) ||
    regexp_replace(split_part(v."formationCode", '-', 4), '[^0-9]', '', 'g')
  FROM "vacancies" v
  LEFT JOIN "education_levels" el ON el.id = v."educationLevelId"
  WHERE v.id = a."vacancyId" AND v."formationCode" IS NOT NULL
)
WHERE a."participantNo" IS NOT NULL;
