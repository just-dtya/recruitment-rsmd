import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { env } from '../config/env.js';

extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

const ErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

const UserSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  email: z.string(),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
  twoFactorEnabled: z.boolean(),
});

const AuthResponseSchema = z.object({
  data: z.object({ user: UserSchema, csrfToken: z.string() }),
});

const CsrfResponseSchema = z.object({
  data: z.object({ token: z.string() }),
});

const HealthSchema = z.object({
  data: z.object({
    status: z.string(),
    service: z.string(),
    version: z.string(),
    environment: z.string(),
    uptimeSeconds: z.number(),
    timestamp: z.string(),
  }),
});

const RegisterRequestSchema = z.object({
  name: z.string().min(3).max(150),
  email: z.string(),
  password: z.string().min(10).max(128),
  phone: z.string().max(30).optional(),
  consent: z.boolean(),
});

const LoginRequestSchema = z.object({
  email: z.string(),
  password: z.string(),
});

const TwoFactorVerifyRequestSchema = z.object({ code: z.string().length(6) });

const TwoFactorDisableRequestSchema = z.object({
  password: z.string().min(1),
  code: z.string().length(6),
});

const ReadinessSchema = z.object({
  data: z.object({
    status: z.string(),
    checks: z.record(z.string(), z.enum(['ok', 'fail'])),
    timestamp: z.string(),
  }),
});

const errorResponses = {
  422: {
    description: 'Validasi gagal',
    content: { 'application/json': { schema: ErrorSchema } },
  },
  429: {
    description: 'Terlalu banyak permintaan',
    content: { 'application/json': { schema: ErrorSchema } },
  },
  500: {
    description: 'Kesalahan server',
    content: { 'application/json': { schema: ErrorSchema } },
  },
};

const json = <T extends z.ZodTypeAny>(schema: T) => ({
  content: { 'application/json': { schema } },
});

registry.registerPath({
  method: 'get',
  path: '/health',
  tags: ['Health'],
  summary: 'Status layanan',
  responses: {
    200: { description: 'Layanan sehat', ...json(HealthSchema) },
  },
});

registry.registerPath({
  method: 'get',
  path: '/health/ready',
  tags: ['Health'],
  summary: 'Kesiapan dependensi',
  responses: {
    200: { description: 'Database dan Redis siap', ...json(ReadinessSchema) },
    503: {
      description: 'Ada dependensi yang gagal',
      content: { 'application/json': { schema: ErrorSchema } },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/auth/csrf',
  tags: ['Auth'],
  summary: 'Ambil token CSRF',
  responses: {
    200: { description: 'Token CSRF baru', ...json(CsrfResponseSchema) },
  },
});

registry.registerPath({
  method: 'post',
  path: '/auth/register',
  tags: ['Auth'],
  summary: 'Daftar akun pelamar',
  request: { body: { content: { 'application/json': { schema: RegisterRequestSchema } } } },
  responses: {
    201: { description: 'Akun dibuat dan sesi dimulai', ...json(AuthResponseSchema) },
    409: {
      description: 'Email sudah terdaftar',
      content: { 'application/json': { schema: ErrorSchema } },
    },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'post',
  path: '/auth/login',
  tags: ['Auth'],
  summary: 'Masuk',
  request: { body: { content: { 'application/json': { schema: LoginRequestSchema } } } },
  responses: {
    200: {
      description: 'Berhasil masuk atau 2FA diperlukan',
      ...json(
        z.object({
          data: z.union([
            z.object({ user: UserSchema, csrfToken: z.string() }),
            z.object({ twoFactorRequired: z.literal(true), csrfToken: z.string() }),
          ]),
        }),
      ),
    },
    401: {
      description: 'Kredensial salah',
      content: { 'application/json': { schema: ErrorSchema } },
    },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'post',
  path: '/auth/2fa/verify',
  tags: ['Auth'],
  summary: 'Verifikasi kode 2FA saat masuk',
  request: {
    body: { content: { 'application/json': { schema: TwoFactorVerifyRequestSchema } } },
  },
  responses: {
    200: { description: 'Berhasil masuk', ...json(AuthResponseSchema) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'post',
  path: '/auth/2fa/setup',
  tags: ['Auth'],
  summary: 'Siapkan 2FA',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Secret TOTP baru dan URL otpauth',
      ...json(
        z.object({
          data: z.object({ secret: z.string(), otpauthUrl: z.string() }),
        }),
      ),
    },
    400: {
      description: '2FA sudah aktif',
      content: { 'application/json': { schema: ErrorSchema } },
    },
    401: {
      description: 'Belum masuk',
      content: { 'application/json': { schema: ErrorSchema } },
    },
  },
});

registry.registerPath({
  method: 'post',
  path: '/auth/2fa/enable',
  tags: ['Auth'],
  summary: 'Aktifkan 2FA',
  security: [{ cookieAuth: [] }],
  request: {
    body: { content: { 'application/json': { schema: TwoFactorVerifyRequestSchema } } },
  },
  responses: {
    200: {
      description: '2FA aktif',
      ...json(z.object({ data: z.object({ twoFactorEnabled: z.literal(true) }) })),
    },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'post',
  path: '/auth/2fa/disable',
  tags: ['Auth'],
  summary: 'Nonaktifkan 2FA',
  security: [{ cookieAuth: [] }],
  request: {
    body: { content: { 'application/json': { schema: TwoFactorDisableRequestSchema } } },
  },
  responses: {
    200: {
      description: '2FA nonaktif',
      ...json(z.object({ data: z.object({ twoFactorEnabled: z.literal(false) }) })),
    },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/auth/me',
  tags: ['Auth'],
  summary: 'Profil pengguna aktif',
  security: [{ cookieAuth: [] }],
  responses: {
    200: { description: 'Pengguna aktif', ...json(z.object({ data: z.object({ user: UserSchema }) })) },
    401: {
      description: 'Belum masuk',
      content: { 'application/json': { schema: ErrorSchema } },
    },
  },
});

registry.registerPath({
  method: 'post',
  path: '/auth/logout',
  tags: ['Auth'],
  summary: 'Keluar',
  security: [{ cookieAuth: [] }],
  responses: {
    204: { description: 'Sesi dihapus' },
    401: {
      description: 'Belum masuk',
      content: { 'application/json': { schema: ErrorSchema } },
    },
  },
});

const WorkUnitSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  name: z.string(),
  parentId: z.number().int().nullable(),
  isActive: z.boolean(),
});

const PositionSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  name: z.string(),
  workUnitId: z.number().int(),
  isActive: z.boolean(),
  workUnit: z.object({ id: z.number().int(), name: z.string() }).optional(),
});

const MasterDataSchema = z.object({
  data: z.object({
    workUnits: z.array(WorkUnitSchema),
    positions: z.array(PositionSchema),
    educationLevels: z.array(z.object({ id: z.number().int(), code: z.string(), name: z.string() })),
    documentTypes: z.array(z.object({ id: z.number().int(), code: z.string(), name: z.string() })),
  }),
});

const VacancySchema = z.object({
  id: z.number().int(),
  code: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  employmentType: z.string(),
  quota: z.number().int(),
  location: z.string().nullable(),
  openedAt: z.string(),
  closedAt: z.string(),
  announcementAt: z.string().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED']),
  formTemplateVersionId: z.number().int().nullable(),
  requirements: z.unknown(),
  scoringWeights: z.unknown(),
  position: PositionSchema,
  workUnit: WorkUnitSchema,
});

const VacancyCreateRequestSchema = z.object({
  title: z.string().min(3).max(180),
  positionId: z.number().int().positive(),
  description: z.string().min(10),
  employmentType: z.string().min(1).max(40),
  quota: z.number().int().positive(),
  location: z.string().max(150).optional(),
  openedAt: z.string(),
  closedAt: z.string(),
  announcementAt: z.string().optional(),
  formTemplateVersionId: z.number().int().positive().nullable().optional(),
  requirements: z.record(z.string(), z.unknown()).optional(),
  scoringWeights: z.record(z.string(), z.unknown()).optional(),
});

const vacancyIdParam = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } } as const;

