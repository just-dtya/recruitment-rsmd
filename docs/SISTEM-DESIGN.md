# Desain Sistem — Aplikasi Penerimaan Pegawai

> Dokumen ini menjelaskan **sistem yang sudah diimplementasikan dan berjalan**, bukan rencana awal.
> Status per 30 Desember 2026: fase 0–6 selesai, modul skrining AI telah dihapus, OCR worker aktif, ekspor laporan PDF menyusul.
> ERD terpisah ada di [ERD.md](ERD.md); panduan pemakaian ada di [PENGGUNAAN.md](PENGGUNAAN.md).

## 1. Ringkasan sistem

Aplikasi penerimaan pegawai untuk satu instansi (RSUD) dengan dua area utama:

1. **Portal publik dan pelamar** — melihat lowongan, mendaftar akun, mengisi formulir lamaran dinamis, mengunggah berkas, mengirim lamaran, memantau status, mencetak kartu tanda peserta, melihat pengumuman, dan mengajukan sanggah.
2. **Panel staf (admin/HRD/pewawancara/pimpinan)** — mengelola master data, lowongan, formulir, lamaran, verifikasi berkas, tahapan seleksi, wawancara, pengumuman, sanggah, laporan, pengguna, dan pengaturan.

Prinsip utama:

- **Manusia yang memutuskan.** Perubahan status lamaran hanya dilakukan HRD/admin dan tercatat di linimasa/audit. Modul skrining AI sudah dihapus pada 14 Desember 2026.
- **Formulir adalah data.** HRD menyusun field formulir tanpa mengubah kode; versi yang sudah terbit bersifat immutable.
- **Berkas privat.** Dokumen pelamar tidak pernah disajikan dari bucket/disk publik; akses lewat signed URL berumur pendek dan pengecekan hak akses.
- **Validasi server adalah sumber kebenaran.** Zod memvalidasi request, menghasilkan kontrak OpenAPI, dan dipakai bersama validasi klien.
- **UI berbahasa Indonesia**, responsif mulai 360px, memakai komponen shadcn-vue-style, token desain, dan skeleton pada setiap area data async.
- **Satu IP publik, banyak domain.** Routing domain dilakukan di reverse proxy aaPanel berdasarkan `Host`/`server_name`, bukan dengan menambah IP publik.

## 2. Aktor dan hak akses

| Aktor | Role | Tanggung jawab utama |
|---|---|---|
| Pengunjung publik | tanpa login | Melihat beranda, lowongan terbit, pengumuman terbit, dan melacak lamaran dengan kode + email |
| Pelamar | `applicant` | Registrasi, membuat lamaran, mengisi formulir, unggah berkas, submit, memantau status, tarik lamaran, mengajukan sanggah |
| Staf HRD | `hrd` | Master data, lowongan, formulir, monitoring lamaran, verifikasi berkas, transisi tahap, catatan, penugasan, wawancara, pengumuman, sanggah, laporan, pengguna |
| Pewawancara | `interviewer` | Melihat lamaran/wawancara yang ditugaskan, memberi skor dan catatan wawancara |
| Pimpinan | `pimpinan` | Read-only: dasbor, laporan, dan data seleksi |
| Administrator | `admin` | Semua akses HRD + pengelolaan pengguna, pengaturan, master data, dan ganti password pengguna |

RBAC disimpan di tabel `roles`, `permissions`, `role_permissions`, dan `user_roles`. Pemeriksaan akses dilakukan di middleware `requireAuth` dan `requireRole`, ditambah pengecekan kepemilikan/penugasan pada service (misalnya pewawancara hanya melihat lamaran yang ditugaskan padanya, pelamar hanya data miliknya).

## 3. Arsitektur sistem

Gambar: [PNG](images/arsitektur-sistem.png) · [SVG](images/arsitektur-sistem.svg)

