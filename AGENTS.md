# AGENTS.md — Sistem Penerimaan Pegawai

Dokumen ini adalah pintu masuk untuk AI agent. Baca bagian ini dulu. Buka dokumen lain hanya jika tugasmu menyentuh area tersebut.

## Status proyek

- **Fase: 6 selesai — seluruh fase 0–6 berjalan; modul skrining AI dihapus (14 Des 2026), OCR worker aktif, ekspor PDF menyusul.**
- Backend: Express 5 + TypeScript + Prisma, auth sesi/CSRF/2FA, OpenAPI, worker stub, seed, migrasi awal.
- Frontend: Vue 3 + Vite + Tailwind v4, komponen shadcn-vue-style, landing, auth, akun pelamar, shell admin.
- Infra: `docker-compose.yml`, Dockerfile API/worker, Postman collection, CI.
- Docker Desktop tersedia lokal; migrasi, seed, dan alur auth + master data/lowongan end-to-end sudah terverifikasi jalan (11 Des 2026). MinIO bersifat opt-in lewat profil `storage`. SMTP diputuskan tidak dipakai. VPS dan domain belum disiapkan.
- Setiap kali sebuah fase selesai, perbarui baris di atas dan tabel roadmap di `docs/PLAN.md`.

## Peta dokumen

| Dokumen | Isi | Kapan dibaca |
|---|---|---|
| `docs/PLAN.md` | Tujuan, scope, arsitektur, roadmap, risiko, keputusan | Awal sesi / sebelum mulai tugas baru |
| `docs/SISTEM-DESIGN.md` | Desain sistem aktual: arsitektur, modul, alur bisnis, keamanan, deployment | Saat menjelaskan sistem ke pengguna/pihak lain atau onboarding |
| `docs/ERD.md` | ERD per domain (Mermaid) untuk database aktif | Saat membuat diagram data, migration, atau laporan desain |
| `docs/PENGGUNAAN.md` | Panduan pemakaian pelamar, HRD, admin, pewawancara, pimpinan | Saat membuat panduan pengguna atau menjawab pertanyaan operasional |
| `docs/LAPORAN-PENTEST.md` | Laporan pentest & uji beban 3000 pengguna (31 Des 2026) | Saat menindaklanjuti temuan keamanan/kinerja |
| `docs/DATA-MODEL.md` | Tabel, kolom, relasi, enum | Saat membuat migration/model/query |
| `docs/API.md` | Endpoint, auth, format request/response | Saat membuat route/controller atau mengonsumsi API |
| `docs/FRONTEND.md` | Route, design token, inventaris komponen, aturan UI | Saat membuat halaman/komponen |
| `docs/THIRD-PARTY-SKILLS.md` | Sumber, lisensi, commit skill | Saat memperbarui skill |
| `docs/PROGRESS.md` | Status fase, log, hasil demo | Saat mulai/selesai fase |
| `.opencode/skills/` | Skill aktif: `design-taste-frontend`, `ponytail` | Otomatis terbaca sesi baru |

Jangan membaca seluruh dokumen setiap sesi. Baca `PLAN.md` sekali, lalu dokumen area yang disentuh.

## Stack yang sudah dikunci

- Backend: **Node.js 22 + Express 5 + TypeScript**, API-only, `/api/v1`.
- ORM: **Prisma** dengan PostgreSQL.
- Validasi & kontrak: **Zod** (schema menjadi sumber OpenAPI).
- Database: **PostgreSQL 17** (JSONB untuk form dinamis dan hasil AI).
- Cache/queue: **Redis + BullMQ** (worker terpisah).
- Storage: **MinIO/S3** private, akses via signed URL.
- OCR: **OCRmyPDF + Tesseract** (`ind+eng`) di worker/container terpisah.
- Frontend: **Vue 3 + TypeScript + Vite**, **shadcn-vue** + Tailwind v4.
- Tabel: TanStack Table. Form: VeeValidate + Zod. Data server: TanStack Query.
- Auth: cookie session httpOnly (Redis store) + CSRF + RBAC + 2FA untuk admin/HRD.
- Logging: pino. Error handling terpusat.
- Kontrak API: OpenAPI 3.1 (generate dari Zod) + koleksi Postman di `postman/`.

## Aturan wajib (non-negotiable)

