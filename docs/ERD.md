# ERD — Sistem Penerimaan Pegawai

Dokumen ini menggambarkan **ERD aplikasi yang berjalan saat ini** berdasarkan `backend/prisma/schema.prisma` dan migrasi yang sudah diterapkan. Database: **PostgreSQL 17** dengan **Prisma ORM**.

Catatan penting:

- ERD dibagi per domain agar mudah dibaca. Semua diagram memakai database yang sama.
- Tabel arsip modul skrining AI (`ai_screening_batches`, `ai_screenings`, dan `screening_criteria`) **tidak dimasukkan ke ERD aktif** karena modul AI sudah dihapus pada 14 Desember 2026. Tabel tersebut masih ada di database tanpa migrasi destruktif.
- Redis (session login dan antrean BullMQ) bukan bagian database relasional, jadi tidak muncul di ERD.
- Beberapa kolom menyimpan referensi longgar yang tidak memiliki foreign key Prisma, misalnya `consents.application_id`; kolom tersebut tetap dicatat pada tabelnya.

## Cara membaca notasi

| Notasi | Arti |
|---|---|
| `||` | tepat satu |
| `|o` | nol atau satu |
| `o{` | nol atau banyak |
| `|{` | satu atau banyak |
| `PK` / `FK` | primary key / foreign key |

---

## 1. Identitas, akun, dan akses

Gambar: [PNG](images/erd-identitas-akses.png) · [SVG](images/erd-identitas-akses.svg)

```mermaid
erDiagram
  USERS ||--o| APPLICANT_PROFILES : "memiliki profil"
  EDUCATION_LEVELS |o--o{ APPLICANT_PROFILES : "mengklasifikasikan"
  USERS ||--o{ USER_ROLES : "memiliki"
  ROLES ||--o{ USER_ROLES : "diberikan ke"
  ROLES ||--o{ ROLE_PERMISSIONS : "memiliki"
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : "termasuk"
  USERS ||--o{ EMAIL_VERIFICATION_TOKENS : "pemilik"
  USERS ||--o{ PASSWORD_RESET_TOKENS : "pemilik"
  USERS ||--o{ LOGIN_HISTORIES : "riwayat login"
  USERS ||--o{ CONSENTS : "persetujuan"
  USERS ||--o{ NOTIFICATIONS : "notifikasi"
  USERS ||--o{ SAVED_VIEWS : "tampilan tersimpan"
  USERS |o--o{ AUDIT_LOGS : "aktor"

  USERS {
    int id PK
    varchar name
    varchar email
    varchar password_hash
    varchar phone
    boolean is_active
    boolean two_factor_enabled
    text two_factor_secret
    timestamptz last_login_at
    timestamptz deleted_at
  }

  EDUCATION_LEVELS {
    int id PK
    varchar code
    varchar participant_code
    varchar name
  }

  APPLICANT_PROFILES {
    int id PK
    int user_id FK
    text nik_encrypted
    varchar nik_hash
    date birth_date
    varchar gender
    text address
    int education_level_id FK
    varchar institution
    varchar major
    decimal gpa
    int graduation_year
  }

  ROLES {
    int id PK
    varchar name
    varchar description
  }

  PERMISSIONS {
    int id PK
    varchar name
    varchar description
  }

  USER_ROLES {
    int user_id PK
    int role_id PK
  }

  ROLE_PERMISSIONS {
    int role_id PK
    int permission_id PK
  }

  EMAIL_VERIFICATION_TOKENS {
    int id PK
    int user_id FK
    varchar token_hash
    timestamptz expires_at
    timestamptz used_at
  }

  PASSWORD_RESET_TOKENS {
    int id PK
    int user_id FK
    varchar token_hash
    timestamptz expires_at
    timestamptz used_at
  }

  LOGIN_HISTORIES {
    int id PK
    int user_id FK
    varchar ip
    text user_agent
    timestamptz logged_in_at
  }

  CONSENTS {
    int id PK
    int user_id FK
    int application_id
    varchar type
    varchar version
    timestamptz accepted_at
    varchar ip
  }

  NOTIFICATIONS {
    int id PK
    int user_id FK
    varchar type
    jsonb payload
    timestamptz read_at
  }

  SAVED_VIEWS {
    int id PK
    int user_id FK
    varchar module
    varchar name
    jsonb filters
    boolean is_default
  }

  AUDIT_LOGS {
    int id PK
    int actor_id FK
    varchar action
    varchar subject_type
    varchar subject_id
    jsonb properties
    varchar ip
    text user_agent
    timestamptz created_at
  }
```

