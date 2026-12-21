import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

const permissions = [
  ['vacancy.manage', 'Kelola lowongan dan tahapan seleksi'],
  ['application.view', 'Lihat lamaran dan dokumen'],
  ['application.decide', 'Putuskan status lamaran'],
  ['application.assign', 'Tugaskan reviewer/interviewer'],
  ['document.review', 'Verifikasi dokumen'],
  ['ai.review', 'Tinjau hasil skrining AI'],
  ['interview.manage', 'Kelola wawancara'],
  ['announcement.manage', 'Kelola pengumuman'],
  ['objection.review', 'Tinjau sanggah'],
  ['report.export', 'Ekspor laporan'],
  ['user.manage', 'Kelola pengguna dan peran'],
  ['setting.manage', 'Kelola pengaturan'],
  ['audit.view', 'Lihat audit log'],
] as const;

const rolePermissions: Record<string, string[]> = {
  admin: permissions.map(([name]) => name),
  hrd: [
    'vacancy.manage',
    'application.view',
    'application.decide',
    'application.assign',
    'document.review',
    'ai.review',
    'interview.manage',
    'announcement.manage',
    'objection.review',
    'report.export',
    'audit.view',
  ],
  interviewer: ['application.view', 'interview.manage'],
  pimpinan: ['application.view', 'report.export', 'audit.view'],
  applicant: [],
};

const educationLevels = [
  ['SD', 'Sekolah Dasar', 1],
  ['SMP', 'Sekolah Menengah Pertama', 2],
  ['SMA', 'SMA/SMK', 3],
  ['D3', 'Diploma 3', 4],
  ['D4', 'Diploma 4 / Sarjana', 5],
  ['S1', 'Sarjana', 6],
  ['S2', 'Magister', 7],
  ['S3', 'Doktor', 8],
] as const;

const employmentTypes = [
  ['tetap', 'Tetap', 10],
  ['kontrak', 'Kontrak', 20],
  ['harian', 'Harian Lepas', 30],
  ['magang', 'Magang', 40],
] as const;

const documentTypes = [
  ['KTP', 'Kartu Tanda Penduduk', true],
  ['KK', 'Kartu Keluarga', true],
  ['IJAZAH', 'Ijazah', true],
  ['TRANSKRIP', 'Transkrip Nilai', true],
  ['SKCK', 'Surat Keterangan Catatan Kepolisian', true],
  ['SURAT_LAMARAN', 'Surat Lamaran', true],
  ['FOTO', 'Pas Foto', true],
  ['SERTIFIKAT', 'Sertifikat Pendukung', false],
  ['LAINNYA', 'Dokumen Lainnya', false],
] as const;

async function main() {
  for (const [name, description] of permissions) {
    await prisma.permission.upsert({
      where: { name },
      update: { description },
      create: { name, description },
    });
  }

  for (const [name, names] of Object.entries(rolePermissions)) {
    const role = await prisma.role.upsert({
      where: { name },
      update: {},
      create: {
        name,
        description:
          name === 'admin'
            ? 'Administrator sistem'
            : name === 'hrd'
              ? 'Staf HRD'
              : name === 'interviewer'
                ? 'Pewawancara'
                : name === 'pimpinan'
                  ? 'Pimpinan instansi'
                  : 'Pelamar',
      },
    });

    for (const permissionName of names) {
      const permission = await prisma.permission.findUniqueOrThrow({
        where: { name: permissionName },
      });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }

  // Master data awal hanya diisi saat tabel masih kosong, agar deploy berikutnya
  // tidak menghidupkan lagi data yang sudah dihapus/diubah pengguna.
  if ((await prisma.educationLevel.count()) === 0) {
    for (const [code, name, sortOrder] of educationLevels) {
      await prisma.educationLevel.upsert({
        where: { code },
        update: {},
        create: { code, name, sortOrder, participantCode: String(sortOrder) },
      });
    }
  }

  if ((await prisma.employmentType.count()) === 0) {
    for (const [code, name, sortOrder] of employmentTypes) {
      await prisma.employmentType.upsert({
        where: { code },
        update: {},
        create: { code, name, sortOrder },
      });
    }
  }

  if ((await prisma.documentType.count()) === 0) {
    for (const [code, name, requiresOcr] of documentTypes) {
      await prisma.documentType.upsert({
        where: { code },
        update: {},
        create: {
          code,
          name,
          requiresOcr,
          allowedMime: ['application/pdf', 'image/jpeg', 'image/png'],
          maxSizeMb: 5,
        },
      });
    }
  }

  const settings = [
    ['site.name', 'Penerimaan Pegawai'],
    ['site.institution', 'Instansi Pemerintah'],
    ['privacy.version', '2026-01'],
    ['retention.years', 5],
  ] as const;

  for (const [key, value] of settings) {
    await prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  const formationSetting = await prisma.formationCodeSetting.upsert({
    where: { hospitalCode: 'RSUD' },
    update: {},
    create: { hospitalCode: 'RSUD', nextSequence: 1 },
  });
  const maxSequence = await prisma.vacancy.aggregate({
    where: { formationCode: { startsWith: 'RSUD-' } },
    _max: { formationCode: true },
  });
  if (maxSequence._max.formationCode) {
    const last = Number(maxSequence._max.formationCode.split('-').pop());
    if (Number.isInteger(last) && formationSetting.nextSequence <= last) {
      await prisma.formationCodeSetting.update({
        where: { hospitalCode: 'RSUD' },
        data: { nextSequence: last + 1 },
      });
    }
  }

  // Akun staff awal (opsional): set SEED_STAFF_EMAIL, SEED_STAFF_PASSWORD,
  // dan SEED_STAFF_ROLE (admin|hrd, default hrd) sebelum menjalankan seed.
  const staffEmail = process.env.SEED_STAFF_EMAIL?.trim().toLowerCase();
  const staffPassword = process.env.SEED_STAFF_PASSWORD;
  if (staffEmail && staffPassword) {
    const roleName = process.env.SEED_STAFF_ROLE === 'admin' ? 'admin' : 'hrd';
    const role = await prisma.role.findUniqueOrThrow({ where: { name: roleName } });
    const passwordHash = await argon2.hash(staffPassword, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    });
    const user = await prisma.user.upsert({
      where: { email: staffEmail },
      update: { passwordHash, isActive: true, deletedAt: null },
      create: { name: roleName === 'admin' ? 'Administrator' : 'HRD', email: staffEmail, passwordHash },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      update: {},
      create: { userId: user.id, roleId: role.id },
    });
    console.log(`Akun staff ${roleName} siap: ${staffEmail}`);
  }

  console.log('Seed selesai.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
