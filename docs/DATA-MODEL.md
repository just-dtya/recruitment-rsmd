# Model Data

Database: **PostgreSQL 17**, diakses lewat **Prisma ORM**. Semua tabel memakai `int` auto-increment kecuali disebut lain, `timestamps`, dan `deletedAt` hanya pada tabel yang memang perlu arsip. Data dinamis disimpan di `jsonb`. `Int` cukup untuk volume 2.000–10.000 lamaran per periode; `BigInt` baru dipertimbangkan bila volume tumbuh jauh di atas itu.

## Konvensi

- Model Prisma `PascalCase`, tabel `snake_case` plural lewat `@@map`.
- Foreign key memakai `ON DELETE RESTRICT` kecuali relasi anak yang aman di-cascade.
- Uang, skor, dan bobot memakai `Decimal` (`numeric(8,2)`).
- Waktu memakai `DateTime @db.Timestamptz`.
- JSON memakai `Json` (PostgreSQL `jsonb`).
- NIK dan secret TOTP dienkripsi di aplikasi (AES-256-GCM, key dari `ENCRYPTION_KEY`) dan disimpan juga `nik_hash` (SHA-256) untuk uniqueness/pencarian.
- Teks hasil OCR disimpan di object storage privat, bukan di DB; DB hanya menyimpan path dan metadata.
- Snapshot schema/form disimpan agar data lama tetap terbaca.
- Semua perubahan status dan akses berkas dicatat di audit log.
- Query laporan yang rumit memakai `$queryRaw`; jangan memaksa semua ke Prisma query builder.

Contoh pemetaan Prisma:

```prisma
model Application {
  id          Int               @id @default(autoincrement())
  code        String            @unique
  vacancyId   Int               @map("vacancy_id")
  status      ApplicationStatus
  requirements Json?
  aiScore     Decimal?          @db.Decimal(5, 2) @map("ai_score")
  submittedAt DateTime?         @db.Timestamptz @map("submitted_at")

  vacancy Vacancy @relation(fields: [vacancyId], references: [id], onDelete: Restrict)

  @@index([vacancyId, status])
  @@map("applications")
}
```

Enum dan tipe domain didefinisikan di `schema.prisma`; jangan memakai string bebas untuk status.

## 1. Identitas dan akses

### `users`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | int PK | |
| name | string(150) | |
| email | string(190) unique | |
| password_hash | string | argon2id |
| phone | string(30) nullable | |
| email_verified_at | timestamptz nullable | |
| is_active | boolean default true | |
| two_factor_secret | text nullable encrypted | AES-256-GCM; admin/HRD |
| two_factor_enabled | boolean default false | |
| two_factor_confirmed_at | timestamptz nullable | |
| last_login_at | timestamptz nullable | |
| timestamps | | |

### `applicant_profiles`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | int PK | |
| user_id | FK users unique | |
| nik_encrypted | text | AES-256-GCM |
| nik_hash | char(64) unique | SHA-256 |
| birth_date | date nullable | |
| birth_place | string(100) nullable | |
| gender | string(20) nullable | tidak dikirim ke AI |
| address | text nullable | |
| city | string(100) nullable | |
| province | string(100) nullable | |
| postal_code | string(10) nullable | |
| education_level_id | FK education_levels nullable | |
| institution | string(150) nullable | |
| major | string(120) nullable | |
| gpa | numeric(4,2) nullable | |
| graduation_year | smallint nullable | |
| timestamps | | |

### `login_histories`

`id`, `user_id`, `ip`, `user_agent`, `logged_in_at`. Index `(user_id, logged_in_at)`.

### `consents`

`id`, `user_id`, `application_id nullable`, `type` (privacy, terms), `version`, `accepted_at`, `ip`.

### `email_verification_tokens`

`id`, `user_id`, `token_hash` unique, `expires_at`, `used_at nullable`, `created_at`.

### `password_reset_tokens`

`id`, `user_id`, `token_hash` unique, `expires_at`, `used_at nullable`, `created_at`.

### Role dan permission

