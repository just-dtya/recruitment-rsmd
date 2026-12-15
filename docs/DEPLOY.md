# Deploy ke Server

Ada dua cara menjalankan aplikasi di server:

1. **Manual** — `git pull` + `docker compose up -d --build` di server.
2. **Otomatis (GitHub Actions)** — setiap `push` ke `main` membuat GitHub
   men-SSH ke server dan menjalankan `scripts/deploy-server.sh`
   (`git reset --hard origin/main` lalu `docker compose up -d --build`).
   File `.env` server dan volume Docker (data DB & berkas) tidak tersentuh;
   layanan `migrate` otomatis menjalankan migrasi + seed saat `up`.

## Sekali setup di server

Prasyarat: VPS Ubuntu + Docker Engine & Compose plugin + DNS domain mengarah
ke IP server. Firewall hanya membuka 22, 80, 443.

```bash
# 1. Deploy key read-only agar server bisa mengambil kode dari GitHub
ssh-keygen -t ed25519 -f ~/.ssh/deploy-repo -N ""
# tambahkan isi ~/.ssh/deploy-repo.pub ke GitHub repo:
# Settings -> Deploy keys -> Add deploy key (read-only, tanpa write access)

git clone git@github.com:just-dtya/recruitment-rsmd.git /opt/penerimaanpegawai
cd /opt/penerimaanpegawai

# 2. Konfigurasi production (JANGAN pakai .env dari laptop)
cp .env.example .env
# isi: POSTGRES_PASSWORD, SESSION_SECRET, ENCRYPTION_KEY (openssl rand -hex 32),
# COOKIE_SECURE=true, APP_URL & API_URL = https://domain-kamu,
# SEED_STAFF_EMAIL/PASSWORD/ROLE=admin untuk akun pertama

# 3. Amankan port: buat docker-compose.override.yml agar postgres/redis/api
# hanya bind 127.0.0.1 (web di 127.0.0.1:8080 di belakang reverse proxy HTTPS)
docker compose up -d --build
docker compose ps
curl http://127.0.0.1:8080/healthz
```

HTTPS: letakkan Caddy (atau nginx + certbot) di depan port 8080 contoh
`Caddyfile`: `domain-kamu { reverse_proxy 127.0.0.1:8080 }` (TLS otomatis).

## Mengaktifkan auto-deploy GitHub Actions

Di GitHub repo → Settings → Secrets and variables → Actions, tambahkan:

| Jenis | Nama | Isi |
|---|---|---|
| Secret | `SERVER_HOST` | IP/hostname server |
| Secret | `SERVER_USER` | user SSH (mis. `deploy`/`ubuntu`) |
| Secret | `SERVER_SSH_KEY` | private key SSH yang public key-nya terdaftar di `~/.ssh/authorized_keys` server |
| Variable (opsional) | `SERVER_PATH` | path repo di server (bawaan `/opt/penerimaanpegawai`) |
| Variable (opsional) | `SERVER_PORT` | port SSH (bawaan `22`) |

Penting: workflow berjalan pada push yang sama saat file workflow ini masuk.
Isi secret **sebelum** push pertama yang memuat `.github/workflows/deploy.yml`,
atau abaikan satu run gagal pertama lalu push ulang/commit berikutnya akan
berhasil. Riwayat run ada di tab Actions.

## Operasional

```bash
docker compose logs -f api worker   # log
docker compose ps                   # status semua layanan
pg_dump ...                         # backup DB terjadwalkan + arsip volume app_storage
```

Update manual darurat: `git pull && docker compose up -d --build` di server
(setara dengan yang dilakukan skrip deploy).