**Peran seed:** `admin`, `hrd`, `interviewer`, `pimpinan`, `applicant`. Session login (`pp_session`) disimpan di Redis, bukan di tabel `sessions`.

---

## 2. Master data, lowongan, dan formulir

Gambar: [PNG](images/erd-master-lowongan-formulir.png) · [SVG](images/erd-master-lowongan-formulir.svg)

```mermaid
erDiagram
  WORK_UNITS |o--o{ WORK_UNITS : "induk unit"
  WORK_UNITS ||--o{ POSITIONS : "memiliki jabatan"
  WORK_UNITS ||--o{ VACANCIES : "unit penempatan"
  POSITIONS ||--o{ VACANCIES : "jabatan lowongan"
  EDUCATION_LEVELS |o--o{ VACANCIES : "kualifikasi pendidikan"
  EMPLOYMENT_TYPES ||--o{ VACANCIES : "jenis kepegawaian"
  DOCUMENT_TYPES ||--o{ VACANCY_DOCUMENTS : "jenis dokumen"
  VACANCIES ||--o{ VACANCY_DOCUMENTS : "syarat dokumen"
  VACANCIES ||--o{ VACANCY_STAGES : "tahapan seleksi"
  FORM_TEMPLATES ||--o{ FORM_TEMPLATE_VERSIONS : "memiliki versi"
  FORM_TEMPLATE_VERSIONS |o--o{ VACANCIES : "dipakai lowongan"
  USERS ||--o{ VACANCIES : "membuat"
  USERS ||--o{ FORM_TEMPLATES : "membuat"
  USERS |o--o{ FORM_TEMPLATE_VERSIONS : "menerbitkan"

  USERS {
    int id PK
    varchar name
    varchar email
  }

  WORK_UNITS {
    int id PK
    varchar code
    varchar name
    int parent_id FK
    boolean is_active
  }

  POSITIONS {
    int id PK
    varchar code
    varchar position_code
    varchar name
    int work_unit_id FK
    boolean is_active
  }

  EDUCATION_LEVELS {
    int id PK
    varchar code
    varchar participant_code
    varchar name
    int sort_order
    boolean is_active
  }

  EMPLOYMENT_TYPES {
    int id PK
    varchar code
    varchar name
    int sort_order
    boolean is_active
  }

  DOCUMENT_TYPES {
    int id PK
    varchar code
    varchar name
    text description
    jsonb allowed_mime
    int max_size_mb
    boolean requires_ocr
    boolean is_active
  }

  FORMATION_CODE_SETTINGS {
    int id PK
    varchar hospital_code
    int next_sequence
  }

  SETTINGS {
    varchar key PK
    jsonb value
    int updated_by
    timestamptz updated_at
  }

  FORM_TEMPLATES {
    int id PK
    varchar name
    text description
    int created_by FK
  }

  FORM_TEMPLATE_VERSIONS {
    int id PK
    int form_template_id FK
    int version
    varchar status
    jsonb schema
    timestamptz published_at
    int published_by FK
  }

  VACANCIES {
    int id PK
    varchar code
    varchar slug
    varchar title
    int position_id FK
    int work_unit_id FK
    int education_level_id FK
    varchar formation_code
    text description
    varchar employment_type FK
    int quota
    varchar location
    timestamptz opened_at
    timestamptz closed_at
    timestamptz announcement_at
    varchar status
    int form_template_version_id FK
    jsonb requirements
    jsonb scoring_weights
    int created_by FK
  }

  VACANCY_STAGES {
    int id PK
    int vacancy_id FK
    varchar code
    varchar name
    varchar type
    int sort_order
    boolean is_active
    jsonb config
  }

  VACANCY_DOCUMENTS {
    int id PK
    int vacancy_id FK
    int document_type_id FK
    boolean is_mandatory
    int sort_order
    text notes
  }
```

