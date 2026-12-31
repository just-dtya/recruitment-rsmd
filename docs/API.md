# Rancangan API

Base URL: `/api/v1`. Semua respons JSON. Autentikasi memakai **cookie session httpOnly** (store Redis) + proteksi CSRF untuk SPA satu domain. Token Bearer tidak dipakai; alat seperti Postman memakai cookie jar.

**Status implementasi (14 Desember 2026):** seluruh endpoint yang direncanakan sudah aktif — auth, master data, lowongan, formulir, lamaran, tracking, monitoring HRD, wawancara + skor, pengumuman, sanggah, laporan + ekspor CSV, dan OCR worker. Sisa pekerjaan: ekspor PDF dan hardening produksi. SMTP tidak dipakai; kanal notifikasi belum ditentukan.

## Konvensi

### Request

- `Accept: application/json`
- `Content-Type: application/json` (kecuali upload: `multipart/form-data`)
- `X-Requested-With: XMLHttpRequest` untuk SPA.
- Header `Idempotency-Key` didukung pada submit lamaran dan trigger screening.

### Respons sukses

```json
{
  "data": { "id": 1 }
}
```

`request_id` tidak ada di body. Server mengembalikan header `X-Request-Id` (nilai dari header masuk atau UUID baru) dan mencatatnya di log.

### Respons daftar

```json
{
  "data": [],
  "meta": {
    "current_page": 1,
    "per_page": 20,
    "total": 0,
    "last_page": 1
  },
  "links": {
    "next": null,
    "prev": null
  }
}
```

### Respons error

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data yang dikirim tidak valid.",
    "details": {
      "fields": [
        { "path": "email", "message": "Format email tidak valid." }
      ]
    }
  }
}
```

Kode error yang sudah dipakai: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `ROUTE_NOT_FOUND`, `CSRF_INVALID`, `INVALID_CREDENTIALS`, `EMAIL_TAKEN`, `RATE_LIMITED`, `DUPLICATE_DATA`, `INTERNAL_ERROR`, `NO_PENDING_2FA`, `INVALID_2FA_STATE`, `INVALID_2FA_CODE`, `TWO_FACTOR_NOT_SETUP`, `TWO_FACTOR_NOT_ENABLED`, `TWO_FACTOR_ALREADY_ENABLED`, `INVALID_PASSWORD`, `CRYPTO_INVALID`. Endpoint baru boleh menambah kode, tetapi harus dicatat di sini.

### Filter, sort, pagination

```
GET /admin/applications
  ?filter[status]=submitted
  &filter[vacancy_id]=12
  &filter[ai_recommendation]=review
  &filter[education_level]=s1
  &search=budi
  &sort=-final_score
  &per_page=25
  &page=2