```mermaid
flowchart TB
  subgraph Client["Klien"]
    BROWSER["Browser desktop / tablet / ponsel<br/>SPA Vue 3"]
  end

  CF["Cloudflare DNS + Proxy<br/>TLS publik, cache/WAF"]
  NAT["IP publik instansi<br/>port forward 80/443"]

  subgraph Server["Server Ubuntu 24.04 — 192.168.10.10"]
    PANEL["aaPanel Nginx (reverse proxy)<br/>80/443, SSL origin, server_name"]
    ADMINER["Adminer LAN :8081<br/>(browse database)"]

    subgraph Compose["Docker Compose — project penerimaanpegawai"]
      WEB["web<br/>Nginx + SPA Vue 3<br/>host :8080"]
      API["api<br/>Express 5 + TypeScript<br/>:3000 (bind 127.0.0.1)"]
      WORKER["worker<br/>BullMQ + OCR<br/>OCRmyPDF/Tesseract"]
      SCHED["scheduler<br/>(stub, job terjadwal belum dikonfigurasi)"]
      PG[("PostgreSQL 17<br/>volume postgres_data")]
      REDIS[("Redis 7<br/>session + queue<br/>volume redis_data")]
      STORAGE[("Storage privat lokal<br/>volume app_storage<br/>UPLOAD_DIR")]
    end
  end

  BROWSER -->|HTTPS| CF --> NAT --> PANEL
  PANEL -->|"reverse proxy ke 127.0.0.1:8080"| WEB
  WEB -->|"/api/v1 → api:3000"| API
  API --> PG
  API --> REDIS
  API --> STORAGE
  REDIS --> WORKER
  WORKER --> PG
  WORKER --> STORAGE
  ADMINER --> PG
```

### 3.1 Komponen

| Komponen | Teknologi | Fungsi |
|---|---|---|
| Frontend SPA | Vue 3, TypeScript, Vite, Tailwind CSS v4, shadcn-vue-style, Pinia, VeeValidate + Zod, pdf-lib, qrcode | Portal publik, area pelamar, panel admin; render form dinamis; preview/cetak PDF dan kartu peserta di sisi klien |
| Web container | Nginx | Menyajikan hasil build SPA di port 8080, fallback `index.html`, proxy `/api/` ke service `api:3000`, menambah header CSP/keamanan |
| API backend | Node.js 22, Express 5, TypeScript, Zod, Prisma 6.19.3 | REST API `/api/v1`, auth/session, RBAC, validasi, logika bisnis, audit |
| Database | PostgreSQL 17 | Data relasional + kolom `jsonb` untuk schema form, jawaban, konfigurasi, dan metadata |
| Cache/queue | Redis 7 + BullMQ | Session store (`connect-redis`), antrean OCR, job scheduler |
| Worker | Node.js + BullMQ + OCR | Memproses antrean OCR berkas (worker aktif; OCRmyPDF/Tesseract `ind+eng` di container worker) |
| Scheduler | Node.js | Proses scheduler berjalan sebagai stub; job terjadwal belum dikonfigurasi |
| Storage | Volume Docker `app_storage` | Berkas privat lamaran dan hasil ekspor; MinIO/S3 tetap tersedia sebagai profil opt-in `storage` namun tidak dipakai pada deployment saat ini |
| Reverse proxy | aaPanel Nginx | Menangani domain publik, SSL, dan meneruskan ke container web `127.0.0.1:8080` |
| CDN/Proxy publik | Cloudflare | DNS, TLS publik, proxy ke IP publik instansi |
| Adminer | Docker container | Akses LAN untuk melihat isi database saat operasional |

### 3.2 Alur request

1. Browser membuka `https://recruitment.rsmdsr.com/`.
2. Cloudflare meneruskan request ke IP publik instansi; port forward meneruskan ke server.
3. aaPanel Nginx memilih vhost berdasarkan `server_name` lalu reverse proxy ke `http://127.0.0.1:8080`.
4. Container `web` menyajikan SPA. Request ke `/api/v1/...` diteruskan ke service `api:3000`.
5. API memvalidasi session cookie `pp_session`, CSRF untuk mutasi, role, lalu memproses data di PostgreSQL/Redis/storage.
6. Pekerjaan OCR dilepas ke worker melalui antrean Redis/BullMQ; ekspor laporan CSV saat ini dibuat langsung oleh API dan disimpan di storage privat.

### 3.3 Domain dan satu IP publik

Satu IP publik cukup untuk banyak domain. Yang membedakan adalah header `Host`/SNI:

- **Cloudflare** mengarahkan semua domain yang di-proxy ke IP publik yang sama.
- **aaPanel Nginx** harus memiliki site/vhost terpisah untuk setiap domain:
  - `recruitment.rsmdsr.com` → reverse proxy `http://127.0.0.1:8080`.
  - `rsmdsr.com` / `www.rsmdsr.com` → vhost terpisah (redirect 301 ke rekrutmen atau aplikasi lain), bukan ikut masuk ke site default.
- Jika ada domain yang belum punya vhost sendiri dan Cloudflare tetap meneruskannya ke origin, domain tersebut bisa ikut menampilkan aplikasi rekrutmen karena container web memiliki `server_name _`.
- Web server yang memegang port 80/443 pada server saat ini adalah Nginx aaPanel (`/www/server/nginx`), sehingga perubahan vhost harus diterapkan dan di-reload pada Nginx tersebut. Apache/OpenLiteSpeed yang tidak memegang port 80/443 sebaiknya dibersihkan/dihentikan agar tidak membingungkan pengelolaan site.

## 4. Teknologi dan struktur kode

| Lapisan | Teknologi |
|---|---|
| Bahasa | TypeScript di backend dan frontend |
| Backend framework | Express 5 |
| ORM/migrasi | Prisma + PostgreSQL |
| Validasi/kontrak | Zod, `@asteasolutions/zod-to-openapi`, Swagger UI `/api/v1/docs` |
| Auth | Cookie session httpOnly (`pp_session`) + Redis, CSRF double-submit (`pp_csrf`), RBAC, TOTP 2FA, argon2id password hash |
| Queue | BullMQ + Redis |
| Frontend | Vue 3 + Vite + Tailwind v4 + komponen shadcn-vue-style + Pinia + VeeValidate |
| PDF | `pdf-lib` (detail pelamar, kartu tanda peserta) + `qrcode` |
| OCR | OCRmyPDF + Tesseract (`ind+eng`) di worker |
| Logging | pino + `pino-http`, request id |
| Testing | Vitest (backend & frontend), Supertest, Vue Test Utils |
| Kontainer | Docker Compose: `postgres`, `redis`, `migrate`, `api`, `worker`, `scheduler`, `web`; profil opsional `storage` (MinIO) |

Struktur repo singkat:

```text
penerimaanpegawai/
├─ backend/
│  ├─ prisma/              schema, migrasi, seed
│  ├─ src/modules/         auth, master-data, vacancies, forms, applications,
│  │                       admin-applications, interviews, announcements,
│  │                       objections, reports, settings, health
│  ├─ src/workers/         worker OCR/index, scheduler
│  └─ tests/
├─ frontend/
│  └─ src/pages/           halaman publik, pelamar, admin
├─ postman/                koleksi + environment kontrak API
├─ docs/                   dokumen perencanaan, desain, ERD, penggunaan
├─ docker-compose.yml
└─ .github/workflows/      CI
```

## 5. Modul fungsional

### 5.1 Portal publik

- Beranda dengan ringkasan layanan dan lowongan terbaru.
- Daftar dan detail lowongan terbit (hanya status `PUBLISHED` dan belum melewati `closed_at`).
- Daftar dan detail pengumuman terbit.
- Halaman **Lacak Lamaran**: kode lamaran + email, respons generik jika tidak cocok.
- Registrasi dan login pelamar.

### 5.2 Area pelamar

- **Akun saya**: daftar lamaran (kartu di layar kecil, tabel di desktop), status tiap lamaran, aksi lanjut mengisi draft/detail/hapus draft.
- **Membuat lamaran**: dari detail lowongan, pelamar membuat lamaran (satu lamaran aktif per lowongan) dan mendapat kode `APP-{tahun}-{6 karakter}`.
- **Formulir dinamis**: dirender dari schema versi formulir yang dipakai lowongan; tipe field: teks, teks panjang, angka, uang, email, telepon, URL, tanggal, tanggal-waktu, pilih dropdown, radio, pilih banyak, checkbox, dan unggah berkas.
- **Draft**: jawaban dapat disimpan dengan tombol **Simpan draft** dan dilanjutkan kapan saja selama status masih `DRAFT`.
- **Upload berkas**: MIME dideteksi server, maksimal **1 MB per berkas**, nama file diacak, disimpan privat, dihitung checksum SHA-256, dan status OCR dicatat.
- **Submit**: server memvalidasi seluruh field wajib dan dokumen wajib; setelah `SUBMITTED`, jawaban terkunci. Pelamar dapat menarik lamaran sebelum keputusan final.
- **Nomor peserta dan kartu**: saat submit server menetapkan nomor peserta berupa digit dari komponen kode formasi. Kartu Tanda Peserta (PDF dengan QR) dapat dicetak setelah lamaran lolos verifikasi berkas (status `HR_REVIEW` atau setelahnya).
- **Sanggah**: tersedia pada detail lamaran setelah ada keputusan final, dalam masa 7 hari.