RBAC eksplisit di Prisma:

- `roles`: `id`, `name` unique, `description`.
- `permissions`: `id`, `name` unique, `description`.
- `role_permissions`: `role_id`, `permission_id` (unique pasangan).
- `user_roles`: `user_id`, `role_id` (unique pasangan).

Role awal: `admin`, `hrd`, `interviewer`, `pimpinan`, `applicant`. Permission dicek lewat middleware ability, bukan hanya nama role.

Session login disimpan di Redis dengan cookie `pp_session`, bukan di DB. Cookie CSRF `pp_csrf` memakai pola double-submit. Logout dan 2FA berhasil meregenerasi session ID. Saat test, session store memakai memory store agar tidak butuh Redis.

## 2. Master data

### `work_units`

`id`, `code` unique, `name`, `parent_id nullable`, `is_active`, `timestamps`.

### `positions`

`id`, `code` unique, `position_code` unique (varchar 3, tepat 3 digit angka), `name`, `work_unit_id`, `is_active`, `timestamps`.

### `education_levels`

`id`, `code` unique, `participant_code` (varchar 3, nullable, 1–3 digit angka untuk nomor peserta; boleh sama untuk beberapa jenjang, mis. 1 = SMA & D1, 2 = D2 & D3), `name`, `order`, `is_active`.

Contoh: SMA/SMK, D3, D4, S1, S2, S3.

### `document_types`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | int PK | |
| code | string unique | mis. `ktp`, `ijazah`, `transkrip`, `skck` |
| name | string | |
| description | text nullable | |
| allowed_mime | jsonb | `["application/pdf","image/jpeg"]` |
| max_size_mb | smallint default 5 | |
| requires_ocr | boolean default true | |
| is_active | boolean default true | |
| timestamps | | |

### `employment_types`

`id`, `code` unique (varchar 40, tersimpan di `vacancies.employment_type`), `name`, `sort_order`, `is_active`, `timestamps`.

Contoh: `tetap` (Tetap), `kontrak` (Kontrak), `harian` (Harian Lepas), `magang` (Magang). Baris baru dibuat lewat `POST /admin/master-data/employment-types`.

### `formation_code_settings`

`id`, `hospital_code` unique (varchar 20, awalan kode formasi, mis. `RSUD`), `next_sequence` (nomor urut formasi berikutnya), `timestamps`. Satu baris aktif; nomor urut dipakai lalu dinaikkan otomatis setiap lowongan baru dibuat.

### `settings`

`key` string PK, `value` jsonb, `updated_by`, `updated_at`. Untuk identitas instansi, retensi, batas upload, dan konfigurasi lain yang tidak sensitif.

## 3. Rekrutmen

### `vacancies`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | int PK | |
| code | string unique | |
| slug | string unique | |
| title | string | |
| position_id | FK positions | |
| work_unit_id | FK work_units | |
| education_level_id | FK education_levels nullable (set null) | kualifikasi pendidikan formasi |
| formation_code | string unique nullable | `<kode RSUD>-<jabatan 3 digit>-<kode pendidikan>-<nomor urut 3 digit>`, mis. `RSUD-101-S1-001` |
| description | text | |
| employment_type | FK employment_types.code (restrict) | tetap/kontrak/dll; harus kode aktif di master |
| quota | smallint | |
| location | string nullable | |
| opened_at | timestamptz | |
| closed_at | timestamptz | |
| announcement_at | timestamptz nullable | |
| status | string | `draft`, `published`, `closed`, `archived` |
| form_template_version_id | FK form_template_versions | |
| requirements | jsonb | syarat keras + soft |
| scoring_weights | jsonb | bobot per kriteria |
| created_by | FK users | |
| timestamps | | |

Contoh `requirements`:

```json
{
  "education_min": "S1",
  "majors": ["Teknik Informatika", "Sistem Informasi"],
  "gpa_min": 3.0,
  "experience_years": 0,
  "certifications": [],
  "max_age": null,
  "notes": "Usia hanya diisi bila diwajibkan regulasi formasi."
}
```

### `form_templates`

