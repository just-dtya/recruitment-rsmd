# Rencana Induk — Sistem Penerimaan Pegawai

> Dokumen ini adalah sumber kebenaran untuk scope, arsitektur, dan urutan kerja.
> Terakhir diperbarui: 11 Desember 2026. Status: **draft final; Fase 0 sedang berjalan (scaffold selesai, spike AI/OCR menunggu akses)**.

## 1. Tujuan

Membangun aplikasi penerimaan pegawai baru untuk satu instansi yang:

1. Memungkinkan HRD menyusun formulir dan syarat lowongan tanpa mengubah kode.
2. Memudahkan pelamar melamar, mengunggah berkas, dan melacak status lamaran.
3. Memberi HRD dasbor untuk memantau, memfilter, dan menyeleksi lamaran dalam jumlah besar.
4. Membantu HRD menilai kesesuaian berkas dan isi form dengan AI, tanpa menyerahkan keputusan kepada AI.
5. Menyediakan jejak audit yang cukup untuk proses seleksi yang dapat dipertanggungjawabkan.

## 2. Aktor dan hak akses

| Aktor | Hak |
|---|---|
| **Pelamar** | Registrasi, melihat lowongan, mengisi form, unggah berkas, submit, tracking, mengajukan sanggah, melihat pengumuman |
| **HRD** | Kelola lowongan, form, kriteria, memantau lamaran, verifikasi berkas, menjalankan AI, memutuskan, wawancara, pengumuman |
| **Pewawancara** | Melihat lamaran yang di-assign, memberi skor wawancara, catatan panel |
| **Pimpinan** | Read-only: dashboard, laporan, hasil seleksi |
| **Admin** | Kelola pengguna, role, master data, pengaturan, audit log |

Role memakai RBAC sederhana di Prisma (`roles`, `permissions`, pivot) dengan middleware otorisasi. Setiap akses ke lamaran dan berkas dicek lewat ability guard, bukan hanya role. Akun HRD/Admin wajib 2FA.

## 3. Ruang lingkup

### Termasuk (full instansi)

- Master data: unit kerja, jabatan/formasi, jenjang pendidikan, jenis dokumen.
- Lowongan: draft → publish → tutup → arsip, kuota, periode, syarat, bobot penilaian.
- Form builder: section, field, validasi, conditional logic, versi immutable.
- Lamaran: draft, autosave, upload, submit, tarik lamaran.
- Tracking publik dengan kode + verifikasi email, rate-limited.
- Monitoring HRD: daftar, filter, pencarian, saved view, assign, catatan, bulk action, ekspor.
- Pipeline seleksi: administrasi → screening AI → verifikasi HRD → wawancara → pengumuman.
- Screening AI: deterministik + LLM, skor per kriteria, bukti, confidence, flag, override HRD, audit.
- OCR dokumen scan/foto sejak awal.
- Wawancara: jadwal, panel, rubrik, skor.
- Pengumuman hasil dan masa sanggah.
- Laporan: funnel, rekap per formasi, ekspor Excel, cetak PDF.
- Notifikasi (kanal belum ditentukan; SMTP tidak dipakai).
- Audit log dan 2FA.

### Tidak termasuk (fase berikutnya, kecuali diminta)

- Multi-tenant / multi-instansi.
- Integrasi SAP/SIMPEG/absensi.
- Tanda tangan digital tersertifikasi (BSrE).
- WhatsApp/SMS.
- Aplikasi mobile native.
- Penggajian.

## 4. Arsitektur