```

- `per_page` maksimum 100.
- `sort` memakai prefix `-` untuk descending.
- Filter yang tidak dikenal diabaikan atau ditolak `422` di environment non-production.

### Rate limit

| Kelompok | Limit saat ini |
|---|---|
| Login, register, 2FA | 20 / 15 menit per IP |
| Login gagal (email + IP) | 5 kegagalan / 5 menit; percobaan berikutnya `429 LOGIN_RATE_LIMITED` |
| Upload | 60 / 15 menit per IP |
| API umum | 300 / 15 menit per IP |

Limiter memakai memory store dan dilewati saat test. Untuk deployment multi-instance, pindahkan ke store Redis. Limiter login gagal menormalkan email (trim + lowercase), tidak menghitung login yang berhasil, dan mengirim header `Retry-After` serta `details.retryAfterSeconds` pada respons `429`.

## Autentikasi

### Cookie dan CSRF

- Session disimpan di Redis (memory store saat test) dengan cookie `pp_session`: `HttpOnly`, `SameSite=Lax`, `Path=/`, TTL 8 jam. `Secure` aktif di production atau bila `COOKIE_SECURE=true`.
- Session ID diregenerasi setelah login, registrasi, dan 2FA berhasil (cegah session fixation).
- Semua request yang mengubah data (`POST`, `PUT`, `PATCH`, `DELETE`) wajib menyertakan header `X-CSRF-Token`.
- `GET /auth/csrf` membuat token, menyimpan hash-nya di session, men-set cookie `pp_csrf` yang bisa dibaca JavaScript, dan mengembalikan `{ "data": { "token": "..." } }`.
- Header `X-CSRF-Token` harus sama dengan cookie `pp_csrf` (double-submit) dan hash-nya cocok dengan session. Jika tidak, respons `403 CSRF_INVALID`.
- Klien frontend memakai `credentials: 'include'`. Postman memakai cookie jar dan memanggil `/auth/csrf` lebih dulu.
- Logout menghapus session dari Redis dan kedua cookie.

### `POST /auth/register`

Pelamar mendaftar. Validasi konfirmasi kata sandi dilakukan di klien; server hanya menerima satu `password`.

```json
{
  "name": "Budi Santoso",
  "email": "budi@example.com",
  "phone": "081234567890",
  "password": "KataSandi123",
  "consent": true
}
```

Aturan: nama 3–150 karakter, email valid, kata sandi 10–128 karakter dengan huruf dan angka, `consent` wajib `true`. `phone` opsional.

Respons `201` men-set `pp_session` dan `pp_csrf`:

```json
{
  "data": {
    "user": {
      "id": 1,
      "name": "Budi Santoso",
      "email": "budi@example.com",
      "roles": ["applicant"],
      "permissions": [],
      "twoFactorEnabled": false
    },
    "csrfToken": "..."
  }
}
```

Registrasi langsung membuat sesi dan mencatat consent `PRIVACY` versi `2026-01`.

### `POST /auth/login`

```json
{ "email": "budi@example.com", "password": "KataSandi123" }
```

Tanpa 2FA, respons `200` berisi `user` + `csrfToken` dan men-set cookie sesi.

Jika 2FA aktif, respons `200` berisi `{ "data": { "twoFactorRequired": true, "csrfToken": "..." } }`. Sesi belum terautentikasi penuh; klien harus memanggil `POST /auth/2fa/verify`.

Setelah 5 percobaan gagal untuk kombinasi email + IP yang sama dalam 5 menit, permintaan berikutnya dibalas `429` dengan `error.code = LOGIN_RATE_LIMITED` dan pesan berisi sisa waktu tunggu. Header `Retry-After` dan `error.details.retryAfterSeconds` berisi jumlah detik sampai boleh mencoba lagi. Login yang berhasil tidak dihitung sebagai kegagalan.

### `POST /auth/2fa/verify`

```json
{ "code": "123456" }
```

Memvalidasi kode TOTP dari sesi pending, meregenerasi session, mencatat login, lalu mengembalikan `user` + `csrfToken`. Status `401` bila tidak ada sesi pending atau kode salah.

### Endpoint auth

| Method | Path | Status | Keterangan |
|---|---|---|---|
| GET | `/auth/csrf` | Aktif | Ambil/regenerasi token CSRF |
| POST | `/auth/register` | Aktif | Daftar pelamar + langsung login |
| POST | `/auth/login` | Aktif | Login, mungkin mengembalikan `twoFactorRequired` |
| POST | `/auth/2fa/verify` | Aktif | Verifikasi kode saat login |
| GET | `/auth/me` | Aktif | User + role + permission |
| POST | `/auth/logout` | Aktif | Cabut sesi, `204` |
| POST | `/auth/2fa/setup` | Aktif | Buat secret TOTP baru (terenkripsi di DB) + `otpauthUrl` |
| POST | `/auth/2fa/enable` | Aktif | Konfirmasi kode untuk mengaktifkan 2FA |
| POST | `/auth/2fa/disable` | Aktif | Nonaktifkan; butuh password + kode |
| POST | `/auth/email/verification-notification` | Rencana | Kirim ulang verifikasi |
| GET | `/auth/email/verify/{token}` | Rencana | Verifikasi email |
| POST | `/auth/forgot-password` | Rencana | Kirim link reset |
| POST | `/auth/reset-password` | Rencana | Reset password |
| POST | `/auth/2fa/recovery-codes` | Rencana | Regenerasi kode pemulihan |

Secret TOTP dikembalikan hanya sekali saat setup, disimpan terenkripsi AES-256-GCM dengan `ENCRYPTION_KEY`, dan tidak pernah dikirim ulang.

### Health

| Method | Path | Keterangan |
|---|---|---|
| GET | `/health` | Status proses API |
| GET | `/health/ready` | Cek kesiapan dependensi (DB/Redis) |

### Master data & lowongan (aktif)

Semua endpoint admin di bawah memerlukan sesi + role `admin` atau `hrd`, dan request mutasi memerlukan CSRF.

| Method | Path | Keterangan |
|---|---|---|
| GET | `/public/master-data` | Unit kerja, jabatan, jenjang pendidikan, jenis dokumen (aktif) |
| GET | `/public/vacancies` | Daftar lowongan `PUBLISHED` yang belum lewat tanggal tutup |
| GET | `/public/vacancies/{slug}` | Detail lowongan publik berdasarkan slug |
| GET | `/admin/master-data/work-units` | Daftar unit kerja aktif |
| POST | `/admin/master-data/work-units` | Buat unit kerja (`code`, `name`, `parentId?`); kode duplikat `409 CODE_TAKEN` |
| GET | `/admin/master-data/positions` | Daftar jabatan aktif (+ unit kerja) |
| POST | `/admin/master-data/positions` | Buat jabatan (`code`, `name`, `workUnitId`) |
| GET | `/admin/master-data/education-levels` | Daftar jenjang pendidikan aktif |
| GET | `/admin/master-data/document-types` | Daftar jenis dokumen aktif |
| GET | `/admin/master-data/employment-types` | Daftar jenis kepegawaian aktif; urut `sortOrder`, lalu nama |
| POST | `/admin/master-data/employment-types` | Buat jenis kepegawaian `{code,name,sortOrder?}`; kode duplikat `409 CODE_TAKEN` |
| PATCH | `/admin/master-data/{work-units\|positions\|employment-types}/{id}` | Ubah master (parsial); kode duplikat `409 CODE_TAKEN`, jabatan dengan unit tidak aktif `400 WORK_UNIT_INVALID` |
| GET/POST/PATCH/DELETE | `/admin/master-data/education-levels` | Jenjang pendidikan (kode dipakai kualifikasi lowongan & kode formasi; `participantCode` 1–3 digit dipakai nomor peserta) |
| GET/PUT | `/admin/master-data/formation-code-setting` | Kode RSUD + nomor urut berikutnya untuk kode formasi |
| DELETE | `/admin/master-data/{work-units\|positions\|employment-types}/{id}` | Hapus permanen (`204`); bila masih dipakai lowongan/jabatan ditolak `409 …_IN_USE` |
| GET | `/admin/vacancies?status=` | Daftar semua lowongan; filter opsional `DRAFT/PUBLISHED/CLOSED/ARCHIVED` |
| POST | `/admin/vacancies` | Buat lowongan draft; `code`/`slug` dibuat otomatis, unit kerja mengikuti jabatan; `formationCode` (`<RSUD>-<jabatan 3 digit>-<pendidikan>-<urut 3 digit>`) dibuat otomatis dari kualifikasi pendidikan yang dipilih |
| GET | `/admin/vacancies/{id}` | Detail lowongan admin |
| PATCH | `/admin/vacancies/{id}` | Ubah lowongan; hanya `DRAFT`, selain itu `409 VACANCY_LOCKED` |
| POST | `/admin/vacancies/{id}/publish` | `DRAFT → PUBLISHED` |
| POST | `/admin/vacancies/{id}/close` | `PUBLISHED → CLOSED` |
| POST | `/admin/vacancies/{id}/archive` | `DRAFT/CLOSED → ARCHIVED` |
| DELETE | `/admin/vacancies/{id}` | Hapus permanen (`204`). Bila sudah ada lamaran, hanya boleh untuk yang `ARCHIVED` — seluruh lamaran, berkas, dan data terkait ikut terhapus. Status lain dengan lamaran ditolak `409 VACANCY_HAS_APPLICATIONS` |

Transisi selain di atas ditolak `409 INVALID_TRANSITION`. Lowongan wajib memiliki formulir terbit (`formTemplateVersionId`) sebelum dapat diterbitkan (`400 FORM_REQUIRED`).

### Formulir & lamaran (aktif)

Hak akses: template/versi untuk role `admin`/`hrd`; lamaran khusus role `applicant` dan hanya milik sendiri.

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/form-templates` | Daftar template + versinya |
| POST | `/admin/form-templates` | Buat template (`name`, `description?`) |
| GET | `/admin/form-templates/{id}` | Detail template |
| POST | `/admin/form-templates/{id}/versions` | Buat versi draft baru dari `schema` |
| GET | `/admin/form-template-versions?status=` | Daftar versi (filter status) |
| GET | `/admin/form-template-versions/{id}` | Detail versi |
| PUT | `/admin/form-template-versions/{id}` | Ubah versi draft; versi terbit `409 VERSION_LOCKED` |
| POST | `/admin/form-template-versions/{id}/publish` | Terbitkan versi (immutable) |
| POST | `/applications` | Mulai lamaran `{vacancyId}`; unik per pelamar+lowongan |
| GET | `/applications` | Lamaran saya |
| GET | `/applications/{code}` | Detail: vacancy, `formSchema`, `answers`, `documents`, `timeline` |
| PATCH | `/applications/{code}/draft` | Gabung jawaban draft (hanya `DRAFT`) |
| POST | `/applications/{code}/documents` | Upload `multipart` (`documentTypeId`, `fieldKey?`, `file`); MIME dideteksi server; ukuran maks **1 MB** (`400 FILE_TOO_LARGE`) |
| DELETE | `/applications/{code}/documents/{documentId}` | Hapus berkas (draft saja) |
| GET | `/applications/{code}/documents/{documentId}/url` | URL akses berkas, berlaku 5 menit |
| GET | `/applications/{code}/documents/{documentId}/download?token=` | Unduh berkas via token atau sesi pemilik |
| POST | `/applications/{code}/submit` | Validasi lengkap server lalu `SUBMITTED`; gagal `422` dengan `details.fields` |
| POST | `/applications/{code}/withdraw` | Tarik lamaran (sebelum keputusan final) |
| GET | `/applications/{code}/timeline` | Riwayat status yang boleh dilihat pelamar |
| POST | `/public/tracking` | `{code, email}` → status + linimasa publik; tidak cocok selalu `404` generik |