`id`, `name`, `description`, `created_by`, `timestamps`.

### `form_template_versions`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | int PK | |
| form_template_id | FK form_templates | |
| version | smallint | |
| status | string | `draft`, `published`, `archived` |
| schema | jsonb | definisi form |
| published_at | timestamptz nullable | |
| published_by | FK users nullable | |
| timestamps | | |

Unique `(form_template_id, version)`. Setelah `published`, `schema` tidak boleh diubah; perubahan membuat versi baru.

Contoh schema:

```json
{
  "sections": [
    {
      "key": "data_pribadi",
      "title": "Data Pribadi",
      "description": "Sesuaikan dengan dokumen resmi.",
      "fields": [
        {
          "key": "nama_lengkap",
          "type": "text",
          "label": "Nama Lengkap",
          "required": true,
          "max": 150,
          "help": "Sesuai KTP"
        },
        {
          "key": "pendidikan",
          "type": "select",
          "label": "Pendidikan Terakhir",
          "required": true,
          "options": [
            { "value": "s1", "label": "S1" },
            { "value": "s2", "label": "S2" }
          ]
        },
        {
          "key": "berkas_ijazah",
          "type": "file",
          "label": "Ijazah",
          "required": true,
          "document_type": "ijazah",
          "accept": ["application/pdf"],
          "max_mb": 5
        }
      ]
    }
  ],
  "logic": [
    {
      "if": { "field": "pendidikan", "op": "eq", "value": "s2" },
      "then": { "show": ["judul_tesis"] }
    }
  ]
}
```

Operator logic yang didukung di MVP: `eq`, `neq`, `in`, `not_in`, `gt`, `lt`, `is_empty`, `is_not_empty`.

### `vacancy_stages`

`id`, `vacancy_id`, `code`, `name`, `type`, `order`, `is_active`, `config` jsonb. Tipe: `administration`, `hr_review`, `interview`, `announcement`, `objection`.

### `vacancy_documents`

`id`, `vacancy_id`, `document_type_id`, `is_mandatory`, `order`, `notes`. Unique `(vacancy_id, document_type_id)`.

### `screening_criteria`

`id`, `vacancy_id`, `code`, `label`, `description`, `type` (`hard`/`soft`), `weight` numeric, `source` (`form`, `document`, `profile`), `config` jsonb, `order`.

Kriteria `hard` dipakai filter deterministik. Kriteria `soft` dinilai LLM dan diberi bobot.

### `applications`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | int PK | |
| code | string unique | `APP-2026-XXXXXX` |
| participant_no | string nullable (index) | angka saja dari kode formasi (mis. `11133001`), diisi saat submit; sama untuk pelamar dalam satu formasi |
| vacancy_id | FK vacancies | |
| user_id | FK users | |
| form_template_version_id | FK form_template_versions | |
| status | string | lihat enum |
| current_stage_id | FK vacancy_stages nullable | |
| submitted_at | timestamptz nullable | |
| decided_at | timestamptz nullable | |
| decision | string nullable | `accepted`, `rejected`, `reserve` |
| ai_score | numeric(5,2) nullable | |
| hr_score | numeric(5,2) nullable | |
| final_score | numeric(5,2) nullable | |
| rank | integer nullable | |
| source | string default `web` | |
| timestamps | | |

Unique parsial `(vacancy_id, user_id)` untuk lamaran yang tidak `withdrawn`.

### `form_submissions`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | int PK | |
| application_id | FK applications unique | |
| form_template_version_id | FK | |
| answers | jsonb | key field → value |
| schema_snapshot | jsonb | salinan schema saat submit |
| submitted_at | timestamptz | |
| timestamps | | |