```
┌──────────────┐      HTTPS       ┌──────────────┐
│  Vue 3 SPA   │ ───────────────> │    Nginx     │
│ portal+admin │                  └──────┬───────┘
└──────────────┘                         │ /api/v1
                                  ┌──────▼────────┐
                                  │  Express 5    │
                                  │ API + RBAC    │
                                  └──┬───┬───┬────┘
                     ┌───────────────┘   │   └────────────────┐
              ┌──────▼──────┐   ┌────────▼────────┐   ┌───────▼───────┐
              │ PostgreSQL  │   │ Redis + BullMQ  │   │ MinIO / S3    │
              │ JSONB       │   │ queue/cache     │   │ berkas privat │
              └─────────────┘   └────────┬────────┘   └───────────────┘
                                         │
                         ┌───────────────┼────────────────┐
                  ┌──────▼──────┐  ┌─────▼──────┐  ┌──────▼─────────┐
                  │ OCR worker  │  │ Notifikasi  │  │ AI gateway     │
                  │ OCRmyPDF    │  │ SES/Postmark│ │ OpenAI-compat. │
                  │ Tesseract   │  └────────────┘  └────────────────┘
                  └─────────────┘
```

Prinsip arsitektur:

- **API-only.** Tidak ada server-side rendering; frontend mengonsumsi `/api/v1`.
- **Async by default** untuk OCR, AI, email, dan ekspor lewat BullMQ.
- **Private by default** untuk semua berkas.
- **Contract-first.** Zod → OpenAPI → tipe frontend + koleksi Postman.
- **Config over abstraction.** Provider AI, storage, dan mail diganti lewat `.env`, bukan lapisan abstraksi baru.

### Struktur repo

```
penerimaanpegawai/
├─ backend/                 Express 5 + Prisma + BullMQ + Dockerfile api/worker
├─ frontend/                Vue 3 + Vite + Tailwind v4 + Dockerfile/nginx
├─ postman/                 collection, environment, README
├─ docs/                    dokumen ini + turunannya
├─ .github/workflows/       CI (lint, typecheck, test, build, compose)
├─ .opencode/skills/        design-taste-frontend, ponytail
├─ docker-compose.yml
├─ AGENTS.md
└─ README.md
```

## 5. Alur bisnis

### 5.1 Pelamar

```
Registrasi + verifikasi email
  → pilih lowongan
  → mulai lamaran (draft)
  → isi form (autosave) + unggah berkas
  → submit (validasi lengkap)
  → terima kode lamaran
  → pantau tracking
  → (jika ada) undangan wawancara
  → pengumuman hasil
  → (jika perlu) ajukan sanggah
```

### 5.2 HRD

```
Buat lowongan + pilih form + tentukan syarat & bobot
  → publish
  → pantau lamaran masuk
  → verifikasi kelengkapan berkas
  → jalankan screening AI (opsional, per lamaran / per formasi)
  → review hasil AI + dokumen
  → putuskan: lanjut / tolak / cadangan
  → jadwalkan wawancara
  → input skor panel
  → publikasikan hasil
  → tangani sanggah
  → finalisasi
```

### 5.3 Aturan transisi status

Status lamaran:

```
draft → submitted → administration → ai_screening → hr_review
      → interview → announcement → accepted | rejected | reserve
```

- Transisi hanya lewat endpoint `POST /admin/applications/{id}/transition`.
- Transisi tidak valid ditolak `409`.
- Setiap transisi menulis `application_status_histories` + audit log.
- Penolakan wajib menyertakan alasan.
- AI **tidak boleh** memanggil endpoint transisi.

## 6. Modul dan fitur

### 6.1 Lowongan

- Kode, slug, judul, unit, jabatan, jenis, lokasi, kuota, periode.
- Syarat keras: pendidikan minimum, jurusan, IPK minimum, pengalaman, sertifikasi, batas usia (opsional dan harus beralasan).
- Dokumen wajib per lowongan.
- Form template version yang dipakai.
- Bobot kriteria soft.
- Status: `draft`, `published`, `closed`, `archived`.
- Publish divalidasi: form published, dokumen wajib terisi, periode valid.

### 6.2 Form builder

- Section dan field berurutan, bisa diubah urutannya.
- Tipe field: `text`, `textarea`, `number`, `date`, `select`, `radio`, `checkbox`, `file`, `currency`.
- Atribut: key, label, placeholder, help, required, min/max, regex, options, accept, max size.
- Conditional logic sederhana: tampil jika field lain bernilai tertentu.
- Preview form.
- Publish membuat versi immutable.
- Form yang sudah dipakai lamaran tidak boleh diubah.