Schema form: `{sections:[{key,title,fields:[{key,label,type,required,options?,documentTypeId?}]}]}`; tipe field: `text`, `textarea`, `number`, `currency`, `email`, `phone`, `url`, `date`, `datetime`, `select`, `radio`, `multi_select`, `checkbox`, `file` (opsi wajib ≥2 untuk `select`/`radio`/`multi_select`). Berkas disimpan privat dan diakses lewat token bertanda tangan berumur pendek; job OCR diantrikan (worker stub).

### Monitoring HRD (aktif)

Bacaan: `admin`/`hrd`/`pimpinan` semua lamaran; `interviewer` hanya yang ditugaskan padanya. Mutasi: `admin`/`hrd` saja. Lainnya `403`.

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/applications?status=&vacancyId=&search=&page=&perPage=` | Daftar terfilter + pagination `{items,total,page,perPage}` |
| GET | `/admin/applications/{id}` | Detail lengkap (jawaban, berkas, linimasa lengkap, catatan, penugasan) |
| POST | `/admin/applications/{id}/transition` | `{toStatus,note?,isPublic?}`; transisi tidak valid `409 INVALID_TRANSITION` |
| POST | `/admin/applications/{id}/notes` | Catatan `{body,visibility: INTERNAL\|PANEL}` |
| POST | `/admin/applications/{id}/assign` | Tugaskan `{userId,role: REVIEWER\|INTERVIEWER}`; duplikat `409` |
| DELETE | `/admin/applications/{id}/assign/{assignmentId}` | Lepas penugasan |
| POST | `/admin/applications/{id}/documents/{documentId}/review` | `{status: VERIFIED\|REJECTED, notes?}` |
| GET | `/admin/applications/{id}/documents/{documentId}/url` | URL akses berkas (5 menit) |
| GET | `/admin/users?scope=staff\|applicant\|all&activeOnly=true\|false` | Daftar pengguna terpisah staff/pelamar; bawaan `scope=staff` (semua status kecuali `activeOnly=true`) |

Alur status yang diizinkan: `SUBMITTED → ADMINISTRATION → HR_REVIEW → INTERVIEW → ANNOUNCEMENT → ACCEPTED/REJECTED/RESERVE`, dengan penolakan dari `HR_REVIEW`/`INTERVIEW`/`ANNOUNCEMENT`.

### Seleksi: wawancara, pengumuman, sanggah (aktif)

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/interviews?status=&vacancyId=` | Daftar wawancara (pewanwancara hanya miliknya) |
| POST | `/admin/interviews` | Jadwalkan `{applicationId,scheduledAt,durationMinutes,mode,location?,meetingUrl?,panelistIds?}`; lamaran harus `HR_REVIEW`/`INTERVIEW`, selain itu `409` |
| GET | `/admin/interviews/{id}` | Detail + panelis + skor + `averageScore` |
| PATCH | `/admin/interviews/{id}` | Ubah jadwal (hanya `SCHEDULED`) |
| POST | `/admin/interviews/{id}/cancel` | `SCHEDULED → CANCELLED` |
| POST | `/admin/interviews/{id}/complete` | `SCHEDULED → COMPLETED` |
| POST | `/admin/interviews/{id}/scores` | Skor panelis `{rubric?,totalScore,recommendation?,notes?}`; upsert per panelis |
| GET | `/public/announcements` | Pengumuman terbit |
| GET | `/public/announcements/{slug}` | Detail pengumuman terbit |
| GET | `/public/announcements/{slug}/attachment` | Lampiran PDF pengumuman terbit (inline PDF; `404` bila tidak ada/lampiran belum terbit) |
| GET | `/admin/announcements?vacancyId=` | Semua pengumuman admin (termasuk `hasAttachment`) |
| POST | `/admin/announcements` | Buat draft; JSON `{vacancyId,type,title,body}` atau `multipart/form-data` dengan field yang sama + `attachment` PDF opsional (maks. 5 MB) |
| PATCH | `/admin/announcements/{id}` | Ubah draft; yang terbit `409` |
| GET | `/admin/announcements/{id}/attachment` | Lihat lampiran PDF pengumuman oleh admin/HRD |
| POST | `/admin/announcements/{id}/attachment` | Unggah/ganti lampiran PDF draft (`multipart` field `attachment`, maks. 5 MB; terbit `409`) |
| DELETE | `/admin/announcements/{id}/attachment` | Hapus lampiran PDF draft (`204`; terbit `409`) |
| POST | `/admin/announcements/{id}/publish` | Terbitkan (`publishedAt`, `isPublic`) |
| POST | `/admin/announcements/{id}/unpublish` | Tarik pengumuman |
| DELETE | `/admin/announcements/{id}` | Hapus draft |
| POST | `/applications/{code}/objections` | Ajukan sanggah `{reason}` (setelah keputusan, dalam masa sanggah 7 hari) |
| GET | `/applications/{code}/objections` | Sanggah saya |
| GET | `/admin/objections?status=` | Daftar sanggah HRD |
| POST | `/admin/objections/{id}/decide` | Putuskan `{status: ACCEPTED\|REJECTED, decisionNote?}` |