### `application_documents`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | int PK | |
| application_id | FK applications | |
| document_type_id | FK document_types | |
| field_key | string nullable | jika berasal dari field file |
| original_name | string | |
| storage_path | string | privat |
| mime_type | string | hasil deteksi server |
| size_bytes | int | |
| checksum | char(64) | SHA-256 |
| status | string | `pending`, `verified`, `rejected`, `unreadable` |
| ocr_status | string | `pending`, `processing`, `done`, `failed`, `skipped` |
| ocr_confidence | numeric(5,2) nullable | |
| page_count | smallint nullable | |
| extracted_text_path | string nullable | object storage |
| reviewed_by | FK users nullable | |
| reviewed_at | timestamptz nullable | |
| notes | text nullable | |
| timestamps | | |

Index `(application_id)`, `(application_id, document_type_id)`.

### `application_status_histories`

`id`, `application_id`, `from_status` nullable, `to_status`, `stage_id` nullable, `actor_id` nullable, `note` text nullable, `is_public` boolean default false, `created_at`.

Index `(application_id, created_at)`.

### `application_notes`

`id`, `application_id`, `author_id`, `body` text, `visibility` (`internal`, `panel`), `created_at`.

### `application_assignments`

`id`, `application_id`, `user_id`, `role` (`reviewer`, `interviewer`), `assigned_by`, `assigned_at`. Unique `(application_id, user_id, role)`.

## 4. Screening AI (tidak dipakai lagi)

> Modul skrining AI dihapus pada 14 Desember 2026 (UI, API, worker, dan antrean). Tabel-tabel di bagian ini sengaja dibiarkan apa adanya di basis data tanpa migrasi destruktif; dokumentasi berikut dipertahankan sebagai arsip.

### `ai_screening_batches`

`id`, `vacancy_id`, `requested_by`, `filters` jsonb, `status` (`queued`, `running`, `completed`, `partial`, `failed`), `total`, `queued_count`, `completed_count`, `failed_count`, `created_at`, `finished_at`.

### `ai_screenings`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | int PK | |
| application_id | FK applications | |
| vacancy_id | FK vacancies | |
| batch_id | FK ai_screening_batches nullable | |
| provider | string | mis. `custom-gateway` |
| model | string | disimpan per run |
| prompt_version | string | |
| status | string | `queued`, `running`, `completed`, `failed`, `needs_review` |
| input_hash | char(64) | untuk idempotensi & cache |
| input_snapshot | jsonb | input **setelah redaksi** |
| result | jsonb | output mentah tervalidasi |
| criteria_scores | jsonb | skor per kriteria |
| total_score | numeric(5,2) nullable | |
| recommendation | string nullable | `recommended`, `review`, `not_recommended` |
| confidence | numeric(4,3) nullable | |
| flags | jsonb | |
| tokens_input | integer nullable | |
| tokens_output | integer nullable | |
| estimated_cost | numeric(12,6) nullable | |
| duration_ms | integer nullable | |
| error_message | text nullable | |
| started_at | timestamptz nullable | |
| finished_at | timestamptz nullable | |
| reviewed_by | FK users nullable | |
| reviewed_at | timestamptz nullable | |
| hr_override | string nullable | `accept`, `reject`, `modify` |
| override_reason | text nullable | |
| timestamps | | |

Index `(application_id, status)`, `(vacancy_id, status)`, `(input_hash)`.

Tidak menyimpan teks dokumen mentah; teks ada di object storage dan `input_snapshot` hanya berisi versi redaksi.

## 5. Seleksi dan pengumuman

### `interviews`

`id`, `application_id`, `stage_id` nullable, `scheduled_at`, `duration_minutes`, `mode` (`onsite`, `online`), `location` nullable, `meeting_url` nullable, `status` (`scheduled`, `completed`, `cancelled`, `no_show`), `created_by`, `timestamps`.

### `interview_panelists`

`id`, `interview_id`, `user_id`, `role` (`lead`, `member`). Unique `(interview_id, user_id)`.

### `interview_scores`

`id`, `interview_id`, `panelist_id` FK users, `rubric` jsonb, `total_score` numeric, `recommendation` string, `notes` text nullable, `submitted_at`. Unique `(interview_id, panelist_id)`.

### `announcements`

`id`, `vacancy_id`, `type` (`invitation`, `result`, `general`), `title`, `slug` unique, `body` text, `published_at` nullable, `published_by`, `attachment_path` nullable, `is_public` boolean, `timestamps`.

