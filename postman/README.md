# Postman — Penerimaan Pegawai API

Koleksi ini adalah kontrak perilaku API v1 untuk alur health dan autentikasi.

## Isi

- `Health` — status layanan dan kesiapan database/Redis.
- `Auth` — CSRF, registrasi, profil, logout, login ulang, dan skenario negatif CSRF. Login gagal 5x untuk email + IP yang sama dalam 5 menit dibalas `429 LOGIN_RATE_LIMITED` dengan `Retry-After`.

## Menjalankan

1. Jalankan API:
   - lokal: `cd backend && npm run dev`
   - Docker: `docker compose up -d`
2. Impor kedua file JSON ke Postman.
3. Pilih environment `Penerimaan Pegawai — Local`.
4. Jalankan folder `Auth` secara berurutan (Collection Runner).

`baseUrl` default mengarah ke `http://localhost:3000/api/v1`. Untuk Docker, ubah menjadi
`http://localhost:8080/api/v1`.

## Catatan keamanan

- Autentikasi memakai cookie sesi httpOnly; tidak ada JWT di localStorage.
- Setiap request mutasi wajib menyertakan `X-CSRF-Token` yang diperoleh dari `GET /auth/csrf`.
- Token CSRF disimpan sebagai collection variable dan diperbarui setelah registrasi/login.
- Pengumuman admin mendukung lampiran PDF (maks. 5 MB) melalui `POST /admin/announcements` (multipart `attachment`) atau `POST /admin/announcements/{id}/attachment`; lampiran publik diakses lewat `GET /public/announcements/{slug}/attachment`.
- Jangan menyimpan kredensial produksi di environment Postman yang di-commit.

## 2FA

Endpoint `POST /auth/2fa/verify` tersedia di OpenAPI, tetapi tidak dijalankan otomatis di koleksi
karena membutuhkan kode dari aplikasi autentikator. Uji manual setelah menyiapkan 2FA.