Mode wawancara: `online` wajib `meetingUrl`, `onsite` wajib `location`. Masa sanggah dihitung dari `announcementAt` lowongan (atau `decidedAt`) + 7 hari; lewat dari itu `422 OBJECTION_CLOSED`.

### Laporan & ekspor (aktif)

Bacaan laporan: `admin`/`hrd`/`pimpinan`; membuat ekspor: `admin`/`hrd`.

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/reports/summary` | Total lowongan/lamaran, berkas menunggu, wawancara, sanggah menunggu |
| GET | `/admin/reports/funnel?vacancyId=` | Jumlah lamaran per status + persen (urutan pipeline) |
| GET | `/admin/reports/vacancies/{id}` | Rekap satu lowongan: funnel, wawancara selesai, rata-rata skor, sanggahan |
| POST | `/admin/exports` | Buat ekspor CSV `{type: APPLICATIONS\|VACANCY_SUMMARY, vacancyId?, status?}` (langsung `DONE`) |
| GET | `/admin/exports` | Daftar ekspor |
| GET | `/admin/exports/{id}/download` | Unduh berkas CSV |

### Pengaturan & pengguna (aktif)

Khusus role `admin`/`hrd`.

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/settings` | Daftar pengaturan key-value |
| PUT | `/admin/settings` | Simpan pengaturan `{key, value}` (upsert per key) |
| POST | `/admin/users` | Buat pengguna staff `{name,email,password,roles[]}` (peran `applicant` ditolak; pelamar mendaftar sendiri) |
| PATCH | `/admin/users/{id}` | Ubah `{name?,isActive?,roles?}`; nonaktif tidak dapat login |
| PATCH | `/admin/users/{id}/password` | Ganti password pengguna (khusus `admin`); sesi pengguna tersebut dicabut kecuali sesi pemanggil |
| GET | `/admin/users` | Daftar pengguna terpisah staff/pelamar via `scope` (lihat tabel lamaran) |

