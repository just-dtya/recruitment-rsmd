# Frontend

Stack: **Vue 3 + TypeScript + Vite**, **shadcn-vue**, **Tailwind CSS v4**, TanStack Table, TanStack Query, VeeValidate + Zod, Pinia.

## 1. Struktur

```
frontend/src/
├─ components/
│  ├─ ui/          primitif shadcn-vue-style (button, input, card, sheet, dll.)
│  └─ app/         komposisi proyek (PageHeader, EmptyState, BrandMark)
├─ layouts/        PublicLayout, AuthShell, AdminLayout
├─ pages/          route-level views + pages/admin
├─ router/
├─ stores/         auth (Pinia)
├─ lib/            api.ts, schemas.ts, validation.ts, utils.ts
├─ types/          tipe auth
└─ assets/         main.css (token + utility)
```

Aturan:

- `components/ui` tidak diubah kecuali perlu penyesuaian token.
- `components/app` tidak memanggil API langsung.
- Halaman memanggil `lib/api.ts` atau TanStack Query, bukan `fetch` mentah.
- Tipe API akan digenerate dari OpenAPI (`openapi-typescript`) saat endpoint bisnis tersedia; untuk auth, tipe diturunkan dari schema Zod di `lib/schemas.ts`.

## 2. Route

### Publik

| Path | Halaman |
|---|---|
| `/` | Beranda + lowongan terbaru |
| `/lowongan` | Daftar lowongan + filter |
| `/lowongan/:slug` | Detail lowongan, syarat, dokumen wajib |
| `/masuk` | Login |
| `/daftar` | Registrasi |
| `/lupa-password` | Reset password |
| `/lacak` | Form tracking |
| `/lacak/:code` | Hasil tracking |
| `/pengumuman` | Daftar pengumuman |
| `/pengumuman/:slug` | Detail pengumuman |

### Pelamar

| Path | Halaman |
|---|---|
| `/lamaran` | Daftar lamaran saya |
| `/lamaran/:code` | Detail + timeline |
| `/lamaran/:code/isi` | Form lamaran (draft/submit) |
| `/lamaran/:code/sanggah` | Ajukan sanggah |

### Admin / HRD

| Path | Halaman |
|---|---|
| `/admin` | Dashboard |
| `/admin/lowongan` | Daftar lowongan |
| `/admin/lowongan/baru` | Buat lowongan |
| `/admin/lowongan/:id` | Detail/ubah |
| `/admin/lowongan/:id/kriteria` | Kriteria & bobot |
| `/admin/form` | Daftar form |
| `/admin/form/:id` | Form builder |
| `/admin/lamaran` | Daftar lamaran |
| `/admin/lamaran/:id` | Detail lamaran |
| `/admin/screening` | Monitor screening AI |
| `/admin/screening/:id` | Detail hasil AI |
| `/admin/wawancara` | Jadwal wawancara |
| `/admin/wawancara/:id` | Detail + skor |
| `/admin/pengumuman` | Kelola pengumuman |
| `/admin/sanggah` | Daftar sanggah |
| `/admin/laporan` | Laporan |
| `/admin/pengguna` | Pengguna & role |
| `/admin/master-data` | Master data |
| `/admin/pengaturan` | Pengaturan instansi |
| `/admin/audit` | Audit log |
| `/_lab` | Galeri komponen (development only) |

Route guard: `requiresAuth` dan `roles` sudah aktif; `requiresVerifiedEmail` menyusul. Redirect ke login dengan query `redirect`. Halaman admin memakai layout berbeda.

**Status implementasi (11 Desember 2026):** route yang sudah ada adalah `/`, `/lowongan`, `/pengumuman`, `/masuk`, `/daftar`, `/akun`, `/admin`, tujuh submenu admin (masih halaman "dalam pengembangan"), dan 404. Route detail lowongan/pengumuman, tracking, lamaran, form builder, wawancara, sanggah, laporan, pengguna, master data, audit, pengaturan, dan `/_lab` masih rencana.

## 3. Arah desain

Kesan yang dituju: **institusional, tenang, presisi**. Bukan startup SaaS generik, bukan landing page penuh efek.