### 5.3 Area HRD/Admin

- **Dasbor**: keenam kartu ringkasan (lamaran masuk, draft, lowongan dibuka, berkas menunggu, wawancara terjadwal, sanggah menunggu), lamaran terbaru, rincian status lamaran dengan progress bar, lowongan terbaru, dan (khusus admin) form ganti password pengguna.
- **Lowongan**: buat draft, pilih jabatan, formulir terbit, jenis kepegawaian, kuota, kualifikasi pendidikan, periode, lokasi, deskripsi; aksi terbitkan, tutup, arsip, hapus, serta tab Arsip. Kode dan slug otomatis; kode formasi dibuat otomatis dari setting.
- **Formulir**: template dan versi; builder satu bagian dengan urutan field dapat diubah, validasi opsi minimal dua untuk field pilihan, document type untuk field berkas, simpan draft, terbitkan (immutable), versi baru, hapus draft.
- **Lamaran**: filter status/lowongan/pencarian, pagination, urutkan kolom, tombol transisi status berikutnya langsung dari baris, panel detail (jawaban, berkas, linimasa), preview PDF, kartu tanda peserta, verifikasi/tolak berkas, hapus lamaran (admin/HRD).
- **Wawancara**: jadwalkan untuk lamaran `HR_REVIEW`/`INTERVIEW`, pilih mode online/onsite beserta tautan/lokasi, panelis, detail wawancara, ubah jadwal saat `SCHEDULED`, tandai selesai/batal, input skor 0–100 + rekomendasi + catatan per panelis, rekap rata-rata.
- **Pengumuman**: draft, terbitkan/tarik, hapus draft; jenis `INVITATION`, `RESULT`, `GENERAL`; publik melihat yang sudah terbit.
- **Sanggah**: daftar dengan filter status, keputusan terima/tolak + catatan.
- **Laporan**: ringkasan, funnel status, rekap per lowongan (funnel, wawancara selesai, rata-rata skor, jumlah sanggah), ekspor CSV data lamaran/rekap lowongan dan unduh CSV.
- **Master data**: unit kerja, jabatan (kode jabatan 3 digit), jenis kepegawaian, jenjang pendidikan (kode jenjang + kode angka nomor peserta), kode RSUD & nomor urut formasi.
- **Pengaturan**: identitas situs/instansi, versi privasi, retensi dokumen; pengguna staff (buat, aktif/nonaktifkan) dan tab pelamar.
- **Ganti password pengguna**: khusus admin di dasbor; sesi pengguna target dicabut kecuali sesi admin yang sedang memakai.

### 5.4 Pewawancara dan Pimpinan

- **Pewawancara** hanya melihat lamaran/wawancara yang ditugaskan; dapat memberi penilaian pada wawancara yang relevan.
- **Pimpinan** mendapat tampilan read-only pada dasbor/laporan/data seleksi.

## 6. Alur bisnis utama

### 6.1 Alur pelamar

Gambar: [PNG](images/alur-pelamar.png) · [SVG](images/alur-pelamar.svg)

```mermaid
flowchart LR
  A["Daftar akun<br/>/daftar"] --> B["Pilih lowongan<br/>/lowongan"]
  B --> C["Mulai lamaran<br/>status DRAFT"]
  C --> D["Isi formulir dinamis<br/>Simpan draft"]
  D --> E["Unggah berkas<br/>maks. 1 MB"]
  E --> F["Kirim lamaran<br/>validasi server"]
  F --> G["SUBMITTED<br/>nomor peserta ditetapkan"]
  G --> H["Pantau status<br/>/lamaran/:code atau /lacak"]
  G --> I["Verifikasi berkas HRD"]
  I --> J["Kartu Tanda Peserta<br/>siap dicetak"]
  J --> K["Wawancara & pengumuman"]
  K --> L["Ajukan sanggah<br/>dalam 7 hari"]
```