## Publik

| Method | Path | Keterangan |
|---|---|---|
| GET | `/public/vacancies` | Daftar lowongan `published` |
| GET | `/public/vacancies/{slug}` | Detail lowongan + dokumen wajib |
| GET | `/public/announcements` | Pengumuman publik (termasuk flag `hasAttachment`) |
| GET | `/public/announcements/{slug}` | Detail pengumuman |
| GET | `/public/announcements/{slug}/attachment` | Unduh lampiran PDF pengumuman yang sudah terbit |
| GET | `/public/site` | Identitas situs publik `{siteName, institutionName}` dari pengaturan (bawaan: Penerimaan Pegawai / Instansi Pemerintah) |
| GET | `/public/master-data` | Jenjang pendidikan, jenis dokumen |
| POST | `/public/tracking` | Lacak lamaran (kode + email) |

### `POST /public/tracking`

```json
{ "code": "APP-2026-7K3M9Q", "email": "budi@example.com" }
```

Respons selalu generik jika tidak cocok:

```json
{
  "data": {
    "code": "APP-2026-7K3M9Q",
    "vacancy": { "title": "Analis Data" },
    "status": "hr_review",
    "timeline": [
      { "status": "submitted", "at": "2026-12-01T10:00:00+07:00", "note": "Lamaran diterima" }
    ]
  }
}
```