- Latar warm-neutral, teks ink, satu aksen teal, satu warna peringatan amber.
- Tabel padat dan mudah dipindai; angka memakai `font-variant-numeric: tabular-nums`.
- Hierarki tipografi tegas, bukan dekorasi.
- Gerak halus 150–200ms, tanpa scroll-jacking.
- Tidak ada gradient ungu-biru, glassmorphism, blob, atau ilustrasi 3D.

### Token warna

```css
:root {
  --background: oklch(0.982 0.004 85);
  --foreground: oklch(0.22 0.012 70);

  --card: oklch(1 0 0);
  --card-foreground: oklch(0.22 0.012 70);

  --primary: oklch(0.44 0.075 190);
  --primary-foreground: oklch(0.985 0.005 85);

  --secondary: oklch(0.945 0.008 85);
  --secondary-foreground: oklch(0.28 0.014 70);

  --muted: oklch(0.955 0.006 85);
  --muted-foreground: oklch(0.5 0.012 70);

  --accent: oklch(0.93 0.022 185);
  --accent-foreground: oklch(0.3 0.055 190);

  --destructive: oklch(0.55 0.19 27);
  --destructive-foreground: oklch(0.985 0.005 85);

  --warning: oklch(0.78 0.13 75);
  --warning-foreground: oklch(0.28 0.055 60);

  --success: oklch(0.6 0.11 155);
  --success-foreground: oklch(0.985 0.005 85);

  --border: oklch(0.9 0.008 85);
  --input: oklch(0.88 0.01 85);
  --ring: oklch(0.44 0.075 190);

  --radius: 0.5rem; /* 8px, batas maksimum */
}
```

Aturan: komponen tidak boleh memakai warna hex langsung. Semua lewat token. Status memakai kombinasi token + label, bukan warna saja. Varian `.dark` sudah disiapkan tetapi belum menjadi prioritas Fase 0.

### Tipografi

- UI: **system UI stack** — `Segoe UI`, `Inter`, `ui-sans-serif`, `system-ui` — agar tidak ada request font eksternal dan privasi pelamar tetap terjaga. Font merek dapat ditambahkan sebagai aset lokal nanti.
- Angka skor: fitur `tnum`.
- Skala: 12 / 13 / 14 / 16 / 20 / 24 / 32 / 40.
- Body default 14px untuk dashboard, 16px untuk portal publik.
- Line-height 1.5 body, 1.2 heading.
- Maksimum 2 ukuran heading per layar.

### Spacing, radius, shadow

- Grid 4px.
- Radius: 4px input kecil, 6px kartu/tombol, maksimum 8px.
- Shadow hanya `0 1px 2px rgb(0 0 0 / 0.04)`; tidak ada glow.
- Border 1px sebagai pemisah utama.

### Motion

- 150–200ms, `ease-out`.
- Hanya untuk feedback: hover, buka dialog, progress.
- Hormati `prefers-reduced-motion`.

## 4. Inventaris komponen

Komponen presentasional: props bertipe, `v-model` untuk input, slot untuk variasi, tanpa logic API.

Sudah tersedia: `Button`, `Input`, `Label`, `Checkbox`, `Card` (+ header/content/footer), `Badge`, `Alert`, `Skeleton`, `Sheet`, `PageHeader`, `EmptyState`, `BrandMark`. Layout aktif: `PublicLayout`, `AuthShell`, `AdminLayout`. Tabel di bawah adalah target lengkap; komponen yang belum ada dibuat saat modul terkait dikerjakan.

### Layout

| Komponen | Props utama | Catatan |
|---|---|---|
| `AdminShell` | `user`, `navigation` | Sidebar + topbar + main |
| `ApplicantShell` | `user` | Navigasi sederhana |
| `PublicShell` | — | Header/footer publik |
| `PageHeader` | `title`, `description` | Slot `actions`, `breadcrumb` |
| `SidebarNav` | `items`, `collapsed` | Aktif berdasar route |

### Data

