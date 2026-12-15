# Skill Pihak Ketiga

Dua skill dipasang sebagai **project skill** di `.opencode/skills/` agar ikut ter-review dan tidak bergantung pada konfigurasi global mesin.

| Skill | Folder | Sumber | Commit | Lisensi |
|---|---|---|---|---|
| `design-taste-frontend` (anti-slop) | `.opencode/skills/design-taste-frontend/` | https://github.com/Leonxlnx/taste-skill | `952435f63acece7d2fcb4b4d3c1786c1c43603e0` | MIT |
| `ponytail` | `.opencode/skills/ponytail/` | https://github.com/DietrichGebert/ponytail | `14f133a35df6c6e629faaec19135c0aa79d05665` | MIT |

Versi `design-taste-frontend` yang dipasang: **tasteskill 2.5.1** (tertulis di frontmatter `SKILL.md`).

## Isi yang dipasang

### `design-taste-frontend`

- `SKILL.md`
- `references/` (22 file panduan layout, tipografi, motion, copy, dll.)
- `scripts/` (checker dan tool bantu)
- `library/`
- `LICENSE`

**Tidak dipasang:** folder `assets/` (±33 MB, 1.594 file gambar contoh). Alasannya ukuran repo. Beberapa referensi di `SKILL.md` menunjuk ke `assets/...`; jika diperlukan, ambil dari repo sumber pada commit di atas. Skill tetap bisa dipakai untuk pedoman desain tanpa aset tersebut.

### `ponytail`

- `SKILL.md`
- `LICENSE`

Skill tambahan dari repo yang sama (`ponytail-review`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`) **tidak** dipasang. Pasang hanya jika dibutuhkan.

## Cara memakai

- Skill terbaca otomatis saat sesi OpenCode baru.
- Panggil eksplisit jika perlu: minta agent memakai `design-taste-frontend` saat membangun/mereview UI, dan `ponytail` untuk semua tugas coding.
- Aturan proyek yang lebih spesifik tetap ada di `AGENTS.md` dan mengalahkan saran umum skill.

## Catatan keamanan

- Kedua skill adalah instruksi (`SKILL.md`), bukan kode yang dijalankan otomatis oleh OpenCode.
- `design-taste-frontend` membawa script Node untuk pengecekan browser. Script hanya berjalan jika dipanggil manual.
- Tinjau ulang isi skill sebelum memperbarui, terutama jika ada perubahan pada `scripts/`.

## Cara memperbarui

```powershell
$tmp = Join-Path $env:TEMP 'skill-update'
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue

git clone --depth 1 https://github.com/Leonxlnx/taste-skill "$tmp\taste-skill"
git clone --depth 1 https://github.com/DietrichGebert/ponytail "$tmp\ponytail"

# ganti folder lama
Remove-Item -Recurse -Force .opencode\skills\design-taste-frontend
Remove-Item -Recurse -Force .opencode\skills\ponytail

New-Item -ItemType Directory -Force .opencode\skills\design-taste-frontend | Out-Null
Copy-Item "$tmp\taste-skill\skills\taste-skill\SKILL.md" .opencode\skills\design-taste-frontend
Copy-Item -Recurse "$tmp\taste-skill\skills\taste-skill\references" .opencode\skills\design-taste-frontend
Copy-Item -Recurse "$tmp\taste-skill\skills\taste-skill\scripts" .opencode\skills\design-taste-frontend
Copy-Item -Recurse "$tmp\taste-skill\skills\taste-skill\library" .opencode\skills\design-taste-frontend
Copy-Item "$tmp\taste-skill\LICENSE" .opencode\skills\design-taste-frontend

New-Item -ItemType Directory -Force .opencode\skills\ponytail | Out-Null
Copy-Item "$tmp\ponytail\skills\ponytail\SKILL.md" .opencode\skills\ponytail
Copy-Item "$tmp\ponytail\LICENSE" .opencode\skills\ponytail
```

Setelah memperbarui:

1. Catat commit baru di tabel atas.
2. Mulai sesi OpenCode baru.
3. Jalankan ulang checklist UI di `docs/FRONTEND.md`.

## Atribusi

- Taste Skill — © 2026 Leonxlnx, MIT.
- Ponytail — © 2026 DietrichGebert, MIT.

Lisensi lengkap ada di masing-masing folder skill.