Detail schema ada di `docs/DATA-MODEL.md`.

### 6.3 Lamaran

- Satu pelamar satu lamaran aktif per lowongan.
- Draft autosave (debounce) ke `PATCH /draft`.
- Submit memvalidasi schema server-side + kelengkapan dokumen wajib.
- Setelah submit, jawaban tidak bisa diubah (kecuali dibuka HRD).
- Kode lamaran: `APP-{tahun}-{6 karakter}`.
- Tarik lamaran hanya sebelum keputusan final.

### 6.4 Berkas dan OCR

- Validasi MIME asli (bukan hanya ekstensi), ukuran, dan jumlah.
- Simpan di disk privat dengan nama acak; simpan nama asli di DB.
- Hitung checksum SHA-256.
- Scan malware (ClamAV) sebelum diproses.
- OCR di queue `ocr`: PDF → teks, gambar → teks.
- Simpan `extracted_text`, `ocr_confidence`, dan status.
- OCR gagal → status `unreadable`, tampil di UI HRD untuk review manual.
- Signed URL berlaku singkat (mis. 5 menit) dan hanya untuk user berwenang.

### 6.5 Tracking

- Halaman publik `/lacak` meminta kode + email.
- Rate limit per IP + per kode.
- Respons tidak membocorkan apakah kode ada atau email cocok (pesan generik).
- Timeline hanya menampilkan entri `is_public = true`.
- Aplikasi bisa melihat detail lengkap setelah login.

### 6.6 Monitoring HRD

- Dashboard: total lamaran, per status, per formasi, lamaran menua, flag AI, top skor.
- Daftar: filter status/formasi/pendidikan/skor/rekomendasi AI/kelengkapan, pencarian nama/kode, sort, pagination server-side.
- Saved view per user.
- Bulk: assign reviewer, ubah tahap (dengan validasi), ekspor.
- Detail: tab Data, Berkas, Jawaban, AI, Riwayat, Catatan.
- Catatan internal vs catatan panel.

### 6.7 Wawancara

- Jadwal per lamaran: waktu, durasi, mode, lokasi/link.
- Panel pewawancara.
- Rubrik dengan bobot.
- Skor per panelis; rekap otomatis.
- Status: `scheduled`, `completed`, `cancelled`, `no_show`.

### 6.8 Pengumuman dan sanggah

- Pengumuman per formasi: undangan, hasil sementara, hasil final.
- Publikasi menghasilkan notifikasi email.
- Masa sanggah punya deadline.
- Pelamar mengajukan sanggah + alasan + bukti.
- HRD meninjau, memutuskan, dan mencatat alasan.
- Keputusan sanggah dapat mengubah hasil final (dengan audit).

### 6.9 Laporan

- Funnel seleksi per formasi.
- Rekap jumlah pelamar, lolos tiap tahap, diterima/ditolak/cadangan.
- Ekspor Excel (queued) dan cetak PDF.
- Filter periode, formasi, unit.

## 7. Screening AI

Ringkasan:

1. Filter keras deterministik (tanpa AI) → menghemat biaya dan bisa dipertanggungjawabkan.
2. OCR dokumen relevan.
3. Redaksi PII.
4. LLM menilai kriteria soft dengan output JSON terstruktur.
5. Agregasi skor di server memakai bobot HRD.
6. HRD review dan memutuskan.

AI tidak boleh menolak otomatis, tidak boleh menilai identitas, dan tidak boleh menjadi satu-satunya dasar keputusan. Detail lengkap: `docs/AI-SCREENING.md`.

## 8. Frontend