| Komponen | Props utama | Catatan |
|---|---|---|
| `DataTable<T>` | `columns`, `rows`, `loading`, `error`, `pagination`, `selectable`, `rowKey` | Slot `toolbar`, `empty`, `row-actions`; server-side |
| `PaginationBar` | `page`, `lastPage`, `total` | Emit `update:page` |
| `FilterBar` | `filters`, `modelValue` | Sinkron ke query URL |
| `SearchInput` | `modelValue`, `placeholder` | Debounce 300ms |
| `EmptyState` | `title`, `description`, `icon` | Slot `action` |
| `ErrorState` | `message`, `retry` | Emit `retry` |
| `LoadingSkeleton` | `rows`, `variant` | — |
| `StatCard` | `label`, `value`, `hint`, `trend` | Angka tabular |

### Form

| Komponen | Props utama | Catatan |
|---|---|---|
| `FormRenderer` | `schema`, `modelValue`, `errors`, `disabled`, `readonly` | Render section + field |
| `FieldRenderer` | `field`, `modelValue`, `error`, `disabled` | Memilih komponen sesuai `type` |
| `FieldGroup` | `label`, `help`, `error`, `required` | Aksesibilitas |
| `FileDropzone` | `modelValue`, `accept`, `maxSizeMb`, `maxFiles`, `progress` | Emit `upload`, `remove` |
| `DocumentList` | `documents`, `editable` | Status, ukuran, aksi |
| `FormErrorSummary` | `errors` | Ringkasan error saat submit |

Peta tipe field:

| Schema type | Komponen |
|---|---|
| text | `Input` |
| textarea | `Textarea` |
| number | `Input type=number` + `NumberField` |
| date | `DatePicker` |
| select | `Select` |
| radio | `RadioGroup` |
| checkbox | `Checkbox` |
| file | `FileDropzone` |
| currency | `Input` + format Rupiah |

### Status dan seleksi

| Komponen | Props utama |
|---|---|
| `StatusBadge` | `status`, `size` |
| `StatusTimeline` | `items`, `compact` |
| `StageStepper` | `stages`, `current` |
| `DecisionBadge` | `decision` |

### AI

| Komponen | Props utama | Catatan |
|---|---|---|
| `AiScreeningPanel` | `screening`, `criteria`, `readonly` | Emit `review` |
| `CriterionScore` | `label`, `score`, `weight`, `confidence`, `reason`, `evidence` | Bukti bisa dilipat |
| `ConfidenceBadge` | `value` | Label teks, bukan warna saja |
| `ScoreGauge` | `value`, `max`, `label` | — |
| `FlagList` | `flags` | Severity + pesan |
| `ReviewActions` | `disabled` | Slot alasan override |

### Dokumen

| Komponen | Props utama |
|---|---|
| `DocumentViewer` | `url`, `mime`, `filename`, `page` |
| `DocumentPreviewCard` | `document`, `selected` |

### Feedback

| Komponen | Props utama |
|---|---|
| `ConfirmDialog` | `title`, `description`, `confirmLabel`, `variant` |
| `InlineAlert` | `variant`, `title`, `description` |
| `Toast` | memakai `sonner` |

### Umum

`CopyButton`, `DateDisplay`, `CurrencyDisplay`, `VacancyCard`, `AnnouncementCard`, `StatusDot`.

### 4.1 Skeleton wajib

Skeleton bukan opsional. Setiap komponen yang mengambil data async wajib menampilkan placeholder yang menyerupai konten akhir, sehingga tidak ada layar kosong dan tidak ada layout shift.

Aturan:

- Gunakan `Skeleton` dari shadcn-vue; jangan membuat `div animate-pulse` sendiri.
- Tampilkan setelah 150–200ms; jika data lebih cepat, jangan tampilkan agar tidak berkedip.
- Bentuk dan ukuran mengikuti konten akhir: tinggi baris, lebar kolom, jumlah kartu.
- Skeleton tidak fokusabel dan tidak bisa diklik.
- Bungkus area dengan `aria-busy="true"`, `role="status"`, dan teks `sr-only` "Memuat data…".
- Hormati `prefers-reduced-motion` (matikan animasi pulse).
- Initial load → skeleton. Refetch di background → indikator halus; jangan ganti konten yang sudah tampil dengan skeleton.
- Aksi (submit/hapus/approve) → pending state pada tombol, bukan skeleton.
- Form yang sedang diisi → jangan skeleton; gunakan disabled/readonly bila perlu.
- Sediakan varian mobile dan desktop.