### 6.2 Alur HRD

Gambar: [PNG](images/alur-hrd.png) · [SVG](images/alur-hrd.svg)

```mermaid
flowchart LR
  A["Master data<br/>unit, jabatan, pendidikan,<br/>jenis kepegawaian, kode formasi"] --> B["Susun formulir<br/>draft → terbit immutable"]
  B --> C["Buat lowongan<br/>pilih formulir terbit"]
  C --> D["Terbitkan lowongan<br/>PUBLISHED"]
  D --> E["Lamaran masuk<br/>monitoring & filter"]
  E --> F["Verifikasi berkas<br/>VERIFIED / REJECTED"]
  F --> G["Transisi tahap<br/>ADMINISTRATION → HR_REVIEW"]
  G --> H["Jadwalkan wawancara<br/>panelis & skor"]
  H --> I["Pengumuman hasil<br/>publikasi"]
  I --> J["Tangani sanggah<br/>terima / tolak"]
  J --> K["Laporan & ekspor CSV"]
```

### 6.3 Status lamaran

Gambar: [PNG](images/status-lamaran.png) · [SVG](images/status-lamaran.svg)

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> SUBMITTED : submit (validasi lengkap)
  SUBMITTED --> ADMINISTRATION : HRD mulai verifikasi
  ADMINISTRATION --> HR_REVIEW : berkas selesai diverifikasi
  HR_REVIEW --> INTERVIEW : lanjut wawancara
  HR_REVIEW --> REJECTED : ditolak
  HR_REVIEW --> RESERVE : cadangan
  INTERVIEW --> ANNOUNCEMENT : lanjut pengumuman
  INTERVIEW --> REJECTED : ditolak
  INTERVIEW --> RESERVE : cadangan
  ANNOUNCEMENT --> ACCEPTED : diterima
  ANNOUNCEMENT --> REJECTED : ditolak
  ANNOUNCEMENT --> RESERVE : cadangan
  DRAFT --> WITHDRAWN : tarik / hapus draft
  SUBMITTED --> WITHDRAWN : tarik
  ADMINISTRATION --> WITHDRAWN : tarik
  HR_REVIEW --> WITHDRAWN : tarik
  INTERVIEW --> WITHDRAWN : tarik
  ANNOUNCEMENT --> WITHDRAWN : tarik
