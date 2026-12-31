# Load Test (k6)

Skrip ini dipakai untuk uji beban terkontrol. **Jangan jalankan terhadap produksi tanpa persetujuan dan jendela waktu yang disepakati.**

- `load-public.js`: 4 endpoint publik (`/public/site`, `/public/vacancies`, `/public/master-data`, `/public/announcements`) dengan think time 4–8 detik. Simulasi IP klien per VU melalui header `cf-connecting-ip` + `cf-ray` untuk menguji origin secara langsung tanpa saling memblokir rate limit.
- `load-auth.js`: endpoint terautentikasi (`/auth/me`, `/applications`) memakai cookie sesi yang diberikan lewat env `SESSION_COOKIE`.

Contoh (uji asap ke origin internal):

```bash
BASE=http://192.168.10.10:8080 VUS=200 DURATION=15s k6 run scripts/loadtest/load-public.js
```

Contoh terautentikasi (gunakan akun uji sementara, lalu hapus):

```bash
BASE=http://192.168.10.10:8080 VUS=100 DURATION=30s SESSION_COOKIE="pp_session=..." k6 run scripts/loadtest/load-auth.js
```

Ambang default: `http_req_failed < 2%`, `p95 < 1.5s`, `p99 < 3s`. Hasil lengkap pengujian 31 Desember 2026 ada di `docs/LAPORAN-PENTEST.md`.