### `announcement_recipients`

`id`, `announcement_id`, `application_id`, `read_at` nullable. Unique `(announcement_id, application_id)`.

### `objections`

| Kolom | Tipe | Catatan |
|---|---|---|
| id | int PK | |
| application_id | FK applications | |
| reason | text | |
| evidence_path | string nullable | privat |
| status | string | `submitted`, `in_review`, `accepted`, `rejected` |
| submitted_at | timestamptz | |
| deadline_at | timestamptz | |
| reviewed_by | FK users nullable | |
| reviewed_at | timestamptz nullable | |
| decision_note | text nullable | |
| timestamps | | |

## 6. Operasional

### `report_exports`

`id`, `type`, `filters` jsonb, `status` (`queued`, `processing`, `done`, `failed`), `file_path` nullable, `requested_by`, `completed_at`, `timestamps`.

### `audit_logs`

`id`, `actor_id` nullable, `action`, `subject_type`, `subject_id`, `properties` jsonb, `ip`, `user_agent`, `created_at`.

Index `(subject_type, subject_id, created_at)` dan `(actor_id, created_at)`.

### `saved_views`

`id`, `user_id`, `module`, `name`, `filters` jsonb, `is_default`, `timestamps`. Unique `(user_id, module, name)`.

### `notifications`

`id`, `user_id`, `type`, `payload` jsonb, `read_at` nullable, `created_at`.

### Queue dan session

BullMQ dan session login memakai Redis, bukan tabel database. Tidak ada tabel `jobs`, `failed_jobs`, atau `sessions`.

## 7. Enum status lamaran

```
draft
submitted
administration
ai_screening
hr_review
interview
announcement
accepted
rejected
reserve
withdrawn
```

Aturan:

- `draft` → `submitted` hanya lewat submit.
- `submitted` → `administration` otomatis saat masuk antrian verifikasi.
- `administration` → `hr_review`.
- `hr_review` → `interview` atau `rejected` atau `reserve`.
- `interview` → `announcement` atau `rejected` atau `reserve`.
- `announcement` → `accepted` / `rejected` / `reserve`.
- `withdrawn` hanya dari status sebelum keputusan final.

## 8. Index penting

```sql
CREATE INDEX idx_applications_vacancy_status ON applications (vacancy_id, status);
CREATE INDEX idx_applications_submitted_at ON applications (submitted_at DESC);
CREATE INDEX idx_applications_final_score ON applications (vacancy_id, final_score DESC);
CREATE INDEX idx_applications_search ON applications USING gin (code gin_trgm_ops);
CREATE INDEX idx_documents_application ON application_documents (application_id);
CREATE INDEX idx_ai_screenings_application_status ON ai_screenings (application_id, status);
CREATE INDEX idx_ai_screenings_vacancy_status ON ai_screenings (vacancy_id, status);
CREATE INDEX idx_status_histories_application ON application_status_histories (application_id, created_at);
CREATE INDEX idx_vacancies_status_open ON vacancies (status, opened_at DESC);
CREATE INDEX idx_form_versions_template ON form_template_versions (form_template_id, version DESC);
```

Aktifkan `pg_trgm` untuk pencarian nama/kode. Untuk laporan, gunakan materialized view atau cache agregat, bukan query berat berulang.

## 9. Retensi dan penghapusan

| Data | Retensi awal | Catatan |
|---|---|---|
| Berkas lamaran | 2 tahun setelah pengumuman final | dapat dikonfigurasi |
| Teks OCR | 1 tahun | atau selama berkas ada |
| `input_snapshot` AI | 1 tahun | sudah diredaksi |
| Audit log | 5 tahun | kebutuhan akuntabilitas |
| Login history | 1 tahun | |
| Lamaran ditolak | tetap ada sesuai retensi | untuk audit |

Penghapusan dilakukan lewat job terjadwal, dengan catatan di audit log. Hak subjek data (akses/koreksi/hapus) ditangani lewat prosedur manual yang tercatat.