Jika tidak cocok: `404` dengan pesan `"Data lamaran tidak ditemukan."` tanpa membedakan kode salah atau email salah.

## Pelamar

Semua endpoint memerlukan auth + role `applicant` + verifikasi email. Resource hanya milik sendiri.

| Method | Path | Keterangan |
|---|---|---|
| POST | `/applications` | Mulai lamaran |
| GET | `/applications` | Daftar lamaran sendiri |
| GET | `/applications/{code}` | Detail + jawaban + dokumen |
| PATCH | `/applications/{code}/draft` | Simpan draft |
| POST | `/applications/{code}/documents` | Upload berkas |
| DELETE | `/applications/{code}/documents/{document}` | Hapus berkas (sebelum submit) |
| GET | `/applications/{code}/documents/{document}/url` | Signed URL |
| POST | `/applications/{code}/submit` | Submit |
| POST | `/applications/{code}/withdraw` | Tarik lamaran |
| GET | `/applications/{code}/timeline` | Riwayat yang boleh dilihat |
| POST | `/applications/{code}/objections` | Ajukan sanggah |
| GET | `/applications/{code}/objections` | Daftar sanggah |

### `POST /applications`

```json
{ "vacancy_id": 12 }
```

Respons `201`: `{ "code": "APP-2026-7K3M9Q", "status": "draft", "form": { ...schema... } }`.

### `PATCH /applications/{code}/draft`

```json
{
  "answers": {
    "nama_lengkap": "Budi Santoso",
    "pendidikan": "s1"
  }
}
```

Hanya field yang dikirim yang diperbarui. Server memvalidasi tipe dan aturan dasar; validasi lengkap dilakukan saat submit.

### `POST /applications/{code}/documents`

`multipart/form-data`:

- `document_type_id` (wajib)
- `field_key` (opsional)
- `file` (wajib, maksimum sesuai jenis dokumen)

Respons `201`: metadata dokumen + status `pending`.

### `POST /applications/{code}/submit`

```json
{ "confirm": true }
```

Respons `200` jika sukses, `422` dengan daftar field/dokumen kurang jika belum lengkap, `409` jika sudah submit.