**Aturan kode formasi:** `vacancies.formation_code` dibentuk dari `<kode RSUD>-<kode jabatan 3 digit>-<kode pendidikan>-<nomor urut 3 digit>`. `formation_code_settings` menyimpan kode RSUD dan nomor urut berikutnya. `education_levels.code` dipakai untuk kode formasi, sedangkan `education_levels.participant_code` (boleh sama untuk beberapa jenjang) dipakai untuk nomor peserta.

**Formulir:** `form_template_versions.schema` menyimpan JSON `{ sections: [{ key, title, fields: [...] }] }`. Versi berstatus `PUBLISHED` bersifat immutable; perubahan membuat versi baru. `applications.form_template_version_id` dan `form_submissions.schema_snapshot` mengikat lamaran ke versi/schema saat lamaran dibuat/dikirim.

**Catatan arsip:** `screening_criteria` masih ada di schema Prisma (relasi ke `vacancies`) tetapi tidak lagi dipakai oleh modul aktif setelah penghapusan screening AI.

---

## 3. Lamaran, jawaban, berkas, dan riwayat

Gambar: [PNG](images/erd-lamaran-berkas.png) · [SVG](images/erd-lamaran-berkas.svg)

```mermaid
erDiagram
  USERS ||--o{ APPLICATIONS : "melamar"
  VACANCIES ||--o{ APPLICATIONS : "menerima lamaran"
  FORM_TEMPLATE_VERSIONS ||--o{ APPLICATIONS : "versi formulir"
  VACANCY_STAGES |o--o{ APPLICATIONS : "tahap saat ini"
  APPLICATIONS ||--o| FORM_SUBMISSIONS : "jawaban"
  FORM_TEMPLATE_VERSIONS ||--o{ FORM_SUBMISSIONS : "versi jawaban"
  APPLICATIONS ||--o{ APPLICATION_DOCUMENTS : "berkas"
  DOCUMENT_TYPES ||--o{ APPLICATION_DOCUMENTS : "jenis berkas"
  USERS |o--o{ APPLICATION_DOCUMENTS : "reviewer"
  APPLICATIONS ||--o{ APPLICATION_STATUS_HISTORIES : "riwayat status"
  VACANCY_STAGES |o--o{ APPLICATION_STATUS_HISTORIES : "tahap"
  USERS |o--o{ APPLICATION_STATUS_HISTORIES : "aktor"
  APPLICATIONS ||--o{ APPLICATION_NOTES : "catatan"
  USERS ||--o{ APPLICATION_NOTES : "penulis"
  APPLICATIONS ||--o{ APPLICATION_ASSIGNMENTS : "penugasan"
  USERS ||--o{ APPLICATION_ASSIGNMENTS : "ditugaskan"

  USERS {
    int id PK
    varchar name
    varchar email
  }

  VACANCIES {
    int id PK
    varchar code
    varchar title
    varchar formation_code
  }

  VACANCY_STAGES {
    int id PK
    int vacancy_id FK
    varchar code
    varchar name
    varchar type
  }

  FORM_TEMPLATE_VERSIONS {
    int id PK
    int form_template_id FK
    int version
    varchar status
  }

  DOCUMENT_TYPES {
    int id PK
    varchar code
    varchar name
  }

  APPLICATIONS {
    int id PK
    varchar code
    varchar participant_no
    int vacancy_id FK
    int user_id FK
    int form_template_version_id FK
    varchar status
    int current_stage_id FK
    timestamptz submitted_at
    timestamptz decided_at
    varchar decision
    decimal ai_score
    decimal hr_score
    decimal final_score
    int rank
    varchar source
  }

  FORM_SUBMISSIONS {
    int id PK
    int application_id FK
    int form_template_version_id FK
    jsonb answers
    jsonb schema_snapshot
    timestamptz submitted_at
  }

  APPLICATION_DOCUMENTS {
    int id PK
    int application_id FK
    int document_type_id FK
    varchar field_key
    varchar original_name
    varchar storage_path
    varchar mime_type
    bigint size_bytes
    varchar checksum
    varchar status
    varchar ocr_status
    decimal ocr_confidence
    int page_count
    varchar extracted_text_path
    int reviewed_by FK
    timestamptz reviewed_at
    text notes
  }

  APPLICATION_STATUS_HISTORIES {
    int id PK
    int application_id FK
    varchar from_status
    varchar to_status
    int stage_id FK
    int actor_id FK
    text note
    boolean is_public
    timestamptz created_at
  }

  APPLICATION_NOTES {
    int id PK
    int application_id FK
    int author_id FK
    text body
    varchar visibility
    timestamptz created_at
  }

  APPLICATION_ASSIGNMENTS {
    int id PK
    int application_id FK
    int user_id FK
    varchar role
    int assigned_by
    timestamptz assigned_at
  }
```