Pemetaan skeleton:

| Komponen/halaman | Bentuk skeleton |
|---|---|
| `DataTable` | 5–10 baris, jumlah kolom sama, lebar proporsional; header tetap terlihat |
| `StatCard` | blok label + blok angka + blok hint |
| `VacancyCard` | judul, 2 baris meta, 1 baris tombol |
| `StatusTimeline` | 3–5 item, masing-masing dot + 2 baris |
| `AiScreeningPanel` | header skor + 3–5 baris kriteria + area bukti |
| `DocumentViewer` | kotak rasio halaman + toolbar |
| `FormRenderer` (schema loading) | section title + 3–5 field skeleton |
| Detail lamaran | header + tab + panel konten |
| Dashboard | grid StatCard + grafik + tabel |
| `FilterBar` | 2–3 kontrol dengan lebar tetap |

### 4.2 Responsif wajib

Pendekatan **mobile-first**. Semua halaman harus bisa dipakai mulai lebar **360px**.

| Rentang | Perilaku umum |
|---|---|
| 360–639px | Satu kolom, navigasi drawer, tabel berubah jadi kartu |
| 640–1023px | Dua kolom untuk form ringkas, sidebar bisa dilipat |
| ≥ 1024px | Layout penuh, sidebar tetap, tabel data |

Aturan:

- Tidak boleh ada horizontal scroll yang tidak disengaja di 360px. Gunakan `min-w-0`; `overflow-x-auto` hanya pada area tabel yang memang lebar.
- Target sentuh minimal **44×44px**.
- Aksi yang muncul saat hover wajib punya padanan tap atau selalu terlihat di mobile.
- Sidebar admin berubah menjadi `Sheet` di mobile; filter dan aksi tabel juga masuk `Sheet`.
- Dialog menjadi sheet layar penuh di mobile.
- Form: satu kolom di mobile, label di atas input, tombol submit sticky di bawah.
- Tabel daftar lamaran memakai kartu ringkas di mobile. Jika tetap berupa tabel, sediakan scroll horizontal dengan kolom pertama sticky dan indikator yang jelas.
- PDF viewer: fit width, pinch zoom, navigasi halaman, tombol unduh.
- Grafik: label disederhanakan, legend di bawah, tinggi tetap.
- Pagination versi compact.
- Skeleton punya varian mobile (jumlah baris/kolom lebih sedikit).
- Hindari lebar/tinggi fixed; gunakan `min-*`/`max-*`.
- Uji di 360×800, 390×844, 768×1024, 1024×768, dan 1440×900.

Pemetaan komponen:

| Komponen | Mobile | Desktop |
|---|---|---|
| `SidebarNav` | `Sheet` dari tombol menu | Sidebar tetap |
| `FilterBar` | `Sheet` + tombol "Filter" | Inline |
| `DataTable` | Kartu ringkas atau scroll horizontal | Tabel penuh |
| `FormRenderer` | 1 kolom, submit sticky | 1–2 kolom |
| `Dialog` | Sheet layar penuh | Dialog terpusat |
| `DocumentViewer` | Fit width + zoom | Panel samping |
| `StatCard` | Grid 2 kolom | Grid 4 kolom |
| `AiScreeningPanel` | Bertumpuk vertikal | Dua kolom: skor + bukti |
| `StatusTimeline` | Vertikal ringkas | Vertikal dengan catatan |

## 5. Renderer form dinamis

- Schema berasal dari API (`form.schema`), disimpan juga sebagai snapshot.
- `FormRenderer` memetakan `field.type` ke komponen.
- Validasi client memakai Zod yang dibangun dari schema; validasi server tetap sumber kebenaran.
- Conditional logic dievaluasi client untuk UX; server mengevaluasi ulang.
- Field `file` langsung mengunggah ke draft dan menampilkan progres.
- Autosave 800ms setelah perubahan; indikator "Menyimpan…" / "Tersimpan".
- Saat submit, tampilkan ringkasan error + scroll ke field pertama yang salah.
- Mode `readonly` untuk HRD dan lamaran yang sudah submit.