Saat submit, server menetapkan `participantNo` = **angka saja** hasil penggabungan komponen kode formasi (digit kode RSUD + kode jabatan 3 digit + `educationLevel.participantCode` + nomor urut 3 digit), mis. kode formasi `1-113-D3-001` dengan kode angka pendidikan `2` → `11132001`. `participantCode` jenjang pendidikan diisi di Master Data dan boleh sama untuk beberapa jenjang (mis. `1` untuk SMA & D1, `2` untuk D2 & D3). Bila kosong, dipakai digit angka pada `code` jenjang lalu `sortOrder` sebagai cadangan. Detail lamaran pelamar & admin menyertakan `vacancy.educationLevel`. Nomor peserta sama untuk pelamar dalam satu formasi (pembeda antar pelamar adalah `code` lamaran) dan tampil di detail lamaran (pelamar & admin). Kartu Tanda Peserta hanya dapat dicetak setelah lamaran lolos verifikasi berkas (status `HR_REVIEW` atau tahap setelahnya); sebelum itu tombol cetak disembunyikan dan dialog menampilkan alasannya.

### `POST /applications/{code}/objections`

```json
{
  "reason": "Nilai transkrip pada berkas terlampir tidak terbaca.",
  "evidence": "file upload terpisah"
}
```

Gunakan `multipart/form-data` jika menyertakan bukti. Ditolak `422` jika di luar masa sanggah.

## Admin / HRD

Semua endpoint memerlukan role yang sesuai. `admin` dapat mengakses semua; `hrd` sesuai modul; `interviewer` hanya lamaran yang di-assign; `pimpinan` read-only.

### Dashboard

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/dashboard` | Ringkasan angka & grafik |
| GET | `/admin/dashboard/funnel` | Funnel per formasi |

### Lowongan

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/vacancies` | Daftar |
| POST | `/admin/vacancies` | Buat |
| GET | `/admin/vacancies/{id}` | Detail |
| PATCH | `/admin/vacancies/{id}` | Ubah (draft) |
| DELETE | `/admin/vacancies/{id}` | Hapus permanen; arsip boleh termasuk lamaran |
| POST | `/admin/vacancies/{id}/publish` | Publikasi |
| POST | `/admin/vacancies/{id}/close` | Tutup |
| POST | `/admin/vacancies/{id}/archive` | Arsipkan |
| POST | `/admin/vacancies/{id}/duplicate` | Duplikat |
| GET/PUT | `/admin/vacancies/{id}/documents` | Dokumen wajib |

### Form builder

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/form-templates` | Daftar |
| POST | `/admin/form-templates` | Buat |
| GET | `/admin/form-templates/{id}` | Detail + versi |
| PATCH | `/admin/form-templates/{id}` | Ubah nama/deskripsi |
| DELETE | `/admin/form-templates/{id}` | Hapus jika belum dipakai |
| POST | `/admin/form-templates/{id}/versions` | Buat versi draft |
| GET | `/admin/form-template-versions/{id}` | Detail schema |
| PUT | `/admin/form-template-versions/{id}` | Simpan draft |
| POST | `/admin/form-template-versions/{id}/publish` | Publish (immutable) |
| POST | `/admin/form-template-versions/{id}/preview` | Render preview |

### Lamaran

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/applications` | Daftar + filter |
| GET | `/admin/applications/{id}` | Detail lengkap |
| POST | `/admin/applications/{id}/transition` | Ubah status |
| POST | `/admin/applications/{id}/assign` | Assign reviewer/panel |
| DELETE | `/admin/applications/{id}/assign/{user}` | Lepas assign |
| POST | `/admin/applications/{id}/notes` | Tambah catatan |
| GET | `/admin/applications/{id}/notes` | Daftar catatan |
| POST | `/admin/applications/{id}/documents/{document}/review` | Verifikasi/tolak berkas |
| GET | `/admin/applications/{id}/documents/{document}/url` | Signed URL |
| GET | `/admin/applications/{id}/timeline` | Riwayat lengkap |
| POST | `/admin/applications/{id}/reopen` | Buka kembali jawaban (dengan alasan) |

### Transisi status

```json
POST /admin/applications/123/transition
{
  "to_status": "interview",
  "note": "Berkas lengkap dan sesuai syarat.",
  "is_public": true
}
```

Untuk `rejected`:

