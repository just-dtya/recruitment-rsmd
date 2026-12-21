import { AppError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import type {
  CreateEducationLevelInput,
  CreateEmploymentTypeInput,
  CreatePositionInput,
  CreateWorkUnitInput,
  FormationCodeSettingInput,
  UpdateEducationLevelInput,
  UpdateEmploymentTypeInput,
  UpdatePositionInput,
  UpdateWorkUnitInput,
} from './master-data.schema.js';

export async function listWorkUnits() {
  return prisma.workUnit.findMany({
    where: { isActive: true },
    orderBy: [{ name: 'asc' }],
  });
}

export async function createWorkUnit(input: CreateWorkUnitInput) {
  const existing = await prisma.workUnit.findUnique({ where: { code: input.code } });
  if (existing) {
    throw new ConflictError('CODE_TAKEN', 'Kode unit kerja sudah digunakan.');
  }
  return prisma.workUnit.create({ data: input });
}

export async function updateWorkUnit(id: number, input: UpdateWorkUnitInput) {
  const existing = await prisma.workUnit.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Unit kerja tidak ditemukan.');
  if (input.code && input.code !== existing.code) {
    const dupe = await prisma.workUnit.findUnique({ where: { code: input.code } });
    if (dupe) throw new ConflictError('CODE_TAKEN', 'Kode unit kerja sudah digunakan.');
  }
  return prisma.workUnit.update({ where: { id }, data: input });
}

export async function deleteWorkUnit(id: number) {
  const existing = await prisma.workUnit.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Unit kerja tidak ditemukan.');
  const [positionCount, vacancyCount] = await Promise.all([
    prisma.position.count({ where: { workUnitId: id } }),
    prisma.vacancy.count({ where: { workUnitId: id } }),
  ]);
  if (positionCount > 0 || vacancyCount > 0) {
    throw new ConflictError(
      'WORK_UNIT_IN_USE',
      'Unit kerja masih digunakan oleh jabatan atau lowongan.',
    );
  }
  await prisma.workUnit.delete({ where: { id } });
}

export async function listPositions() {
  return prisma.position.findMany({
    where: { isActive: true },
    include: { workUnit: { select: { id: true, name: true } } },
    orderBy: [{ name: 'asc' }],
  });
}

export async function createPosition(input: CreatePositionInput) {
  const workUnit = await prisma.workUnit.findUnique({ where: { id: input.workUnitId } });
  if (!workUnit || !workUnit.isActive) {
    throw new AppError(400, 'WORK_UNIT_INVALID', 'Unit kerja tidak ditemukan atau tidak aktif.');
  }
  const existing = await prisma.position.findUnique({ where: { code: input.code } });
  if (existing) {
    throw new ConflictError('CODE_TAKEN', 'Kode jabatan sudah digunakan.');
  }
  const dupePositionCode = await prisma.position.findUnique({
    where: { positionCode: input.positionCode },
  });
  if (dupePositionCode) {
    throw new ConflictError('POSITION_CODE_TAKEN', 'Kode jabatan 3 digit sudah digunakan.');
  }
  return prisma.position.create({
    data: input,
    include: { workUnit: { select: { id: true, name: true } } },
  });
}

export async function updatePosition(id: number, input: UpdatePositionInput) {
  const existing = await prisma.position.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Jabatan tidak ditemukan.');
  if (input.workUnitId !== undefined) {
    const workUnit = await prisma.workUnit.findUnique({ where: { id: input.workUnitId } });
    if (!workUnit || !workUnit.isActive) {
      throw new AppError(400, 'WORK_UNIT_INVALID', 'Unit kerja tidak ditemukan atau tidak aktif.');
    }
  }
  if (input.code && input.code !== existing.code) {
    const dupe = await prisma.position.findUnique({ where: { code: input.code } });
    if (dupe) throw new ConflictError('CODE_TAKEN', 'Kode jabatan sudah digunakan.');
  }
  if (input.positionCode && input.positionCode !== existing.positionCode) {
    const dupe = await prisma.position.findUnique({
      where: { positionCode: input.positionCode },
    });
    if (dupe && dupe.id !== id) {
      throw new ConflictError('POSITION_CODE_TAKEN', 'Kode jabatan 3 digit sudah digunakan.');
    }
  }
  return prisma.position.update({
    where: { id },
    data: input,
    include: { workUnit: { select: { id: true, name: true } } },
  });
}

export async function deletePosition(id: number) {
  const existing = await prisma.position.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Jabatan tidak ditemukan.');
  const vacancyCount = await prisma.vacancy.count({ where: { positionId: id } });
  if (vacancyCount > 0) {
    throw new ConflictError('POSITION_IN_USE', 'Jabatan masih digunakan oleh lowongan.');
  }
  await prisma.position.delete({ where: { id } });
}

export async function listEducationLevels() {
  return prisma.educationLevel.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }],
  });
}

