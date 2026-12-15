# Sistem Penerimaan Pegawai

Aplikasi penerimaan pegawai untuk satu instansi: formulir yang dapat dikustomisasi HRD, tracking lamaran untuk pelamar, monitoring dan seleksi bertahap di sisi HRD, serta screening AI yang tetap berada di bawah keputusan manusia.

Status: **Fase 1 — identitas, master data, dan lowongan berjalan dan terverifikasi via Docker.** VPS, domain, dan gateway AI belum disiapkan. SMTP diputuskan tidak dipakai.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [AGENTS.md](AGENTS.md) | Pintu masuk AI agent, aturan proyek, status fase |
| [docs/PLAN.md](docs/PLAN.md) | Scope, arsitektur, roadmap, risiko, keputusan |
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
- MinIO/S3 untuk berkas privat
- OCRmyPDF + Tesseract untuk dokumen scan
- Gateway AI OpenAI-compatible, dengan redaksi PII

## Prinsip

1. Form, tahapan, dan bobot seleksi adalah data, bukan kode.
2. AI memberi rekomendasi; HRD memutuskan.
3. Dokumen pelamar privat dan aksesnya diaudit.
4. UI berbahasa Indonesia, aksesibel, dan tidak generik.
