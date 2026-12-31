# Sistem Penerimaan Pegawai

Aplikasi penerimaan pegawai untuk satu instansi: formulir yang dapat dikustomisasi HRD, tracking lamaran untuk pelamar, monitoring dan seleksi bertahap di sisi HRD, wawancara, pengumuman, sanggah, laporan, dan OCR dokumen. Seluruh keputusan seleksi berada di tangan manusia; modul skrining AI telah dihapus.

Status: **Fase 0–6 selesai dan berjalan di server** dengan reverse proxy aaPanel/Cloudflare, OCR worker aktif, dan storage privat lokal. Ekspor PDF laporan dan kanal notifikasi masih menjadi pekerjaan lanjutan; SMTP tidak dipakai.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [AGENTS.md](AGENTS.md) | Pintu masuk AI agent, aturan proyek, status fase |
| [docs/PLAN.md](docs/PLAN.md) | Scope, arsitektur, roadmap, risiko, keputusan |
| [docs/SISTEM-DESIGN.md](docs/SISTEM-DESIGN.md) | Desain sistem aktual: arsitektur, modul, alur, keamanan, deployment |
| [docs/ERD.md](docs/ERD.md) | ERD database per domain (diagram Mermaid) |
| [docs/PENGGUNAAN.md](docs/PENGGUNAAN.md) | Panduan penggunaan aplikasi per peran |
| [docs/LAPORAN-PENTEST.md](docs/LAPORAN-PENTEST.md) | Laporan pentest dan uji beban 3000 pengguna (31 Des 2026) |
| [docs/DATA-MODEL.md](docs/DATA-MODEL.md) | Struktur database dan enum |
| [docs/API.md](docs/API.md) | Rancangan endpoint dan konvensi |
| [docs/AI-SCREENING.md](docs/AI-SCREENING.md) | Pipeline screening, redaksi PII, prompt contract |
| [docs/FRONTEND.md](docs/FRONTEND.md) | Design system dan inventaris komponen |
| [docs/THIRD-PARTY-SKILLS.md](docs/THIRD-PARTY-SKILLS.md) | Sumber dan lisensi skill |
| [docs/PROGRESS.md](docs/PROGRESS.md) | Status fase dan log progres |

## Struktur

```
backend/     Express 5 + TypeScript + Prisma + worker BullMQ
frontend/    Vue 3 + Vite + Tailwind v4 + komponen shadcn-vue-style
postman/     Koleksi dan environment kontrak API
docs/        Rencana, model data, API, AI, frontend, progres
docker-compose.yml
```

## Menjalankan cepat

### Docker Compose

```bash
cp .env.example .env
# ganti SESSION_SECRET dan kredensial sebelum production
docker compose up -d --build
```

- Web: http://localhost:8080
- API: http://localhost:3000/api/v1
- OpenAPI/Swagger: http://localhost:3000/api/v1/docs
- MinIO console: http://localhost:9001 (hanya bila profil storage diaktifkan; image publik MinIO saat ini tidak tersedia, lihat catatan di `docker-compose.yml`)

Migrasi dan seed dijalankan otomatis oleh service `migrate`.

### Lokal

Prasyarat: Node.js 22+, PostgreSQL 17, Redis.

```bash
cd backend
npm install
cp .env.example .env
npx prisma migrate dev
npx prisma db seed
npm run dev
```

```bash
cd frontend
npm install
npm run dev
```

Frontend mem-proxy `/api` ke `http://localhost:3000`.

## Kualitas

```bash
cd backend && npm run lint && npm run typecheck && npm test
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
```

## Ringkasan stack

- Express 5 + TypeScript + Prisma + PostgreSQL 17 + Redis/BullMQ
- Vue 3 + TypeScript + Vite + shadcn-vue-style + Tailwind v4
- Storage privat via volume lokal (`UPLOAD_DIR`); MinIO/S3 tersedia sebagai profil opsional
- OCRmyPDF + Tesseract untuk dokumen scan
- Reverse proxy aaPanel Nginx + Cloudflare; deployment Docker Compose
- Modul skrining AI sudah dihapus; seluruh keputusan seleksi dilakukan manusia

## Prinsip

1. Form, tahapan, dan bobot seleksi adalah data, bukan kode.
2. Manusia yang memutuskan; perubahan status lamaran dicatat di linimasa/audit.
3. Dokumen pelamar privat dan aksesnya lewat signed URL berumur pendek.
4. UI berbahasa Indonesia, aksesibel, responsif, dan tidak generik.