registry.registerPath({
  method: 'get',
  path: '/public/master-data',
  tags: ['Master Data'],
  summary: 'Master data publik (unit kerja, jabatan, pendidikan, dokumen)',
  responses: { 200: { description: 'Master data aktif', ...json(MasterDataSchema) } },
});

registry.registerPath({
  method: 'get',
  path: '/public/vacancies',
  tags: ['Vacancies'],
  summary: 'Daftar lowongan yang sedang dibuka',
  responses: {
    200: { description: 'Lowongan terpublikasi', ...json(z.object({ data: z.array(VacancySchema) })) },
  },
});

registry.registerPath({
  method: 'get',
  path: '/public/vacancies/{slug}',
  tags: ['Vacancies'],
  summary: 'Detail lowongan berdasarkan slug',
  parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
  responses: {
    200: { description: 'Detail lowongan', ...json(z.object({ data: VacancySchema })) },
    404: {
      description: 'Lowongan tidak ditemukan',
      content: { 'application/json': { schema: ErrorSchema } },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/master-data/work-units',
  tags: ['Master Data'],
  summary: 'Daftar unit kerja',
  security: [{ cookieAuth: [] }],
  responses: {
    200: { description: 'Unit kerja', ...json(z.object({ data: z.array(WorkUnitSchema) })) },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/master-data/work-units',
  tags: ['Master Data'],
  summary: 'Buat unit kerja',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            code: z.string().min(1).max(30),
            name: z.string().min(1).max(150),
            parentId: z.number().int().positive().optional(),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: 'Unit kerja dibuat', ...json(z.object({ data: WorkUnitSchema })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/master-data/positions',
  tags: ['Master Data'],
  summary: 'Daftar jabatan',
  security: [{ cookieAuth: [] }],
  responses: {
    200: { description: 'Jabatan', ...json(z.object({ data: z.array(PositionSchema) })) },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/master-data/positions',
  tags: ['Master Data'],
  summary: 'Buat jabatan',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            code: z.string().min(1).max(30),
            name: z.string().min(1).max(150),
            workUnitId: z.number().int().positive(),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: 'Jabatan dibuat', ...json(z.object({ data: PositionSchema })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/master-data/education-levels',
  tags: ['Master Data'],
  summary: 'Daftar jenjang pendidikan',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Jenjang pendidikan',
      ...json(z.object({ data: z.array(z.object({ id: z.number().int(), code: z.string(), name: z.string(), sortOrder: z.number().int(), isActive: z.boolean() })) })),
    },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/master-data/document-types',
  tags: ['Master Data'],
  summary: 'Daftar jenis dokumen',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Jenis dokumen',
      ...json(z.object({ data: z.array(z.object({ id: z.number().int(), code: z.string(), name: z.string(), requiresOcr: z.boolean(), maxSizeMb: z.number().int(), isActive: z.boolean() })) })),
    },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/vacancies',
  tags: ['Vacancies'],
  summary: 'Daftar semua lowongan admin',
  security: [{ cookieAuth: [] }],
  parameters: [
    {
      name: 'status',
      in: 'query',
      schema: { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED'] },
    },
  ],
  responses: {
    200: { description: 'Lowongan', ...json(z.object({ data: z.array(VacancySchema) })) },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/vacancies',
  tags: ['Vacancies'],
  summary: 'Buat lowongan (draft)',
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: VacancyCreateRequestSchema } } } },
  responses: {
    201: { description: 'Lowongan dibuat', ...json(z.object({ data: VacancySchema })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/vacancies/{id}',
  tags: ['Vacancies'],
  summary: 'Detail lowongan admin',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    200: { description: 'Detail lowongan', ...json(z.object({ data: VacancySchema })) },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/admin/vacancies/{id}',
  tags: ['Vacancies'],
  summary: 'Ubah lowongan draft',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: {
    body: {
      content: {
        'application/json': { schema: VacancyCreateRequestSchema.partial() },
      },
    },
  },
  responses: {
    200: { description: 'Lowongan diperbarui', ...json(z.object({ data: VacancySchema })) },
    ...errorResponses,
  },
});

for (const action of ['publish', 'close', 'archive'] as const) {
  registry.registerPath({
    method: 'post',
    path: `/admin/vacancies/{id}/${action}`,
    tags: ['Vacancies'],
    summary: `Aksi ${action} lowongan`,
    security: [{ cookieAuth: [] }],
    parameters: [vacancyIdParam],
    responses: {
      200: { description: 'Lowongan diperbarui', ...json(z.object({ data: VacancySchema })) },
      409: { description: 'Transisi tidak valid', content: { 'application/json': { schema: ErrorSchema } } },
    },
  });
}

const FormFieldSchema = z.object({
  key: z.string(),
  label: z.string(),
  type: z.enum(['text', 'textarea', 'number', 'date', 'datetime', 'email', 'phone', 'url', 'currency', 'select', 'radio', 'multi_select', 'checkbox', 'file']),
  required: z.boolean(),
  help: z.string().optional(),
  options: z.array(z.string()).optional(),
  documentTypeId: z.number().int().optional(),
  accept: z.array(z.string()).optional(),
  maxMb: z.number().optional(),
});

const FormSchemaDef = z.object({
  sections: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      description: z.string().optional(),
      fields: z.array(FormFieldSchema),
    }),
  ),
});

const FormVersionSchema = z.object({
  id: z.number().int(),
  formTemplateId: z.number().int(),
  version: z.number().int(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
  schema: FormSchemaDef,
  publishedAt: z.string().nullable(),
});

const FormTemplateSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  description: z.string().nullable(),
  versions: z.array(FormVersionSchema),
});

const ApplicationDetailSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  status: z.string(),
  vacancy: z.object({
    id: z.number().int(),
    title: z.string(),
    slug: z.string(),
    code: z.string(),
    position: z.string(),
    workUnit: z.string(),
    quota: z.number().int(),
    location: z.string().nullable(),
    employmentType: z.string(),
    openedAt: z.string(),
    closedAt: z.string(),
    announcementAt: z.string().nullable(),
    description: z.string(),
  }),
  formSchema: FormSchemaDef,
  answers: z.record(z.string(), z.unknown()),
  documents: z.array(
    z.object({
      id: z.number().int(),
      documentTypeId: z.number().int(),
      documentTypeName: z.string(),
      fieldKey: z.string().nullable(),
      originalName: z.string(),
      mimeType: z.string(),
      sizeBytes: z.number(),
      status: z.string(),
      ocrStatus: z.string(),
      createdAt: z.string(),
    }),
  ),
  timeline: z.array(z.object({ status: z.string(), note: z.string().nullable(), at: z.string() })),
  submittedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const codeParam = { name: 'code', in: 'path', required: true, schema: { type: 'string' } } as const;

registry.registerPath({
  method: 'get',
  path: '/admin/form-templates',
  tags: ['Forms'],
  summary: 'Daftar template formulir',
  security: [{ cookieAuth: [] }],
  responses: {
    200: { description: 'Template formulir', ...json(z.object({ data: z.array(FormTemplateSchema) })) },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/form-templates',
  tags: ['Forms'],
  summary: 'Buat template formulir',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            name: z.string().min(3).max(150),
            description: z.string().max(1000).optional(),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: 'Template dibuat', ...json(z.object({ data: FormTemplateSchema })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/form-templates/{id}',
  tags: ['Forms'],
  summary: 'Detail template formulir',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    200: { description: 'Detail template', ...json(z.object({ data: FormTemplateSchema })) },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/form-templates/{id}/versions',
  tags: ['Forms'],
  summary: 'Buat versi draft baru',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: { body: { content: { 'application/json': { schema: z.object({ schema: FormSchemaDef }) } } } },
  responses: {
    201: { description: 'Versi draft dibuat', ...json(z.object({ data: FormVersionSchema })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/form-template-versions',
  tags: ['Forms'],
  summary: 'Daftar semua versi formulir',
  security: [{ cookieAuth: [] }],
  parameters: [
    { name: 'status', in: 'query', schema: { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] } },
  ],
  responses: {
    200: { description: 'Versi formulir', ...json(z.object({ data: z.array(FormVersionSchema) })) },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/form-template-versions/{id}',
  tags: ['Forms'],
  summary: 'Detail versi formulir',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    200: { description: 'Detail versi', ...json(z.object({ data: FormVersionSchema })) },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'put',
  path: '/admin/form-template-versions/{id}',
  tags: ['Forms'],
  summary: 'Ubah versi draft (versi terbit immutable)',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: { body: { content: { 'application/json': { schema: z.object({ schema: FormSchemaDef }) } } } },
  responses: {
    200: { description: 'Versi diperbarui', ...json(z.object({ data: FormVersionSchema })) },
    409: { description: 'Versi terkunci', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/form-template-versions/{id}/publish',
  tags: ['Forms'],
  summary: 'Terbitkan versi formulir',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    200: { description: 'Versi diterbitkan', ...json(z.object({ data: FormVersionSchema })) },
    409: { description: 'Versi terkunci', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/applications',
  tags: ['Applications'],
  summary: 'Mulai lamaran pada lowongan',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': { schema: z.object({ vacancyId: z.number().int().positive() }) },
      },
    },
  },
  responses: {
    201: { description: 'Lamaran dibuat', ...json(z.object({ data: ApplicationDetailSchema })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/applications',
  tags: ['Applications'],
  summary: 'Daftar lamaran saya',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Lamaran saya',
      ...json(
        z.object({
          data: z.array(
            z.object({
              id: z.number().int(),
              code: z.string(),
              status: z.string(),
              submittedAt: z.string().nullable(),
              vacancy: z.object({ id: z.number().int(), title: z.string(), slug: z.string() }),
            }),
          ),
        }),
      ),
    },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/applications/{code}',
  tags: ['Applications'],
  summary: 'Detail lamaran saya',
  security: [{ cookieAuth: [] }],
  parameters: [codeParam],
  responses: {
    200: { description: 'Detail lamaran', ...json(z.object({ data: ApplicationDetailSchema })) },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/applications/{code}/draft',
  tags: ['Applications'],
  summary: 'Simpan draft jawaban',
  security: [{ cookieAuth: [] }],
  parameters: [codeParam],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({ answers: z.record(z.string(), z.unknown()) }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Draft tersimpan', ...json(z.object({ data: ApplicationDetailSchema })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'post',
  path: '/applications/{code}/documents',
  tags: ['Applications'],
  summary: 'Unggah berkas lamaran (multipart: documentTypeId, fieldKey?, file)',
  security: [{ cookieAuth: [] }],
  parameters: [codeParam],
  responses: {
    201: { description: 'Berkas diterima', ...json(z.object({ data: z.object({ id: z.number().int(), originalName: z.string(), mimeType: z.string() }) })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'delete',
  path: '/applications/{code}/documents/{documentId}',
  tags: ['Applications'],
  summary: 'Hapus berkas draft',
  security: [{ cookieAuth: [] }],
  parameters: [
    codeParam,
    { name: 'documentId', in: 'path', required: true, schema: { type: 'integer' } },
  ],
  responses: { 204: { description: 'Berkas dihapus' } },
});

registry.registerPath({
  method: 'get',
  path: '/applications/{code}/documents/{documentId}/url',
  tags: ['Applications'],
  summary: 'Buat URL akses berkas berumur pendek',
  security: [{ cookieAuth: [] }],
  parameters: [
    codeParam,
    { name: 'documentId', in: 'path', required: true, schema: { type: 'integer' } },
  ],
  responses: {
    200: {
      description: 'URL akses',
      ...json(z.object({ data: z.object({ url: z.string(), expiresAt: z.string() }) })),
    },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/applications/{code}/submit',
  tags: ['Applications'],
  summary: 'Kirim lamaran (validasi lengkap di server)',
  security: [{ cookieAuth: [] }],
  parameters: [codeParam],
  request: {
    body: {
      content: {
        'application/json': { schema: z.object({ confirm: z.literal(true) }) },
      },
    },
  },
  responses: {
    200: { description: 'Lamaran dikirim', ...json(z.object({ data: ApplicationDetailSchema })) },
    409: { description: 'Status tidak valid', content: { 'application/json': { schema: ErrorSchema } } },
    422: { description: 'Validasi gagal', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/applications/{code}/withdraw',
  tags: ['Applications'],
  summary: 'Tarik lamaran',
  security: [{ cookieAuth: [] }],
  parameters: [codeParam],
  responses: {
    200: { description: 'Lamaran ditarik', ...json(z.object({ data: ApplicationDetailSchema })) },
    409: { description: 'Status tidak valid', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/public/tracking',
  tags: ['Applications'],
  summary: 'Lacak lamaran dengan kode + email',
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({ code: z.string().min(1), email: z.string() }),
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Status lamaran',
      ...json(
        z.object({
          data: z.object({
            code: z.string(),
            vacancy: z.object({ title: z.string() }),
            status: z.string(),
            timeline: z.array(
              z.object({ status: z.string(), at: z.string(), note: z.string().nullable() }),
            ),
          }),
        }),
      ),
    },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

const AdminApplicationSummarySchema = z.object({
  id: z.number().int(),
  code: z.string(),
  status: z.string(),
  submittedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  vacancy: z.object({ id: z.number().int(), title: z.string() }),
  applicant: z.object({ id: z.number().int(), name: z.string(), email: z.string() }),
});

const AdminApplicationDetailSchema = ApplicationDetailSchema.extend({
  decision: z.string().nullable(),
  decidedAt: z.string().nullable(),
  applicant: z.object({ id: z.number().int(), name: z.string(), email: z.string() }),
  notes: z.array(
    z.object({
      id: z.number().int(),
      body: z.string(),
      visibility: z.enum(['INTERNAL', 'PANEL']),
      createdAt: z.string(),
      author: z.object({ id: z.number().int(), name: z.string(), email: z.string() }),
    }),
  ),
  assignments: z.array(
    z.object({
      id: z.number().int(),
      userId: z.number().int(),
      userName: z.string(),
      userEmail: z.string(),
      role: z.enum(['REVIEWER', 'INTERVIEWER']),
      assignedAt: z.string(),
    }),
  ),
});

registry.registerPath({
  method: 'get',
  path: '/admin/applications',
  tags: ['Applications'],
  summary: 'Daftar lamaran untuk monitoring HRD (filter status/vacancy/search, pagination)',
  security: [{ cookieAuth: [] }],
  parameters: [
    { name: 'status', in: 'query', schema: { type: 'string' } },
    { name: 'vacancyId', in: 'query', schema: { type: 'integer' } },
    { name: 'search', in: 'query', schema: { type: 'string' } },
    {
      name: 'sortBy',
      in: 'query',
      schema: {
        type: 'string',
        enum: ['createdAt', 'submittedAt', 'status', 'code', 'applicantName', 'vacancyTitle'],
        default: 'createdAt',
      },
    },
   { name: 'sortDir', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } },
    { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
    { name: 'perPage', in: 'query', schema: { type: 'integer', default: 20 } },
  ],
  responses: {
    200: {
      description: 'Lamaran',
      ...json(
        z.object({
          data: z.object({
            items: z.array(AdminApplicationSummarySchema),
            total: z.number().int(),
            page: z.number().int(),
            perPage: z.number().int(),
          }),
        }),
      ),
    },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/applications/{id}',
  tags: ['Applications'],
  summary: 'Detail lamaran admin (jawaban, berkas, linimasa lengkap, catatan, penugasan)',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    200: { description: 'Detail lamaran', ...json(z.object({ data: AdminApplicationDetailSchema })) },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/applications/{id}/transition',
  tags: ['Applications'],
  summary: 'Ubah status lamaran sesuai tahapan yang diizinkan',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            toStatus: z.string(),
            note: z.string().max(1000).optional(),
            isPublic: z.boolean().default(false),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Status diubah', ...json(z.object({ data: AdminApplicationDetailSchema })) },
    409: { description: 'Transisi tidak valid', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/applications/{id}/notes',
  tags: ['Applications'],
  summary: 'Tambah catatan lamaran',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            body: z.string().min(1).max(2000),
            visibility: z.enum(['INTERNAL', 'PANEL']).default('INTERNAL'),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: 'Catatan dibuat', ...json(z.object({ data: z.object({ id: z.number().int(), body: z.string() }) })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/applications/{id}/assign',
  tags: ['Applications'],
  summary: 'Tugaskan reviewer/interviewer',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({ userId: z.number().int(), role: z.enum(['REVIEWER', 'INTERVIEWER']) }),
        },
      },
    },
  },
  responses: {
    201: { description: 'Ditugaskan', ...json(z.object({ data: z.object({ id: z.number().int() }) })) },
    409: { description: 'Sudah ditugaskan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/admin/applications/{id}/assign/{assignmentId}',
  tags: ['Applications'],
  summary: 'Lepas penugasan',
  security: [{ cookieAuth: [] }],
  parameters: [
    vacancyIdParam,
    { name: 'assignmentId', in: 'path', required: true, schema: { type: 'integer' } },
  ],
  responses: { 204: { description: 'Penugasan dilepas' } },
});

registry.registerPath({
  method: 'post',
  path: '/admin/applications/{id}/documents/{documentId}/review',
  tags: ['Applications'],
  summary: 'Verifikasi atau tolak berkas',
  security: [{ cookieAuth: [] }],
  parameters: [
    vacancyIdParam,
    { name: 'documentId', in: 'path', required: true, schema: { type: 'integer' } },
  ],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            status: z.enum(['VERIFIED', 'REJECTED']),
            notes: z.string().max(1000).optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Berkas ditinjau', ...json(z.object({ data: z.object({ id: z.number().int(), status: z.string() }) })) },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/applications/{id}/documents/{documentId}/url',
  tags: ['Applications'],
  summary: 'URL akses berkas untuk admin',
  security: [{ cookieAuth: [] }],
  parameters: [
    vacancyIdParam,
    { name: 'documentId', in: 'path', required: true, schema: { type: 'integer' } },
  ],
  responses: {
    200: {
      description: 'URL akses',
      ...json(z.object({ data: z.object({ url: z.string(), expiresAt: z.string() }) })),
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/users',
  tags: ['Applications'],
  summary: 'Daftar pengguna untuk penugasan',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Pengguna',
      ...json(
        z.object({
          data: z.array(
            z.object({
              id: z.number().int(),
              name: z.string(),
              email: z.string(),
              roles: z.array(z.string()),
            }),
          ),
        }),
      ),
    },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

const InterviewSchema = z.object({
  id: z.number().int(),
  applicationId: z.number().int(),
  applicationCode: z.string(),
  applicant: z.object({ id: z.number().int(), name: z.string(), email: z.string() }),
  vacancy: z.object({ id: z.number().int(), title: z.string() }),
  scheduledAt: z.string(),
  durationMinutes: z.number().int(),
  mode: z.string(),
  location: z.string().nullable(),
  meetingUrl: z.string().nullable(),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
  panelists: z.array(
    z.object({
      id: z.number().int(),
      userId: z.number().int(),
      role: z.string(),
      user: z.object({ id: z.number().int(), name: z.string(), email: z.string() }),
    }),
  ),
  scores: z.array(
    z.object({
      id: z.number().int(),
      panelistId: z.number().int(),
      panelistName: z.string(),
      totalScore: z.number(),
      recommendation: z.string().nullable(),
      notes: z.string().nullable(),
      submittedAt: z.string(),
    }),
  ),
  averageScore: z.number().nullable(),
});

const AnnouncementSchema = z.object({
  id: z.number().int(),
  vacancyId: z.number().int(),
  vacancyTitle: z.string(),
  type: z.enum(['INVITATION', 'RESULT', 'GENERAL']),
  title: z.string(),
  slug: z.string(),
  body: z.string(),
  hasAttachment: z.boolean(),
  publishedAt: z.string().nullable(),
  isPublic: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const ObjectionSchema = z.object({
  id: z.number().int(),
  applicationId: z.number().int(),
  reason: z.string(),
  status: z.enum(['SUBMITTED', 'IN_REVIEW', 'ACCEPTED', 'REJECTED']),
  submittedAt: z.string(),
  deadlineAt: z.string(),
  decisionNote: z.string().nullable(),
  reviewedAt: z.string().nullable(),
});

registry.registerPath({
  method: 'get',
  path: '/admin/interviews',
  tags: ['Interviews'],
  summary: 'Daftar wawancara (pewanwancara hanya yang ia nilai)',
  security: [{ cookieAuth: [] }],
  parameters: [
    { name: 'status', in: 'query', schema: { type: 'string' } },
    { name: 'vacancyId', in: 'query', schema: { type: 'integer' } },
  ],
  responses: {
    200: { description: 'Wawancara', ...json(z.object({ data: z.array(InterviewSchema) })) },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/interviews',
  tags: ['Interviews'],
  summary: 'Jadwalkan wawancara',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            applicationId: z.number().int(),
            scheduledAt: z.string(),
            durationMinutes: z.number().int().default(60),
            mode: z.enum(['onsite', 'online']),
            location: z.string().optional(),
            meetingUrl: z.string().url().optional(),
            panelistIds: z.array(z.number().int()).default([]),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: 'Wawancara terjadwal', ...json(z.object({ data: InterviewSchema })) },
    409: { description: 'Tahap tidak memungkinkan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/interviews/{id}',
  tags: ['Interviews'],
  summary: 'Detail wawancara + panelis + skor',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    200: { description: 'Detail wawancara', ...json(z.object({ data: InterviewSchema })) },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/admin/interviews/{id}',
  tags: ['Interviews'],
  summary: 'Ubah jadwal wawancara (hanya SCHEDULED)',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            scheduledAt: z.string().optional(),
            durationMinutes: z.number().int().optional(),
            mode: z.enum(['onsite', 'online']).optional(),
            location: z.string().nullable().optional(),
            meetingUrl: z.string().url().nullable().optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Wawancara diperbarui', ...json(z.object({ data: InterviewSchema })) },
    409: { description: 'Terkunci', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

for (const action of ['cancel', 'complete'] as const) {
  registry.registerPath({
    method: 'post',
    path: `/admin/interviews/{id}/${action}`,
    tags: ['Interviews'],
    summary: `Aksi ${action} wawancara`,
    security: [{ cookieAuth: [] }],
    parameters: [vacancyIdParam],
    responses: {
      200: { description: 'Wawancara diperbarui', ...json(z.object({ data: InterviewSchema })) },
      409: { description: 'Transisi tidak valid', content: { 'application/json': { schema: ErrorSchema } } },
    },
  });
}

registry.registerPath({
  method: 'post',
  path: '/admin/interviews/{id}/scores',
  tags: ['Interviews'],
  summary: 'Kirim/perbarui skor panelis',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            rubric: z.record(z.string(), z.unknown()).optional(),
            totalScore: z.number().min(0).max(100),
            recommendation: z.string().max(40).optional(),
            notes: z.string().max(2000).optional(),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: 'Skor tersimpan', ...json(z.object({ data: z.object({ id: z.number().int(), totalScore: z.number() }) })) },
  },
});

registry.registerPath({
  method: 'get',
  path: '/public/announcements',
  tags: ['Announcements'],
  summary: 'Daftar pengumuman terbit',
  responses: {
    200: { description: 'Pengumuman', ...json(z.object({ data: z.array(AnnouncementSchema) })) },
  },
});

registry.registerPath({
  method: 'get',
  path: '/public/announcements/{slug}',
  tags: ['Announcements'],
  summary: 'Detail pengumuman terbit',
  parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
  responses: {
    200: { description: 'Pengumuman', ...json(z.object({ data: AnnouncementSchema })) },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/public/announcements/{slug}/attachment',
  tags: ['Announcements'],
  summary: 'Unduh lampiran PDF pengumuman terbit',
  parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
  responses: {
    200: { description: 'Berkas PDF', content: { 'application/pdf': { schema: z.string().openapi({ format: 'binary' }) } } },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/announcements',
  tags: ['Announcements'],
  summary: 'Daftar semua pengumuman admin',
  security: [{ cookieAuth: [] }],
  parameters: [{ name: 'vacancyId', in: 'query', schema: { type: 'integer' } }],
  responses: {
    200: { description: 'Pengumuman', ...json(z.object({ data: z.array(AnnouncementSchema) })) },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/announcements',
  tags: ['Announcements'],
  summary: 'Buat pengumuman (draft)',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            vacancyId: z.number().int(),
            type: z.enum(['INVITATION', 'RESULT', 'GENERAL']),
            title: z.string().min(3).max(200),
            body: z.string().min(10).max(20_000),
          }),
        },
        'multipart/form-data': {
          schema: z.object({
            vacancyId: z.coerce.number().int(),
            type: z.enum(['INVITATION', 'RESULT', 'GENERAL']),
            title: z.string().min(3).max(200),
            body: z.string().min(10).max(20_000),
            attachment: z.any().openapi({ type: 'string', format: 'binary' }).optional(),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: 'Pengumuman dibuat', ...json(z.object({ data: AnnouncementSchema })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/announcements/{id}/attachment',
  tags: ['Announcements'],
  summary: 'Lihat lampiran PDF pengumuman admin',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    200: { description: 'Berkas PDF', content: { 'application/pdf': { schema: z.string().openapi({ format: 'binary' }) } } },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/announcements/{id}/attachment',
  tags: ['Announcements'],
  summary: 'Unggah atau ganti lampiran PDF pengumuman draft',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: {
    body: {
      content: {
        'multipart/form-data': {
          schema: z.object({
            attachment: z.any().openapi({ type: 'string', format: 'binary' }),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Lampiran tersimpan', ...json(z.object({ data: AnnouncementSchema })) },
    409: { description: 'Pengumuman sudah terbit', content: { 'application/json': { schema: ErrorSchema } } },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'delete',
  path: '/admin/announcements/{id}/attachment',
  tags: ['Announcements'],
  summary: 'Hapus lampiran PDF pengumuman draft',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    204: { description: 'Lampiran dihapus' },
    409: { description: 'Pengumuman sudah terbit', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/admin/announcements/{id}',
  tags: ['Announcements'],
  summary: 'Ubah pengumuman draft',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            vacancyId: z.number().int().optional(),
            type: z.enum(['INVITATION', 'RESULT', 'GENERAL']).optional(),
            title: z.string().min(3).max(200).optional(),
            body: z.string().min(10).max(20_000).optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Pengumuman diperbarui', ...json(z.object({ data: AnnouncementSchema })) },
    409: { description: 'Terkunci', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

for (const action of ['publish', 'unpublish'] as const) {
  registry.registerPath({
    method: 'post',
    path: `/admin/announcements/{id}/${action}`,
    tags: ['Announcements'],
    summary: `Aksi ${action} pengumuman`,
    security: [{ cookieAuth: [] }],
    parameters: [vacancyIdParam],
    responses: {
      200: { description: 'Pengumuman diperbarui', ...json(z.object({ data: AnnouncementSchema })) },
      409: { description: 'Transisi tidak valid', content: { 'application/json': { schema: ErrorSchema } } },
    },
  });
}

registry.registerPath({
  method: 'delete',
  path: '/admin/announcements/{id}',
  tags: ['Announcements'],
  summary: 'Hapus pengumuman draft',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: { 204: { description: 'Pengumuman dihapus' } },
});

registry.registerPath({
  method: 'post',
  path: '/applications/{code}/objections',
  tags: ['Applications'],
  summary: 'Ajukan sanggah hasil seleksi',
  security: [{ cookieAuth: [] }],
  parameters: [codeParam],
  request: {
    body: {
      content: {
        'application/json': { schema: z.object({ reason: z.string().min(10).max(2000) }) },
      },
    },
  },
  responses: {
    201: { description: 'Sanggah diajukan', ...json(z.object({ data: ObjectionSchema })) },
    409: { description: 'Sanggah tidak diizinkan / sudah ada', content: { 'application/json': { schema: ErrorSchema } } },
    422: { description: 'Masa sanggah berakhir', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/applications/{code}/objections',
  tags: ['Applications'],
  summary: 'Sanggah saya untuk lamaran ini',
  security: [{ cookieAuth: [] }],
  parameters: [codeParam],
  responses: {
    200: { description: 'Sanggah', ...json(z.object({ data: z.array(ObjectionSchema) })) },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/objections',
  tags: ['Applications'],
  summary: 'Daftar sanggah untuk ditindaklanjuti',
  security: [{ cookieAuth: [] }],
  parameters: [
    { name: 'status', in: 'query', schema: { type: 'string', enum: ['SUBMITTED', 'IN_REVIEW', 'ACCEPTED', 'REJECTED'] } },
  ],
  responses: {
    200: {
      description: 'Sanggah',
      ...json(
        z.object({
          data: z.array(
            ObjectionSchema.extend({
              application: z.object({
                id: z.number().int(),
                code: z.string(),
                user: z.object({ id: z.number().int(), name: z.string(), email: z.string() }),
                vacancy: z.object({ id: z.number().int(), title: z.string() }),
              }),
            }),
          ),
        }),
      ),
    },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/objections/{id}/decide',
  tags: ['Applications'],
  summary: 'Putuskan sanggah (terima/tolak)',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            status: z.enum(['ACCEPTED', 'REJECTED']),
            decisionNote: z.string().max(2000).optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Sanggah diputuskan', ...json(z.object({ data: ObjectionSchema })) },
    409: { description: 'Sudah diputuskan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

const ReportSummarySchema = z.object({
  vacanciesTotal: z.number().int(),
  vacanciesPublished: z.number().int(),
  applicationsTotal: z.number().int(),
  applicationsSubmitted: z.number().int(),
  documentsPending: z.number().int(),
  documentsVerified: z.number().int(),
  interviewsScheduled: z.number().int(),
  interviewsCompleted: z.number().int(),
  objectionsPending: z.number().int(),
});

const FunnelRowSchema = z.object({
  status: z.string(),
  count: z.number().int(),
  percentOfTotal: z.number(),
});

const ExportRecordSchema = z.object({
  id: z.number().int(),
  type: z.string(),
  status: z.enum(['QUEUED', 'PROCESSING', 'DONE', 'FAILED']),
  completedAt: z.string().nullable(),
  createdAt: z.string(),
});

registry.registerPath({
  method: 'get',
  path: '/admin/reports/summary',
  tags: ['Reports'],
  summary: 'Ringkasan untuk dasbor laporan',
  security: [{ cookieAuth: [] }],
  responses: {
    200: { description: 'Ringkasan', ...json(z.object({ data: ReportSummarySchema })) },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/reports/funnel',
  tags: ['Reports'],
  summary: 'Funnel lamaran per status (opsional per lowongan)',
  security: [{ cookieAuth: [] }],
  parameters: [{ name: 'vacancyId', in: 'query', schema: { type: 'integer' } }],
  responses: {
    200: { description: 'Funnel', ...json(z.object({ data: z.array(FunnelRowSchema) })) },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/reports/vacancies/{id}',
  tags: ['Reports'],
  summary: 'Rekap satu lowongan (funnel, wawancara, sanggah)',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    200: {
      description: 'Rekap lowongan',
      ...json(
        z.object({
          data: z.object({
            vacancy: z.object({
              id: z.number().int(),
              code: z.string(),
              title: z.string(),
              status: z.string(),
              quota: z.number().int(),
            }),
            funnel: z.array(FunnelRowSchema),
            interviewsTotal: z.number().int(),
            interviewsCompleted: z.number().int(),
            averageInterviewScore: z.number().nullable(),
            objectionsCount: z.number().int(),
          }),
        }),
      ),
    },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/exports',
  tags: ['Reports'],
  summary: 'Buat ekspor CSV (data lamaran / rekap lowongan)',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            type: z.enum(['APPLICATIONS', 'VACANCY_SUMMARY']),
            vacancyId: z.number().int().positive().optional(),
            status: z.string().max(30).optional(),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: 'Ekspor dibuat', ...json(z.object({ data: ExportRecordSchema.extend({ filePath: z.string().nullable() }) })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/exports',
  tags: ['Reports'],
  summary: 'Daftar ekspor',
  security: [{ cookieAuth: [] }],
  responses: {
    200: { description: 'Ekspor', ...json(z.object({ data: z.array(ExportRecordSchema) })) },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/exports/{id}/download',
  tags: ['Reports'],
  summary: 'Unduh berkas ekspor CSV',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    200: { description: 'Berkas CSV', content: { 'text/csv': { schema: z.string() } } },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/settings',
  tags: ['Settings'],
  summary: 'Daftar pengaturan instansi (key-value)',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Pengaturan',
      ...json(
        z.object({
          data: z.array(
            z.object({
              key: z.string(),
              value: z.unknown(),
              updatedBy: z.number().int().nullable(),
              updatedAt: z.string(),
            }),
          ),
        }),
      ),
    },
    401: { description: 'Belum masuk', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'put',
  path: '/admin/settings',
  tags: ['Settings'],
  summary: 'Simpan pengaturan (upsert per key)',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({ key: z.string().min(1).max(80), value: z.unknown() }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Pengaturan tersimpan', ...json(z.object({ data: z.object({ key: z.string(), value: z.unknown() }) })) },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/users',
  tags: ['Settings'],
  summary: 'Buat pengguna dengan peran',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            name: z.string().min(3).max(150),
            email: z.string(),
            password: z.string().min(10).max(128),
            roles: z.array(z.enum(['admin', 'hrd', 'interviewer', 'pimpinan', 'applicant'])).min(1),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: 'Pengguna dibuat', ...json(z.object({ data: z.object({ id: z.number().int(), email: z.string(), roles: z.array(z.string()) }) })) },
    409: { description: 'Email dipakai', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/admin/users/{id}',
  tags: ['Settings'],
  summary: 'Ubah pengguna (nama, aktif/nonaktif, peran)',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            name: z.string().min(3).max(150).optional(),
            isActive: z.boolean().optional(),
            roles: z.array(z.enum(['admin', 'hrd', 'interviewer', 'pimpinan', 'applicant'])).min(1).optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Pengguna diperbarui', ...json(z.object({ data: z.object({ id: z.number().int(), isActive: z.boolean(), roles: z.array(z.string()) }) })) },
    404: { description: 'Tidak ditemukan', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/admin/vacancies/{id}',
  tags: ['Vacancies'],
  summary: 'Hapus lowongan (ditolak bila sudah ada lamaran)',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    204: { description: 'Lowongan dihapus' },
    409: { description: 'Sudah ada lamaran', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/admin/form-templates/{id}',
  tags: ['Forms'],
  summary: 'Hapus template formulir (ditolak bila dipakai lowongan/lamaran)',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    204: { description: 'Template dihapus' },
    409: { description: 'Masih dipakai', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/admin/form-template-versions/{id}',
  tags: ['Forms'],
  summary: 'Hapus versi formulir draft (versi terbit terkunci)',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: {
    204: { description: 'Versi dihapus' },
    409: { description: 'Terkunci / masih dipakai', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/admin/applications/{id}/documents/{documentId}',
  tags: ['Applications'],
  summary: 'Hapus berkas lamaran (admin/HRD)',
  security: [{ cookieAuth: [] }],
  parameters: [
    vacancyIdParam,
    { name: 'documentId', in: 'path', required: true, schema: { type: 'integer' } },
  ],
  responses: { 204: { description: 'Berkas dihapus' } },
});

registry.registerPath({
  method: 'delete',
  path: '/applications/{code}',
  tags: ['Applications'],
  summary: 'Hapus lamaran draft milik sendiri',
  security: [{ cookieAuth: [] }],
  parameters: [codeParam],
  responses: {
    204: { description: 'Lamaran dihapus' },
    409: { description: 'Bukan draft', content: { 'application/json': { schema: ErrorSchema } } },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/admin/applications/{id}',
  tags: ['Applications'],
  summary: 'Hapus lamaran permanen (admin/HRD)',
  security: [{ cookieAuth: [] }],
  parameters: [vacancyIdParam],
  responses: { 204: { description: 'Lamaran dihapus' } },
});

const generator = new OpenApiGeneratorV31(registry.definitions);

export const openApiDocument = generator.generateDocument({
  openapi: '3.1.0',
  info: {
    title: 'API Penerimaan Pegawai',
    version: '0.1.0',
    description:
      'API untuk pengelolaan lowongan, lamaran, seleksi, dan skrining AI pada penerimaan pegawai.',
  },
  servers: [{ url: `${env.API_URL}/api/v1`, description: 'API v1' }],
  tags: [
    { name: 'Health', description: 'Status layanan' },
    { name: 'Auth', description: 'Autentikasi dan sesi' },
    { name: 'Master Data', description: 'Unit kerja, jabatan, pendidikan, jenis dokumen' },
    { name: 'Vacancies', description: 'Lowongan publik dan pengelolaan admin' },
    { name: 'Forms', description: 'Template dan versi formulir lamaran' },
    { name: 'Applications', description: 'Lamaran pelamar dan tracking publik' },
    { name: 'Interviews', description: 'Wawancara dan penilaian panelis' },
    { name: 'Announcements', description: 'Pengumuman publik dan pengelolaan admin' },
    { name: 'Reports', description: 'Laporan ringkasan, funnel, rekap, dan ekspor CSV' },
    { name: 'Settings', description: 'Pengaturan instansi dan pengelolaan pengguna' },
  ],
});

const documentWithSecurity = openApiDocument as typeof openApiDocument & {
  components?: Record<string, unknown>;
};

documentWithSecurity.components = {
  ...(documentWithSecurity.components ?? {}),
  securitySchemes: {
    cookieAuth: {
      type: 'apiKey',
      in: 'cookie',
      name: env.SESSION_COOKIE_NAME,
    },
  },
};