- Satu SPA, dua area: portal pelamar dan dashboard HRD.
- shadcn-vue + Tailwind v4, token warna di CSS variables.
- Komponen presentasional tanpa logic API; data lewat composable/TanStack Query.
- Setiap komponen/halaman yang memuat data async wajib punya skeleton yang mengikuti bentuk konten akhir; dilarang layar kosong atau spinner tunggal.
- Responsif mobile-first mulai 360px; sidebar, filter, tabel, dialog, dan PDF viewer punya perilaku mobile yang jelas.
- Form dirender dari schema yang sama dengan backend.
- Aksesibilitas WCAG AA: label, fokus, kontras, navigasi keyboard.
- Tidak ada gradient ungu-biru, radius maksimal 8px, satu aksen.

Detail route, token, dan inventaris komponen: `docs/FRONTEND.md`.

## 9. Non-functional requirements

| Aspek | Target |
|---|---|
| Volume | 10.000 lamaran/periode, 5 berkas rata-rata |
| Storage | 100–150 GB; MinIO volume terpisah |
| Waktu muat daftar | < 1 detik untuk 10.000 baris (server-side pagination + index) |
| Responsif | 360px–1440px, tanpa horizontal scroll, target sentuh ≥ 44px |
| Screening | 1.000 lamaran selesai < 24 jam pada concurrency aman |
| OCR | 8 vCPU, 7–10 jam untuk 30–50 ribu dokumen |
| Ketersediaan | 99,5% selama periode penerimaan |
| Keamanan | OWASP Top 10, rate limit, 2FA admin, audit log, signed URL |
| Privasi | UU PDP: consent, minimisasi, retensi, hak akses |
| Backup | Harian, retensi 30 hari, uji restore bulanan |
| Observability | Log terstruktur (pino), Sentry, BullMQ/Bull Board, uptime monitor |
| Email | SPF, DKIM, DMARC; provider transaksional |

## 10. Roadmap

| Fase | Deliverable | Kriteria selesai | Estimasi |
|---|---|---|---|
| **0. Fondasi & spike** (berjalan) | Repo, Docker, CI, Postman, skill, spike AI + OCR | Gateway & OCR terbukti; dokumen spike ditulis | 1 minggu |
| **1. Identitas & lowongan** | Auth, role, 2FA, master data, CRUD lowongan, shell admin | Admin bisa publish lowongan; pelamar bisa daftar/login | 1,5 minggu |
| **2. Form & lamaran** | Form builder, renderer, draft/submit, upload, OCR, tracking | Pelamar menyelesaikan lamaran dinamis; HRD melihatnya | 2 minggu |
| **3. Monitoring & pipeline** | Daftar, filter, detail, transisi, catatan, assign, email, ekspor | HRD mengelola 10.000 lamaran dengan audit | 1,5 minggu |
| **4. Screening AI** | Deterministik, LLM, panel review, override, cost guard | 1.000 lamaran terscreening; HRD bisa override | 2 minggu |
| **5. Wawancara & pengumuman** | Jadwal, panel, skor, pengumuman, sanggah | Siklus seleksi lengkap berjalan | 1,5 minggu |
| **6. Laporan & hardening** | Laporan, load test, backup drill, deploy, dokumentasi | Checklist produksi lulus | 1,5 minggu |

Total: **10–11 minggu** untuk satu developer. Demo di akhir fase 2, 3, dan 4.

### Fase 0 — rincian

Status per 11 Desember 2026: langkah 1–4 dan 7 selesai; spike AI/OCR menunggu akses gateway dan sampel scan.

1. [x] Scaffold `backend/` (Express 5 + TypeScript + Prisma) dan `frontend/` (Vue 3 + Vite + Tailwind v4).
2. [x] `docker-compose.yml`: web (nginx), api, worker (termasuk OCRmyPDF/Tesseract), scheduler, postgres, redis, minio (profil `storage`).
3. [x] CI: lint, typecheck, test, build, generate OpenAPI, validasi Compose.
4. [x] Koleksi + environment Postman awal (health, CSRF, registrasi, login, sesi, logout).
5. [ ] Spike AI:
   - Uji autentikasi gateway.
   - Uji `response_format: json_schema`.
   - Uji input gambar/vision.
   - Ukur latency, token, biaya, dan rate limit.
   - Tulis `docs/spikes/ai-gateway.md`.