1. **Manusia yang memutuskan.** Perubahan status lamaran hanya boleh dilakukan HRD dan tercatat di audit log. (Modul skrining AI dihapus 14 Des 2026.)
2. **Tidak ada data pelamar ke layanan eksternal.** NIK, alamat, telepon, email, nama, dan foto pelamar tidak dikirim ke layanan pihak ketiga mana pun.
3. **Berkas privat.** Tidak ada bucket/disk public untuk dokumen pelamar. Akses lewat signed URL berumur pendek + ability guard.
4. **Form yang sudah dipublikasi bersifat immutable.** Perubahan membuat versi baru; lamaran lama tetap terikat versinya.
5. **Validasi server adalah sumber kebenaran.** Validasi client hanya untuk UX.
6. **UI berbahasa Indonesia.** Istilah teknis boleh Inggris di kode.
7. **Komponen UI wajib shadcn-vue.** Dilarang memakai input/select/table/dialog HTML polos jika komponen shadcn-vue tersedia.
8. **Design token, bukan warna hardcoded.** Tidak ada gradient ungu-biru, tidak ada radius > 8px, tidak ada shadow glow.
9. **Ponytail.** Ambil solusi paling kecil yang menyelesaikan tugas. Jangan menambah dependency/abstraksi tanpa alasan nyata.
10. **Kontrak dulu.** Perubahan perilaku API harus disertai update `docs/API.md` + koleksi Postman.
11. **Jangan commit secret.** API key, password, dan kredensial hanya di `.env`/secret manager.
12. **Uji perilaku berisiko.** Minimal: otorisasi, validasi form dinamis, transisi status, upload, privasi tracking, dan parsing output AI (dengan fake).
13. **Skeleton wajib.** Setiap komponen/halaman yang menampilkan data async wajib punya loading skeleton yang mengikuti bentuk konten akhir. Dilarang layar kosong, spinner tunggal, atau teks "Loading..." sebagai satu-satunya state. Skeleton memakai komponen `Skeleton` shadcn-vue, bukan div animasi buatan sendiri.
14. **Responsif wajib.** Semua halaman dan komponen harus berfungsi di mobile (mulai 360px) dan desktop. Tidak boleh ada horizontal scroll yang tidak disengaja, aksi yang hanya bisa hover, atau target sentuh di bawah 44×44px. Tabel, filter, sidebar, dialog, dan PDF viewer wajib punya perilaku mobile yang jelas.
15. **Type-safe contract.** Schema Zod adalah sumber validasi request/response sekaligus OpenAPI. Jangan menulis ulang tipe API secara manual di frontend.

## Skill yang aktif

- `.opencode/skills/design-taste-frontend/` — anti-slop untuk UI. Gunakan saat membangun/mereview halaman atau komponen.
- `.opencode/skills/ponytail/` — dorong solusi minimal. Aktif untuk semua tugas coding.

Skill dibaca otomatis saat sesi baru. Jika baru menambah/mengubah skill, mulai sesi baru.

## Keputusan yang sudah dikunci

| Topik | Keputusan |
|---|---|
| Backend | Express 5 + TypeScript + Prisma ORM |
| Database | PostgreSQL 17 |
| Frontend | Vue 3 + shadcn-vue + Tailwind v4 |
| Auth | Cookie session httpOnly (Redis) + CSRF + RBAC + 2FA |
| Infrastruktur | VPS + Docker Compose + PostgreSQL + Redis + MinIO |
| OCR | Ya, sejak awal (dokumen scan/foto) |
| Cakupan | Full instansi (termasuk wawancara, pengumuman, masa sanggah, laporan) |
| Volume | 2.000–10.000 lamaran per periode |
| Notifikasi | Kanal belum ditentukan; SMTP tidak dipakai |
| Bahasa | Indonesia |

## Hal yang masih terbuka

- Domain/subdomain dan spesifikasi VPS.
- Kanal notifikasi pengganti SMTP, bila diperlukan.
- Logo, kop, dan identitas visual instansi.
- Masa retensi dokumen dan teks consent.
- Apakah WhatsApp ditambahkan setelah MVP.

Catat jawabannya di `docs/PLAN.md` bagian "Keputusan & hal terbuka", lalu hapus dari daftar ini.

## Perintah kerja

```bash
# backend (butuh PostgreSQL + Redis)
cd backend && npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
npm run worker
npm run scheduler

# frontend
cd frontend && npm install && npm run dev

# kontrak
cd backend && npm run openapi:generate

# kualitas
cd backend && npm run lint && npm run typecheck && npm test
cd frontend && npm run lint && npm run typecheck && npm test && npm run build

# infrastruktur (Docker Compose menjalankan migrasi + seed otomatis)
cp .env.example .env
docker compose up -d --build
# web: http://localhost:8080
# api: http://localhost:3000
# mailpit: http://localhost:8025
```

## Definisi selesai (ringkas)

Sebuah tugas selesai jika: perilaku berfungsi, test relevan lulus, otorisasi dicek, error state ditangani, loading state memakai skeleton yang sesuai, tampil responsif di 360px dan desktop, dokumentasi kontrak diperbarui, dan tidak ada secret/PII yang bocor.