**Status lamaran:** `DRAFT`, `SUBMITTED`, `ADMINISTRATION`, `HR_REVIEW`, `INTERVIEW`, `ANNOUNCEMENT`, `ACCEPTED`, `REJECTED`, `RESERVE`, `WITHDRAWN`. Nilai `AI_SCREENING` masih ada di enum Prisma untuk kompatibilitas data, tetapi tidak dipakai alur aktif.

**Nomor peserta:** `applications.participant_no` diisi saat submit, berupa digit saja, dan dipakai bersama oleh pelamar dalam satu formasi. Pembeda antarpelamar adalah `applications.code`.

**Berkas:** disimpan di storage privat (volume `UPLOAD_DIR`), bukan di database. Database hanya menyimpan metadata, path, checksum SHA-256, status verifikasi, dan status OCR.

---

## 4. Wawancara, pengumuman, sanggah, dan laporan

Gambar: [PNG](images/erd-seleksi-pengumuman.png) · [SVG](images/erd-seleksi-pengumuman.svg)

```mermaid
erDiagram
  APPLICATIONS ||--o{ INTERVIEWS : "dijadwalkan"
  VACANCY_STAGES |o--o{ INTERVIEWS : "tahap wawancara"
  USERS ||--o{ INTERVIEWS : "membuat jadwal"
  INTERVIEWS ||--o{ INTERVIEW_PANELISTS : "panelis"
  USERS ||--o{ INTERVIEW_PANELISTS : "menjadi panelis"
  INTERVIEWS ||--o{ INTERVIEW_SCORES : "penilaian"
  USERS ||--o{ INTERVIEW_SCORES : "penilai"
  VACANCIES ||--o{ ANNOUNCEMENTS : "pengumuman lowongan"
  USERS |o--o{ ANNOUNCEMENTS : "menerbitkan"
  ANNOUNCEMENTS ||--o{ ANNOUNCEMENT_RECIPIENTS : "penerima"
  APPLICATIONS ||--o{ ANNOUNCEMENT_RECIPIENTS : "lamaran penerima"
  APPLICATIONS ||--o{ OBJECTIONS : "sanggah"
  USERS |o--o{ OBJECTIONS : "meninjau"
  USERS ||--o{ REPORT_EXPORTS : "membuat ekspor"

  USERS {
    int id PK
    varchar name
    varchar email
  }

  VACANCIES {
    int id PK
    varchar code
    varchar title
  }

  APPLICATIONS {
    int id PK
    varchar code
    varchar participant_no
    varchar status
    int vacancy_id FK
  }

  VACANCY_STAGES {
    int id PK
    int vacancy_id FK
    varchar code
    varchar name
    varchar type
  }

  INTERVIEWS {
    int id PK
    int application_id FK
    int stage_id FK
    timestamptz scheduled_at
    int duration_minutes
    varchar mode
    varchar location
    varchar meeting_url
    varchar status
    int created_by FK
  }

  INTERVIEW_PANELISTS {
    int id PK
    int interview_id FK
    int user_id FK
    varchar role
  }

  INTERVIEW_SCORES {
    int id PK
    int interview_id FK
    int panelist_id FK
    jsonb rubric
    decimal total_score
    varchar recommendation
    text notes
    timestamptz submitted_at
  }

  ANNOUNCEMENTS {
    int id PK
    int vacancy_id FK
    varchar type
    varchar title
    varchar slug
    text body
    timestamptz published_at
    int published_by FK
    varchar attachment_path
    boolean is_public
  }

  ANNOUNCEMENT_RECIPIENTS {
    int id PK
    int announcement_id FK
    int application_id FK
    timestamptz read_at
  }

  OBJECTIONS {
    int id PK
    int application_id FK
    text reason
    varchar evidence_path
    varchar status
    timestamptz submitted_at
    timestamptz deadline_at
    int reviewed_by FK
    timestamptz reviewed_at
    text decision_note
  }

  REPORT_EXPORTS {
    int id PK
    varchar type
    jsonb filters
    varchar status
    varchar file_path
    int requested_by FK
    timestamptz completed_at
  }
```