```

Catatan implementasi:

- Transisi HRD divalidasi di `ALLOWED_TRANSITIONS`; lompatan tidak sah ditolak `409 INVALID_TRANSITION`.
- Keputusan final mengisi `decided_at` dan `decision`.
- Pelamar hanya bisa menghapus lamaran berstatus `DRAFT`; setelah dikirim, gunakan aksi tarik lamaran. Penarikan tidak tersedia setelah `ACCEPTED`/`REJECTED`/`RESERVE`.
- `AI_SCREENING` masih ada di enum Prisma untuk kompatibilitas, tetapi tidak dipakai alur aktif.

### 6.4 Formulir dan versi

1. HRD membuat template formulir.
2. HRD membuat versi draft dan menyusun field.
3. Simpan draft; versi masih dapat diubah/dihapus.
4. Terbitkan versi → status `PUBLISHED`, schema tidak dapat diubah (`409 VERSION_LOCKED`).
5. Lowongan memilih versi terbit dan wajib memiliki formulir terbit sebelum dapat dipublikasikan (`400 FORM_REQUIRED`).
6. Lamaran terikat ke `form_template_version_id`; snapshot schema disimpan di `form_submissions.schema_snapshot` saat submit sehingga perubahan formulir di masa depan tidak merusak lamaran lama.

### 6.5 Kode formasi dan nomor peserta

Format kode formasi:

```text
<kode RSUD>-<kode jabatan 3 digit>-<kode pendidikan>-<nomor urut 3 digit>
contoh: RSUD-101-S1-001
```

- Kode RSUD dan nomor urut berikutnya diatur di **Master data → Kode RSUD & nomor urut**; nomor urut naik otomatis saat lowongan dibuat.
- Kode jabatan 3 digit diatur per jabatan di **Master data → Jabatan**.
- `education_levels.code` (mis. `S1`) dipakai pada kode formasi.
- Nomor peserta dihitung saat submit dan terdiri dari **digit saja**:
  - digit kode RSUD + kode jabatan 3 digit + `education_levels.participant_code` + nomor urut 3 digit;
  - `participant_code` boleh dipakai beberapa jenjang (mis. `1` untuk SMA dan D1, `2` untuk D2 dan D3);
  - jika kosong, sistem memakai digit dari `code` jenjang, lalu `sort_order` sebagai cadangan.
- Nomor peserta tidak unik antarpelamar dalam satu formasi; pembeda adalah kode lamaran.

### 6.6 Berkas dan OCR

Gambar: [PNG](images/alur-berkas-ocr.png) · [SVG](images/alur-berkas-ocr.svg)

```mermaid
sequenceDiagram
  participant P as Pelamar
  participant A as API
  participant S as Storage privat
  participant R as Redis/BullMQ
  participant W as Worker OCR
  participant D as PostgreSQL

  P->>A: POST /applications/{code}/documents
  A->>A: Validasi sesi, role, status DRAFT, ukuran <= 1 MB
  A->>A: Deteksi MIME asli + SHA-256
  A->>S: Simpan file nama acak
  A->>D: Simpan metadata dokumen (status PENDING, ocr PENDING)
  A->>R: Enqueue job OCR
  R->>W: Ambil job
  W->>S: Baca berkas → OCR
  W->>D: Update ocrStatus, confidence, extractedTextPath
  P->>A: Minta URL akses berkas
  A-->>P: Signed URL HMAC 5 menit