```json
{
  "to_status": "rejected",
  "reason": "Pendidikan minimum tidak terpenuhi.",
  "is_public": true
}
```

Respons `409` jika transisi tidak valid.

### Wawancara

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/interviews` | Daftar |
| POST | `/admin/interviews` | Jadwalkan |
| GET | `/admin/interviews/{id}` | Detail + panel + skor |
| PATCH | `/admin/interviews/{id}` | Ubah jadwal |
| POST | `/admin/interviews/{id}/cancel` | Batalkan |
| POST | `/admin/interviews/{id}/scores` | Input skor panelis |
| GET | `/admin/interviews/{id}/scores` | Rekap skor |

### Pengumuman

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/announcements` | Daftar |
| POST | `/admin/announcements` | Buat (JSON atau multipart dengan `attachment` PDF opsional, maks. 5 MB) |
| GET | `/admin/announcements/{id}/attachment` | Lihat lampiran PDF |
| POST | `/admin/announcements/{id}/attachment` | Unggah/ganti lampiran PDF draft |
| DELETE | `/admin/announcements/{id}/attachment` | Hapus lampiran PDF draft |
| PATCH | `/admin/announcements/{id}` | Ubah |
| POST | `/admin/announcements/{id}/publish` | Publikasi + email |
| POST | `/admin/announcements/{id}/unpublish` | Tarik |
| DELETE | `/admin/announcements/{id}` | Hapus draft |

### Sanggah

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/objections` | Daftar |
| GET | `/admin/objections/{id}` | Detail |
| POST | `/admin/objections/{id}/decide` | Putuskan |

```json
{ "decision": "accepted", "note": "Nilai diperbaiki sesuai transkrip." }
```

### Laporan dan ekspor

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/reports/funnel` | Funnel |
| GET | `/admin/reports/vacancies/{id}` | Rekap formasi |
| GET | `/admin/reports/summary` | Ringkasan periode |
| POST | `/admin/exports` | Buat ekspor (queued) |
| GET | `/admin/exports` | Daftar ekspor |
| GET | `/admin/exports/{id}` | Status |
| GET | `/admin/exports/{id}/download` | Signed URL |

### Pengguna, master data, audit

| Method | Path | Keterangan |
|---|---|---|
| GET/POST | `/admin/users` | Daftar/buat |
| GET/PATCH/DELETE | `/admin/users/{id}` | Detail/ubah/nonaktifkan |
| POST | `/admin/users/{id}/reset-2fa` | Reset 2FA |
| GET/POST | `/admin/master-data/{type}` | `work-units`, `positions`, `education-levels`, `document-types` |
| PATCH/DELETE | `/admin/master-data/{type}/{id}` | Ubah/hapus |
| GET | `/admin/audit-logs` | Audit log |
| GET/PUT | `/admin/settings` | Pengaturan instansi |

## Upload dan signed URL

- Upload ditangani `multer` dengan batas ukuran/jumlah; file di-stream ke S3/MinIO, tidak ditahan penuh di memori.
- MIME dideteksi ulang dengan `file-type`; ekstensi tidak dipercaya.
- Signed URL berlaku 5 menit dan hanya dibuat setelah ability guard lolos.
- Nama file asli tidak pernah dipakai sebagai path.
- `Content-Disposition: inline` untuk preview PDF; `attachment` untuk unduhan.
- Server menolak file jika MIME hasil deteksi tidak ada di `allowed_mime`.

## Kontrak dan dokumentasi

- OpenAPI 3.1 dihasilkan dari schema Zod (`@asteasolutions/zod-to-openapi`) dengan `npm run openapi:generate`, disajikan Swagger UI di `/api/v1/docs`, dan tersedia mentah di `/api/v1/openapi.json`.
- Koleksi Postman di `postman/` saat ini memuat:
  - Health dan readiness.
  - CSRF, registrasi, login, `me`, logout, dan uji CSRF negatif.
  - Assertions untuk status code dan bentuk respons.
- Alur pelamar (lamaran → upload → submit → tracking) dan alur HRD (lowongan → transisi → screening → review) ditambahkan saat endpoint-nya dibuat.
- Perubahan kontrak wajib memperbarui dokumen ini dan koleksi Postman pada PR yang sama.