**Aturan wawancara:** wawancara dapat dijadwalkan untuk lamaran berstatus `HR_REVIEW` atau `INTERVIEW`; status wawancara `SCHEDULED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`. Skor panelis disimpan per `(interview_id, panelist_id)` dan dapat di-upsert.

**Aturan sanggah:** hanya setelah lamaran memiliki keputusan (`ACCEPTED`, `REJECTED`, `RESERVE`), dengan masa sanggah 7 hari dari `vacancy.announcement_at` atau `applications.decided_at`. Satu lamaran tidak dapat memiliki lebih dari satu sanggah aktif (`SUBMITTED`/`IN_REVIEW`).

**Ekspor laporan:** catatan ekspor tersimpan di `report_exports`, sedangkan berkas CSV berada di storage privat. Saat ini ekspor laporan berformat CSV; ekspor PDF laporan belum diimplementasikan (kartu tanda peserta dan detail pelamar sudah dapat dicetak sebagai PDF dari frontend).

---

## 5. Tabel pendukung dan arsip AI

### Operasional

| Tabel | Fungsi |
|---|---|
| `settings` | Konfigurasi key-value instansi (nama situs, nama instansi, versi privasi, retensi) |
| `formation_code_settings` | Awalan kode RSUD dan nomor urut formasi berikutnya |
| `saved_views` | Filter tersimpan per pengguna per modul |
| `audit_logs` | Jejak aksi pengguna/sistem |
| `notifications` | Notifikasi in-app (kanal eksternal belum ditentukan) |
| `report_exports` | Riwayat ekspor laporan |
| `consents` | Persetujuan privasi/ketentuan pengguna |

### Arsip modul AI (tidak dipakai aplikasi aktif)

- `ai_screening_batches`
- `ai_screenings`
- `screening_criteria`

Tabel-tabel ini sengaja dipertahankan di database agar data historis tidak hilang. Jangan menambahkan relasi baru ke tabel arsip kecuali modul AI diaktifkan kembali.

---

## 6. Indeks dan aturan integritas penting

- `applications`: index `(vacancy_id, status)`, `(user_id)`, `(submitted_at)`, `(participant_no)`, `(vacancy_id, final_score)`.
- `application_documents`: index `(application_id)`, `(application_id, document_type_id)`.
- `application_status_histories`: index `(application_id, created_at)`.
- `interviews`: index `(scheduled_at)`.
- `announcements`: index `(vacancy_id, published_at)`.
- `objections`: index `(application_id, status)`.
- `audit_logs`: index `(subject_type, subject_id, created_at)` dan `(actor_id, created_at)`.
- `form_template_versions`: unique `(form_template_id, version)`.
- `vacancy_documents`: unique `(vacancy_id, document_type_id)`.
- `interview_panelists`: unique `(interview_id, user_id)`.
- `interview_scores`: unique `(interview_id, panelist_id)`.
- `announcement_recipients`: unique `(announcement_id, application_id)`.

Aturan unik parsial satu lamaran aktif per pelamar per lowongan (di luar status `WITHDRAWN`) ditegakkan di service aplikasi, bukan hanya di database.

Untuk detail kolom per tabel dan catatan retensi, lihat [DATA-MODEL.md](DATA-MODEL.md).

## 7. Render diagram

Diagram di dokumen ini memakai **Mermaid**. Bisa dirender di GitHub, VS Code dengan ekstensi Markdown Mermaid, atau tempel blok `mermaid` ke [mermaid.live](https://mermaid.live) untuk diekspor menjadi PNG/SVG.