export async function createEducationLevel(input: CreateEducationLevelInput) {
  const existing = await prisma.educationLevel.findUnique({ where: { code: input.code } });
  if (existing) {
    throw new ConflictError('CODE_TAKEN', 'Kode jenjang pendidikan sudah digunakan.');
  }
  return prisma.educationLevel.create({ data: input });
}

export async function updateEducationLevel(id: number, input: UpdateEducationLevelInput) {
  const existing = await prisma.educationLevel.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Jenjang pendidikan tidak ditemukan.');
  if (input.code && input.code !== existing.code) {
    const dupe = await prisma.educationLevel.findUnique({ where: { code: input.code } });
    if (dupe) {
      throw new ConflictError('CODE_TAKEN', 'Kode jenjang pendidikan sudah digunakan.');
    }
  }
  return prisma.educationLevel.update({ where: { id }, data: input });
}

export async function deleteEducationLevel(id: number) {
  const existing = await prisma.educationLevel.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Jenjang pendidikan tidak ditemukan.');
  const [profileCount, vacancyCount] = await Promise.all([
    prisma.applicantProfile.count({ where: { educationLevelId: id } }),
    prisma.vacancy.count({ where: { educationLevelId: id } }),
  ]);
  if (profileCount > 0 || vacancyCount > 0) {
    throw new ConflictError(
      'EDUCATION_LEVEL_IN_USE',
      'Jenjang pendidikan masih digunakan oleh profil pelamar atau lowongan.',
    );
  }
  await prisma.educationLevel.delete({ where: { id } });
}

export async function getFormationCodeSetting() {
  const rows = await prisma.formationCodeSetting.findMany({
    orderBy: [{ hospitalCode: 'asc' }],
  });
  return rows[0] ?? null;
}

export async function updateFormationCodeSetting(input: FormationCodeSettingInput) {
  const current = await getFormationCodeSetting();
  if (!current) {
    return prisma.formationCodeSetting.create({ data: input });
  }
  return prisma.formationCodeSetting.update({
    where: { id: current.id },
    data: input,
  });
}

export async function nextFormationSequence() {
  const current = await getFormationCodeSetting();
  if (!current) {
    await prisma.formationCodeSetting.create({
      data: { hospitalCode: 'RSUD', nextSequence: 2 },
    });
    return 1;
  }
  const sequence = current.nextSequence;
  await prisma.formationCodeSetting.update({
    where: { id: current.id },
    data: { nextSequence: sequence + 1 },
  });
  return sequence;
}

export function formationPrefix(hospitalCode: string): string {
  return hospitalCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'RSUD';
}

export async function listDocumentTypes() {
  return prisma.documentType.findMany({
    where: { isActive: true },
    orderBy: [{ name: 'asc' }],
  });
}

export async function listEmploymentTypes() {
  return prisma.employmentType.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
}

export async function createEmploymentType(input: CreateEmploymentTypeInput) {
  const existing = await prisma.employmentType.findUnique({ where: { code: input.code } });
  if (existing) {
    throw new ConflictError('CODE_TAKEN', 'Kode jenis kepegawaian sudah digunakan.');
  }
  return prisma.employmentType.create({ data: input });
}

export async function updateEmploymentType(id: number, input: UpdateEmploymentTypeInput) {
  const existing = await prisma.employmentType.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Jenis kepegawaian tidak ditemukan.');
  if (input.code && input.code !== existing.code) {
    const dupe = await prisma.employmentType.findUnique({ where: { code: input.code } });
    if (dupe) {
      throw new ConflictError('CODE_TAKEN', 'Kode jenis kepegawaian sudah digunakan.');
    }
  }
  return prisma.employmentType.update({ where: { id }, data: input });
}

export async function deleteEmploymentType(id: number) {
  const existing = await prisma.employmentType.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError('Jenis kepegawaian tidak ditemukan.');
  const vacancyCount = await prisma.vacancy.count({
    where: { employmentType: existing.code },
  });
  if (vacancyCount > 0) {
    throw new ConflictError(
      'EMPLOYMENT_TYPE_IN_USE',
      'Jenis kepegawaian masih digunakan oleh lowongan.',
    );
  }
  await prisma.employmentType.delete({ where: { id } });
}

export async function getPublicMasterData() {
  const [workUnits, positions, educationLevels, documentTypes, employmentTypes] =
    await Promise.all([
      listWorkUnits(),
      listPositions(),
      listEducationLevels(),
      listDocumentTypes(),
      listEmploymentTypes(),
    ]);
  return { workUnits, positions, educationLevels, documentTypes, employmentTypes };
}