```

- MIME tidak dipercaya dari ekstensi; server memakai deteksi isi file.
- Berkas hanya dapat diubah/dihapus saat lamaran masih `DRAFT`.
- Akses berkas oleh pelamar/HRD melalui signed URL berumur 5 menit atau sesi yang berhak.
- OCR gagal ditandai agar dapat direview manual oleh HRD.

### 6.7 Wawancara, pengumuman, dan sanggah

- Wawancara dijadwalkan dari lamaran tahap `HR_REVIEW`/`INTERVIEW`, dengan mode online (wajib `meeting_url`) atau onsite (wajib `location`), durasi, dan panelis.
- Panelis mengisi skor 0–100, rekomendasi, dan catatan; sistem menyimpan per panelis (upsert) dan menampilkan rata-rata.
- Wawancara dapat ditandai `COMPLETED` atau `CANCELLED`; wawancara yang dibatalkan tidak dapat dinilai.
- Pengumuman dibuat sebagai draft, lalu diterbitkan (publik) atau ditarik kembali. Pengumuman yang sudah terbit tidak dapat diubah sebelum ditarik.
- Sanggah hanya untuk lamaran yang sudah diputuskan, maksimal satu sanggah aktif, dalam 7 hari sejak `announcement_at` lowongan atau `decided_at` lamaran. HRD memutuskan `ACCEPTED`/`REJECTED` dengan catatan.

## 7. Desain keamanan

| Area | Implementasi |
|---|---|
| Autentikasi | Cookie session httpOnly `pp_session`, session ID diregenerasi setelah login/registrasi/2FA, TTL 8 jam, store Redis |
| Password | Hash argon2id; password minimal 10 karakter, mengandung huruf dan angka; ganti password oleh admin mencabut sesi pengguna target |
| CSRF | Cookie `pp_csrf` + header `X-CSRF-Token` double-submit untuk semua mutasi; hash token disimpan di session |
| Otorisasi | RBAC role/permission + pengecekan kepemilikan/penugasan di service; pelamar hanya data sendiri; pewawancara hanya yang ditugaskan |
| 2FA | TOTP untuk akun staf; secret dienkripsi AES-256-GCM dengan `ENCRYPTION_KEY`; aktivasi butuh kode; nonaktif butuh password + kode |
| Rate limit | Login/register/2FA 20/15 menit per IP; login gagal 5x/5 menit per kombinasi email+IP; upload 60/15 menit; API umum 300/15 menit |
| Validasi | Zod di server untuk request/response; validasi klien hanya untuk UX; form dinamis divalidasi ulang saat submit |
| Privasi data | NIK dan secret TOTP dienkripsi; NIK hash SHA-256 untuk pencarian/keunikan; data pelamar tidak dikirim ke layanan pihak ketiga |
| Berkas | Disimpan di volume privat, nama acak, MIME dideteksi server, checksum SHA-256, signed URL HMAC 5 menit, ability guard |
| Formulir | Versi terbit immutable; jawaban terikat versi + snapshot schema |
| Audit & riwayat | Setiap perubahan status lamaran mencatat `application_status_histories` (aktor, dari/ke, catatan, publik atau internal); tabel `audit_logs` tersedia untuk jejak aksi |
| Web hardening | Helmet/CSP, `X-Content-Type-Options`, `X-Frame-Options DENY`, `Referrer-Policy no-referrer`, cookie Secure di production/HTTPS, trust proxy untuk Cloudflare/aaPanel |

Catatan operasional:

- Kanal notifikasi eksternal belum ditentukan; **SMTP tidak dipakai**. Fitur email verification/reset password yang tercantum sebagai rencana di dokumen API belum diaktifkan; registrasi pelamar langsung membuat sesi.
- Rahasia (password database, `SESSION_SECRET`, `ENCRYPTION_KEY`, kredensial staff seed) hanya boleh ada di `.env`/secret manager, tidak di repo atau dokumen.

## 8. Desain data

Database aktif memiliki domain utama:

1. **Identitas & akses** — users, applicant_profiles, roles/permissions, token, login_histories, consents, notifications, saved_views, audit_logs.
2. **Master data** — work_units, positions, education_levels, employment_types, document_types, formation_code_settings, settings.
3. **Rekrutmen** — vacancies, form_templates, form_template_versions, vacancy_stages, vacancy_documents, applications, form_submissions, application_documents, application_status_histories, application_notes, application_assignments.
4. **Seleksi & pengumuman** — interviews, interview_panelists, interview_scores, announcements, announcement_recipients, objections, report_exports.

ERD lengkap per domain ada di [ERD.md](ERD.md). Kolom `jsonb` penting:

- `form_template_versions.schema` — definisi bagian dan field formulir.
- `form_submissions.answers` — jawaban pelamar per key field.
- `form_submissions.schema_snapshot` — salinan schema saat submit.
- `vacancies.requirements` dan `vacancies.scoring_weights` — konfigurasi syarat/bobot (disiapkan untuk kebutuhan seleksi).
- `interviews`/`interview_scores.rubric` — rubrik penilaian fleksibel.

Tabel arsip AI (`ai_screening_batches`, `ai_screenings`, `screening_criteria`) dipertahankan di database tanpa dipakai aplikasi aktif.

## 9. Deployment dan operasional

### 9.1 Topologi server saat ini

- Server: Ubuntu 24.04, IP LAN `192.168.10.10`, IP publik diteruskan lewat NAT/port forward.
- Reverse proxy publik: **aaPanel Nginx** (`/www/server/nginx`), memegang port 80/443.
- Situs aktif: `recruitment.rsmdsr.com` → reverse proxy ke `http://127.0.0.1:8080`, SSL Let's Encrypt.
- Aplikasi: Docker Compose project `penerimaanpegawai` di `/opt/penerimaanpegawai`:
  - `web` → host `0.0.0.0:8080` → container port 80
  - `api` → host `127.0.0.1:3000` → container port 3000
  - `postgres` → 5432 (di host)
  - `redis` → 16379 ke 6379 (di host)
  - `worker`, `scheduler`, `migrate`
- Adminer: `http://192.168.10.10:8081` untuk browsing database dari LAN.
- Cloudflare menjadi DNS + proxy TLS publik; origin memakai sertifikat Let's Encrypt, dan mode SSL Cloudflare sebaiknya **Full (strict)** karena origin memiliki sertifikat valid.

### 9.2 Deploy