## 6. State dan data

- **Pinia**: profil user, role, preferensi UI. Sesi ada di cookie httpOnly; jangan menyimpan token di localStorage.
- **TanStack Query**: semua data server, cache, refetch, invalidasi.
- **URL**: filter, pencarian, sort, pagination — agar bisa dibagikan dan di-refresh.
- **Form**: state lokal + autosave; jangan simpan draft di Pinia.
- Klien `lib/api.ts` memakai `credentials: 'include'`, mengambil token dari `GET /auth/csrf`, mengirim `X-CSRF-Token` pada request mutasi, menormalkan error, dan menangani `401` dengan membersihkan state auth. Composable `useApi` dapat dibungkus di atasnya saat TanStack Query dipakai.
- Tipe API digenerate dari OpenAPI backend (`openapi-typescript`) saat endpoint bisnis tersedia, bukan ditulis manual.

Query key contoh:

```
['applications', { page, status, search }]
['application', code]
['vacancy', slug]
['ai-screening', id]
```

## 7. Aksesibilitas

- Setiap input punya `label`, `aria-describedby`, dan `aria-invalid`.
- Fokus terlihat jelas (`--ring`), urutan tab logis.
- Dialog memakai focus trap Reka UI.
- Tabel: `caption`, `scope`, `aria-sort`.
- Toast dan error summary memakai `aria-live`.
- Kontras teks minimal 4.5:1.
- Tidak mengandalkan warna saja untuk status.
- Semua aksi bisa dilakukan dengan keyboard.
- `prefers-reduced-motion` dihormati.
- Bahasa halaman `lang="id"`.

## 8. Checklist anti-slop

Sebelum menandai halaman selesai:

- [ ] Tidak ada gradient ungu-biru atau glassmorphism.
- [ ] Satu aksen; status memakai label + warna.
- [ ] Radius ≤ 8px, shadow tipis.
- [ ] Tidak ada hero centered generik di halaman aplikasi.
- [ ] Isi nyata, bukan lorem ipsum.
- [ ] Angka rata kanan/tabular pada tabel skor.
- [ ] Empty state memberi langkah berikutnya.
- [ ] Mobile: tabel berubah jadi kartu atau scroll horizontal yang jelas.
- [ ] Tidak ada horizontal scroll di 360px.
- [ ] Target sentuh minimal 44×44px.
- [ ] Sidebar, filter, dan dialog punya perilaku mobile yang jelas.
- [ ] Skeleton punya varian mobile.
- [ ] Loading, error, dan empty state ada.
- [ ] Loading memakai skeleton yang menyerupai konten akhir (bukan spinner/kosong).
- [ ] Fokus keyboard terlihat.
- [ ] Tidak ada teks yang terpotong di lebar 360px.

## 9. Pengujian

- **Vitest + Vue Test Utils**: sudah terpasang; saat ini menguji schema login/registrasi dan adapter Zod. `FormRenderer`, conditional logic, `DataTable`, `StatusBadge`, dan `AiScreeningPanel` menyusul bersama komponennya.
- **Skeleton**: setiap komponen data diuji pada state loading, tampil sesuai bentuk akhir, dan tidak menyebabkan layout shift.
- **Playwright**: alur pelamar (daftar → lamar → upload → submit → tracking) dan alur HRD (login → filter → review AI → transisi).
- **Responsive**: jalankan E2E pada viewport 360×800 dan 1440×900; pastikan tidak ada overflow horizontal dan aksi utama tetap bisa dijangkau.
- **axe**: cek aksesibilitas halaman utama.
- **Typecheck**: `npm run typecheck` (`vue-tsc -b`).
- **Lint**: `npm run lint` (ESLint 10 flat config + eslint-plugin-vue). Prettier belum dikonfigurasi.

## 10. Performa

- Code splitting per route.
- Lazy load `DocumentViewer` (PDF.js) hanya saat dibuka.
- Gambar via komponen `Image` dengan ukuran eksplisit.
- Hindari render 10.000 baris; gunakan pagination server-side.
- Prefetch halaman detail saat hover (opsional, hanya jika murah).
- Ukur LCP/CLS di halaman publik.
