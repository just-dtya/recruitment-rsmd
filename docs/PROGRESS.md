# Progres

Catatan singkat per fase. Perbarui setelah demo/review. Jangan menulis detail yang sudah ada di kode.

## Status

| Fase | Status | Mulai | Selesai | Catatan |
|---|---|---|---|---|
| 0. Fondasi & spike | Berjalan | 11 Des 2026 | — | Scaffold backend/frontend, Docker, CI, Postman selesai; spike AI/OCR menunggu akses gateway dan sampel scan |
| 1. Identitas & lowongan | Berjalan | 11 Des 2026 | — | Auth/2FA/sesi, master data (unit kerja/jabatan), CRUD lowongan + publish/close/archive, halaman publik & admin selesai; form builder dan lamaran masuk Fase 2 |
| 2. Form & lamaran | Berjalan | 12 Des 2026 | — | Form builder (template/versi, terbit immutable), renderer pelamar, draft, upload berkas privat + signed URL, submit tervalidasi server, tracking publik selesai; OCR masih stub worker |
| 3. Monitoring & pipeline | Berjalan | 12 Des 2026 | — | Daftar lamaran terfilter + pagination, detail, transisi status bertahap, catatan (internal/panel), assign, review berkas selesai; screening AI Fase 4, ekspor Fase 6 |
| 4. Screening AI | Berjalan | 12 Des 2026 | — | Gateway diganti user ke OpenRouter (`meta/muse-ember-1.1:free`): probe `json_object` + `json_schema` berhasil dan skrining nyata pertama selesai (confidence rendah → `NEEDS_REVIEW`, menunggu tinjauan HRD); spike multi-model menyusul bila sempat |
| 5. Wawancara & pengumuman | Berjalan | 12 Des 2026 | — | Wawancara + panelis + skor, pengumuman (publik/admin), sanggah (masa 7 hari) selesai; dikerjakan sebelum Fase 4 karena gateway AI belum tersedia |
| 6. Laporan & hardening | Berjalan | 12 Des 2026 | — | Ringkasan, funnel tahapan, rekap per lowongan, ekspor CSV + unduhan selesai; ekspor PDF dan hardening lanjutan (backup/retensi terjadwal) menyusul |

## Log

### 11 Desember 2026 — scaffold Fase 0

- Rencana disusun dan disimpan di `docs/`.
- Skill `design-taste-frontend` dan `ponytail` dipasang sebagai project skill.
- Keputusan awal: PostgreSQL, Vue 3 + shadcn-vue, OCR sejak awal, gateway AI OpenAI-compatible, redaksi PII, email saja.
- Revisi: backend diganti dari Laravel 13 ke **Express 5 + TypeScript + Prisma ORM** (permintaan user, alasan kecepatan).
- Auth dipilih: cookie session httpOnly (Redis) + CSRF + RBAC + 2FA.
- Aturan baru: setiap komponen/halaman yang memuat data async wajib memakai skeleton yang menyerupai konten akhir.
- Aturan baru: semua halaman wajib responsif mobile-first mulai 360px, target sentuh ≥ 44px, tanpa overflow horizontal.

### 11 Desember 2026 — implementasi fondasi

- Backend Express 5 + TypeScript + Prisma 6.19.3; schema tervalidasi, Prisma Client ter-generate.
- Migrasi awal `prisma/migrations/0001_init` dibuat tanpa database; seed role/permission/master data disiapkan.
- Auth: registrasi, login, logout, sesi Redis (memory store saat test), CSRF double-submit, 2FA TOTP, rate limit, cookie httpOnly. Secret TOTP disimpan terenkripsi AES-256-GCM dengan `ENCRYPTION_KEY`.
- OpenAPI 3.1 digenerate dari Zod dan disajikan di `/api/v1/docs`; koleksi Postman ditambahkan.
- Worker BullMQ stub untuk OCR, AI, email, dan ekspor; scheduler stub; konfigurasi queue siap.
- Frontend Vue 3 + Vite + Tailwind v4; token warna warm-neutral/teal/amber, komponen shadcn-vue-style, skeleton, dan layout responsif.
- Halaman: beranda publik, lowongan/pengumuman (empty state), login, registrasi, akun pelamar, shell admin, halaman modul "dalam pengembangan", 404.
- Docker Compose: PostgreSQL 17, Redis, MinIO, Mailpit, API, worker OCR, scheduler, web nginx; migrasi + seed otomatis.
- CI GitHub Actions: lint, typecheck, test, build, generate OpenAPI, validasi Docker Compose.
- Kualitas: backend 13 test lulus, frontend 8 test lulus, lint dan typecheck bersih, build produksi lulus.
- Cek visual: 360px, 768px, dan 1440px tanpa overflow horizontal; target sentuh tombol/input 44px.
- Runtime terverifikasi via Docker Desktop: `docker compose config` OK, migrasi + seed jalan, `/health` dan `/health/ready` OK (database + redis), web `200`, dan alur CSRF → registrasi → `me` → login → logout lulus; login dengan kata sandi salah ditolak `INVALID_CREDENTIALS`. Perbaikan saat verifikasi: BOM UTF-8 pada `migration.sql` dibuang (sebelumnya migrasi gagal `P3018`/42601), dan MinIO dipindah ke profil opt-in `storage` karena image publik `minio/minio`/`minio/mc` tidak lagi tersedia.