- Repo GitHub: auto-deploy idealnya lewat GitHub Actions, tetapi karena server hanya memiliki IP LAN, saat ini deployment memakai cron yang menjalankan `git pull`/`deploy-if-changed.sh` lalu `docker compose up -d --build`.
- Service `migrate` menjalankan `prisma migrate deploy` dan seed sebelum API/worker/scheduler dimulai.
- Health check:
  - API: `GET /api/v1/health`, `GET /api/v1/health/ready`
  - Web: `GET /healthz` di container web
- Variabel lingkungan utama (tanpa nilai rahasia): `DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, `ENCRYPTION_KEY`, `APP_URL`, `API_URL`, `COOKIE_SECURE`, `UPLOAD_DIR`, `SEED_STAFF_EMAIL`, `SEED_STAFF_PASSWORD`, `SEED_STAFF_ROLE`.

### 9.3 Backup dan pemeliharaan

- Volume penting: `postgres_data`, `app_storage`, `redis_data` (session/queue), dan file `.env` server.
- Backup harian database + storage privat; uji restore berkala.
- Rotasi kredensial staff; aktifkan 2FA untuk akun admin/HRD.
- Log aplikasi melalui pino; pantau container `api`, `web`, `worker`, `scheduler`.
- Jangan mengekspos port database/Redis/Adminer ke internet; Adminer hanya LAN.

## 10. Non-functional requirements dan batasan saat ini

| Aspek | Target/implementasi |
|---|---|
| Volume | 2.000–10.000 lamaran per periode; pagination server-side, index pada kolom filter/status |
| Upload | Maksimal 1 MB per berkas; MIME dideteksi server; storage privat |
| Responsif | Mobile-first 360px; tabel admin menjadi kartu/scroll yang jelas; target sentuh ≥44px; sidebar admin menjadi sheet di mobile |
| Loading | Skeleton mengikuti bentuk konten; empty/error state tersedia |
| Bahasa | Seluruh UI berbahasa Indonesia |
| Aksesibilitas | Label, fokus terlihat, kontras, dialog focus trap, status tidak hanya warna |
| Kontrak API | OpenAPI 3.1 di `/api/v1/docs` dan `/api/v1/openapi.json`; koleksi Postman di `postman/` |

Batasan yang diketahui:

- **Modul skrining AI sudah dihapus** (UI, API, worker, queue, halaman admin). Tabel AI di database dipertahankan sebagai arsip.
- **SMTP tidak dipakai**; notifikasi email belum dikirim. Tabel `notifications` tersedia untuk notifikasi in-app.
- **Reset password mandiri dan verifikasi email** belum aktif di UI/routing saat ini; gunakan pengelolaan akun oleh admin (termasuk ganti password pengguna).
- **Ekspor laporan** saat ini CSV; ekspor PDF laporan belum dibuat. PDF kartu tanda peserta dan detail pelamar dibuat di frontend.
- **MinIO/S3** belum aktif di deployment; storage memakai volume lokal.
- **Formulir builder** saat ini satu bagian (section) per versi; schema API mendukung banyak bagian untuk pengembangan berikutnya.
- **Catatan/penugasan lamaran** tersedia di API dan database; tampilan UI terbatas pada fitur yang sudah ada di halaman admin saat ini.
- **Ekspor PDF laporan**, job terjadwal (scheduler masih stub), dan kanal notifikasi masih menjadi pekerjaan lanjutan.
- **Hardening produksi** yang perlu dipastikan: rotasi password awal, 2FA admin/HRD aktif, backup terjadwal, dan pemantauan berkala.

## 11. Referensi

- [PLAN.md](PLAN.md) — tujuan, ruang lingkup, roadmap, risiko, keputusan.
- [DATA-MODEL.md](DATA-MODEL.md) — rincian kolom tabel dan retensi.
- [ERD.md](ERD.md) — ERD per domain.
- [PENGGUNAAN.md](PENGGUNAAN.md) — panduan penggunaan aplikasi.
- [API.md](API.md) — kontrak endpoint dan format request/response.
- [FRONTEND.md](FRONTEND.md) — design system, route, komponen, aturan responsif/skeleton.
- [PROGRESS.md](PROGRESS.md) — catatan implementasi per fase.