6. [ ] Spike OCR:
   - 10 sampel scan (KTP, ijazah, transkrip).
   - Ukur akurasi dan waktu.
   - Tulis `docs/spikes/ocr.md`.
7. [x] Aktifkan skill, tulis `AGENTS.md`, dan dokumentasikan status implementasi.

Jika gateway tidak mendukung `json_schema`, fallback: JSON mode + validator + retry. Jika tidak mendukung vision, OCR menjadi wajib untuk semua dokumen scan.

## 11. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Model gateway gratis ditarik | Screening berhenti | Model per `.env`, simpan model per run, siapkan fallback provider |
| Structured output tidak stabil | Hasil tidak bisa diparsing | Validator + retry + simpan raw response + fallback prompt |
| Rate limit gateway | Antrian menumpuk | Queue throttle, concurrency rendah, backoff, alert |
| OCR buruk pada foto | Penilaian salah | Preview dokumen asli, flag `unreadable`, review manual |
| PII keluar | Risiko kepatuhan | Redaksi, allowlist field, audit, perjanjian dengan provider |
| Bias seleksi | Keputusan tidak adil | Atribut sensitif tidak dikirim; AI hanya pendukung; sampling review |
| Volume tinggi | Storage/queue penuh | MinIO terpisah, lifecycle, OCR selektif, budget cap |
| Query JSON/laporan rumit di Prisma | Laporan lambat | Index + `$queryRaw` untuk agregasi; cache hasil |
| Proses berat memblokir event loop | API lambat | OCR/PDF/export di worker terpisah; upload streaming |
| Connection pool habis | API gagal | Batasi pool Prisma, pertimbangkan PgBouncer, monitor |
| Email masuk spam | Pelamar tidak tahu status | Provider transaksional, SPF/DKIM/DMARC, monitoring bounce |
| Form berubah saat berjalan | Jawaban rusak | Versioning immutable + snapshot |
| Kebocoran berkas | Krisis kepercayaan | Private disk, signed URL, ability guard, audit, malware scan |

## 12. Keputusan dan hal terbuka

### Sudah diputuskan

| Topik | Keputusan |
|---|---|
| Provider AI | Gateway OpenAI-compatible milik user |
| Infrastruktur | VPS + Docker + PostgreSQL + Redis + MinIO |
| OCR | Sejak awal |
| Cakupan | Full instansi |
| Volume | 2.000–10.000 per periode |
| Privasi | Boleh ke gateway dengan redaksi PII |
| Notifikasi | Belum ditentukan; SMTP tidak dipakai |
| Frontend | Vue 3 + shadcn-vue |
| Backend | Express 5 + TypeScript + Prisma ORM |
| Auth | Cookie session httpOnly (Redis) + CSRF + RBAC + 2FA |
| Skill | `design-taste-frontend`, `ponytail` |

### Terbuka (harus dijawab sebelum/di Fase 0)

- Base URL gateway dan model ID.
- Skema auth gateway: `Authorization: Bearer` atau `x-api-key`.
- Dukungan `json_schema` dan vision.
- Domain/subdomain dan spesifikasi VPS.
- Kanal notifikasi pengganti SMTP, bila diperlukan.
- Logo, kop, dan identitas visual instansi.
- Masa retensi dokumen dan teks consent.
- Apakah WhatsApp ditambahkan setelah MVP.

## 13. Definition of Done per fase

- Fitur berjalan sesuai kriteria selesai.
- Test backend/frontend relevan lulus.
- Otorisasi dan validasi server diuji.
- Error, loading (skeleton sesuai bentuk konten), dan empty state ditangani.
- Tampil baik di 360px dan desktop; tidak ada overflow horizontal atau aksi yang hanya bisa hover.
- `docs/API.md` dan koleksi Postman diperbarui bila kontrak berubah.
- Tidak ada secret atau PII di log/repo.
- Demo singkat dicatat di `docs/PROGRESS.md`.