### 11 Desember 2026 — SMTP dihapus, teks UI dibersihkan, Fase 1: master data & lowongan

- Keputusan user: **SMTP tidak dipakai**. Dihapus dari env schema, `.env.example`, Docker Compose (service Mailpit + variabel SMTP), queue/worker `mail`, dan dependency `nodemailer`. Kanal notifikasi menyusul bila diperlukan.
- Teks teknis yang tidak perlu bagi pengguna dibuang dari UI (mis. “Sesi Anda terlindungi cookie httpOnly”, alert fondasi, badge “Fase 0”); copy diganti bahasa pengguna yang plain.
- Master data: endpoint publik `GET /public/master-data`; admin buat unit kerja & jabatan (`/admin/master-data/*`, role admin/HRD). Jenjang pendidikan & jenis dokumen tetap dari seed.
- Lowongan: CRUD admin (draft → publish → close/archive, transisi tidak valid `409`), publik hanya yang published & belum lewat tanggal tutup; slug/kode dibuat otomatis. `formTemplateVersionId` menjadi opsional lewat migrasi `vacancy_form_optional` (form builder Fase 2).
- Frontend: halaman publik daftar + detail lowongan (skeleton, error, empty state), halaman admin Lowongan (form + daftar + aksi status) dan Master Data, dasbor admin menampilkan hitungan lowongan nyata. Komponen `Select` dan `Textarea` shadcn-vue ditambahkan.
- Seed dapat membuat akun staff awal lewat `SEED_STAFF_EMAIL`/`SEED_STAFF_PASSWORD`/`SEED_STAFF_ROLE` (dev).
- Kualitas: backend 18 test lulus, frontend 8 test lulus, lint/typecheck/build bersih.
- Runtime terverifikasi di Docker: login HRD → buat unit kerja → jabatan → lowongan → terbitkan → tampil di publik; applicant ditolak `403`, publish ulang ditolak `409 INVALID_TRANSITION`.

### 12 Desember 2026 — Fase 2: form builder & lamaran

- Formulir: template + versi (draft → terbit immutable, `409 VERSION_LOCKED`); schema divalidasi Zod (kunci unik, opsi minimal dua untuk field pilihan).
- Lowongan wajib memakai versi formulir terbit sebelum diterbitkan (`400 FORM_REQUIRED`).
- Lamaran pelamar: buat (kode unik, satu lamaran aktif per lowongan), draft, upload berkas (MIME dideteksi server, batas per jenis dokumen, SHA-256), submit dengan validasi server terhadap schema + dokumen wajib (`422 details.fields`), tarik lamaran, linimasa publik.
- Tracking publik `POST /public/tracking` (kode + email, respons tidak cocok selalu generik).
- Berkas disimpan privat di storage lokal volume Docker (`UPLOAD_DIR`) dan diakses lewat token HMAC berumur 5 menit; antrian OCR di-enqueue ke worker stub. MinIO/S3 menyusul saat image tersedia.
- Frontend: admin Formulir (builder field satu bagian), pilihan formulir terbit pada buat lowongan, halaman isi formulir pelamar (semua tipe field + unggah berkas), detail & daftar lamaran saya, halaman Lacak Lamaran.
- Kualitas: backend 25 test lulus, frontend 8 test lulus, lint/typecheck/build bersih.

### 12 Desember 2026 — Fase 3: monitoring lamaran HRD

- `GET /admin/applications` dengan filter status/lowongan/pencarian + pagination; pewawancara hanya melihat lamaran yang ditugaskan padanya, pimpinan read-only.
- Detail lamaran admin (jawaban, berkas, linimasa lengkap, catatan, penugasan) dan transisi status ter-guard sesuai alur (`409 INVALID_TRANSITION` untuk lompatan tidak sah); keputusan akhir mengisi `decidedAt`/`decision`.
- Catatan internal/panel, penugasan reviewer/interviewer (duplikat `409`), review berkas (verifikasi/tolak), URL akses berkas admin.
- Frontend: halaman admin Lamaran (filter + pagination) dan Detail Lamaran (panel tahapan, berkas, catatan, penugasan, linimasa); hitungan lamaran di dasbor.
- Kualitas: backend 29 test lulus, frontend 8 test lulus, lint/typecheck/build bersih.

