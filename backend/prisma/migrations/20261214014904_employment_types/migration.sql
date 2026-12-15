-- CreateTable
CREATE TABLE "employment_types" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "employment_types_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "employment_types_code_key" ON "employment_types"("code");

-- Seed awal (kode sama dengan nilai employmentType yang selama ini dipakai)
INSERT INTO "employment_types" ("code", "name", "sortOrder", "isActive", "updatedAt") VALUES
('tetap', 'Tetap', 10, true, CURRENT_TIMESTAMP),
('kontrak', 'Kontrak', 20, true, CURRENT_TIMESTAMP),
('harian', 'Harian Lepas', 30, true, CURRENT_TIMESTAMP),
('magang', 'Magang', 40, true, CURRENT_TIMESTAMP);

-- Kode lama di luar daftar awal dibawa sebagai nama=kode agar FK valid di basis data lama
INSERT INTO "employment_types" ("code", "name", "sortOrder", "isActive", "updatedAt")
SELECT DISTINCT "employmentType", "employmentType", 0, true, CURRENT_TIMESTAMP FROM "vacancies"
ON CONFLICT ("code") DO NOTHING;

-- AddForeignKey
ALTER TABLE "vacancies" ADD CONSTRAINT "vacancies_employmentType_fkey" FOREIGN KEY ("employmentType") REFERENCES "employment_types"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
