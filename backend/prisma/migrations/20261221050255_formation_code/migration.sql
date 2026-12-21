-- AlterTable
ALTER TABLE "positions" ADD COLUMN     "positionCode" VARCHAR(3) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "vacancies" ADD COLUMN     "educationLevelId" INTEGER,
ADD COLUMN     "formationCode" VARCHAR(40);

-- AlterTable
ALTER TABLE "applications" ADD COLUMN     "participantNo" VARCHAR(60);

-- CreateTable
CREATE TABLE "formation_code_settings" (
    "id" SERIAL NOT NULL,
    "hospitalCode" VARCHAR(20) NOT NULL,
    "nextSequence" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "formation_code_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "formation_code_settings_hospitalCode_key" ON "formation_code_settings"("hospitalCode");

-- CreateIndex
CREATE UNIQUE INDEX "positions_positionCode_key" ON "positions"("positionCode");

-- CreateIndex
CREATE UNIQUE INDEX "vacancies_formationCode_key" ON "vacancies"("formationCode");

-- CreateIndex
CREATE UNIQUE INDEX "applications_participantNo_key" ON "applications"("participantNo");

-- AddForeignKey
ALTER TABLE "vacancies" ADD CONSTRAINT "vacancies_educationLevelId_fkey" FOREIGN KEY ("educationLevelId") REFERENCES "education_levels"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Seed awal pengaturan kode RSUD (counter berikutnya mulai 1)
INSERT INTO "formation_code_settings" ("hospitalCode", "nextSequence", "updatedAt")
VALUES ('RSUD', 1, CURRENT_TIMESTAMP)
ON CONFLICT ("hospitalCode") DO NOTHING;