### 12 Desember 2026 — Fase 5: wawancara, pengumuman, sanggah

- Wawancara: penjadwalan (lamaran harus `HR_REVIEW`/`INTERVIEW`), panelis, skor per panelis (upsert, rata-rata), complete/cancel, edit jadwal saat `SCHEDULED`. Pewawancara hanya melihat wawancara miliknya.
- Pengumuman: draft → terbit/tarik/hapus draft; publik hanya yang terbit. Halaman publik daftar + detail.
- Sanggah: pelamar mengajukan setelah keputusan dalam masa 7 hari (dari `announcementAt`/`decidedAt`); HRD memutuskan terima/tolak dengan catatan. Form sanggah ada di detail lamaran pelamar.
- Frontend: admin Wawancara (daftar + buat + detail/penilaian), Pengumuman, Sanggah; menu navigasi baru Sanggah.
- Kualitas: backend 33 test lulus, frontend 8 test lulus, lint/typecheck/build bersih.

### 12 Desember 2026 — Fase 6: laporan & ekspor

- Laporan: ringkasan (lowongan, lamaran, berkas, wawancara, sanggah menunggu), funnel per status dengan persentase, rekap per lowongan (funnel, wawancara selesai, rata-rata skor panelis, jumlah sanggah).
- Ekspor CSV dibuat langsung (`DONE`) untuk data lamaran dan rekap lowongan, tersimpan privat di storage volume, diunduh lewat endpoint terautentikasi staf; daftar ekspor tampil di halaman Laporan. Format Excel/PDF penuh menyusul.
- Frontend: halaman admin Laporan (kartu ringkasan, funnel bergambar batang, rekap per lowongan, form + riwayat ekspor).
- Kualitas: backend 36 test lulus, frontend 8 test lulus, lint/typecheck/build bersih.

### 12 Desember 2026 — Fase 4: screening AI

- Spike gateway (`docs/spikes/ai-gateway.md`): base URL `opencode.ai/inference`, auth Bearer valid (daftar model terbaca); panggilan chat model free `deepseek-v4.1-flash-free` gagal `429 Free usage limit reached`, sehingga dukungan `json_schema` belum terverifikasi — implementasi mencoba `json_schema` lalu jatuh ke JSON mode + validasi Zod.
- Pipeline: pemeriksaan keras deterministik (pendidikan minimum via jenjang, IPK, operator generik) → redaksi PII → LLM kriteria lunak (output tervalidasi, satu kali repair) → agregasi berbobot (flag critical / confidence rendah memaksa review) → review HRD (terima/tolak/timpa wajib alasan). AI tidak pernah mengubah status lamaran.
- Antrean BullMQ `ai-screening` dengan worker sungguhan, batch per lowongan dengan hitungan batch, idempotensi via `input_hash` (prompt+model+payload redaksi). Kegagalan gateway berakhir `failed`/`needs_review` yang tercatat, tanpa PII di pesan error.
- Kriteria dikelola per lowongan (endpoint + form admin); halaman Skrining AI (kriteria, trigger tunggal/batch, daftar hasil) dan Detail Skrining (skor per kriteria + bukti, flag, snapshot redaksi, review).
- Kualitas: backend 45 test lulus, frontend 8 test lulus, lint/typecheck/build bersih.

### 12 Desember 2026 — halaman Pengaturan

- Pengaturan instansi (nama situs/instansi, versi privasi, versi prompt AI, retensi) dapat diubah dari halaman Pengaturan dan tersimpan per key di tabel `settings`.
- Kelola pengguna: buat akun staf dengan peran (admin/HRD/pewawancara/pimpinan), aktif/nonaktifkan akun; pengguna nonaktif gagal login.
- Semua halaman admin kini fungsional (placeholder `ComingSoonPage` tidak lagi terpakai di router).
- Kualitas: backend 49 test lulus, frontend 8 test lulus, lint/typecheck/build bersih.

## Demo / review

| Tanggal | Fase | yang ditunjukkan | Keputusan |
|---|---|---|---|
| 11 Des 2026 | 0 | Landing, login/daftar, akun pelamar, shell admin (review internal) | Lanjut modul rekrutmen setelah infrastruktur database tersedia |

## Kendala terbuka

- Base URL, model, dan skema auth gateway AI belum ditentukan.
- Spesifikasi VPS dan domain belum ada. Kanal notifikasi belum ditentukan (SMTP diputuskan tidak dipakai).
- Image publik MinIO (`minio/minio`, `minio/mc`) tidak tersedia untuk pull anonim; storage lokal menunggu pengganti (profil `storage` di Compose) atau penyedia S3 di VPS.
- Sampel scan OCR (KTP, ijazah, transkrip) belum tersedia.
