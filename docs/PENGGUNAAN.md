# Panduan Penggunaan Aplikasi

Panduan ini menjelaskan cara memakai aplikasi penerimaan pegawai sesuai peran: **pelamar**, **HRD**, **admin**, **pewawancara**, dan **pimpinan**.

- Alamat aplikasi: `https://recruitment.rsmdsr.com/`
- Bahasa antarmuka: Indonesia
- Tampilan responsif: dapat dipakai di ponsel (mulai 360px), tablet, dan desktop

> Dokumen ini tidak memuat password atau kredensial. Akun staf dibuat oleh admin melalui menu **Pengaturan** atau oleh seed deployment melalui environment server.

---

## 1. Peran dan halaman utama

| Peran | Halaman setelah masuk | Fokus pekerjaan |
|---|---|---|
| Pelamar | `/akun` | Melamar, melengkapi formulir, mengunggah berkas, memantau status, sanggah |
| HRD | `/admin` | Master data, formulir, lowongan, lamaran, wawancara, pengumuman, sanggah, laporan |
| Admin | `/admin` | Semua fitur HRD + pengguna, pengaturan, ganti password pengguna |
| Pewawancara | `/admin/wawancara` | Melihat wawancara yang ditugaskan dan mengisi penilaian |
| Pimpinan | `/admin` | Melihat dasbor dan laporan (read-only) |

Halaman publik yang bisa dibuka tanpa login: beranda (`/`), lowongan (`/lowongan`), detail lowongan (`/lowongan/:slug`), pengumuman (`/pengumuman`), dan lacak lamaran (`/lacak`).

### Alur penggunaan aplikasi

Gambar: [PNG](images/alur-penggunaan.png) · [SVG](images/alur-penggunaan.svg)

```mermaid
flowchart TB
  subgraph Pelamar["Pelamar"]
    P1["1. Daftar atau masuk"] --> P2["2. Pilih lowongan"]
    P2 --> P3["3. Isi formulir & unggah berkas<br/>maks. 1 MB per berkas"]
    P3 --> P4["4. Kirim lamaran"]
    P4 --> P5["5. Pantau status / lacak"]
    P5 --> P6["6. Cetak kartu peserta<br/>setelah lolos verifikasi berkas"]
    P6 --> P7["7. Ajukan sanggah<br/>maks. 7 hari setelah keputusan"]
  end

  subgraph HRD["HRD / Admin"]
    H1["1. Lengkapi master data"] --> H2["2. Susun & terbitkan formulir"]
    H2 --> H3["3. Buat & terbitkan lowongan"]
    H3 --> H4["4. Verifikasi berkas & transisi tahap"]
    H4 --> H5["5. Jadwalkan wawancara & input skor"]
    H5 --> H6["6. Terbitkan pengumuman"]
    H6 --> H7["7. Putuskan sanggah"]
    H7 --> H8["8. Pantau laporan & unduh CSV"]
  end

  subgraph Admin["Khusus Admin"]
    A1["Kelola pengguna & pengaturan"] --> A2["Ganti password pengguna<br/>(sesi pengguna dicabut)"]
  end

  P4 -.->|"lamaran masuk"| H4
  H6 -.->|"hasil seleksi"| P6
  H7 -.->|"keputusan sanggah"| P7
```

---

## 2. Masuk, daftar, dan keamanan akun

### 2.1 Masuk

1. Buka `/masuk`.
2. Isi **email** dan **kata sandi**.
3. Jika akun mengaktifkan 2FA, masukkan **kode 6 digit** dari aplikasi autentikator.
4. Setelah berhasil, pelamar diarahkan ke `/akun`; staf diarahkan ke `/admin`.

Kesalahan login:

- Setelah **5 percobaan gagal** untuk email dan alamat IP yang sama dalam 5 menit, login berikutnya ditolak sementara.
- Pesan akan menyebutkan perkiraan waktu tunggu (mis. “Coba lagi dalam 5 menit”).
- Login yang berhasil tidak dihitung sebagai percobaan gagal.

### 2.2 Daftar akun pelamar

1. Buka `/daftar`.
2. Isi nama lengkap, email, nomor telepon (opsional), kata sandi, dan ulangi kata sandi.
3. Centang persetujuan privasi.
4. Kata sandi minimal 10 karakter, mengandung huruf dan angka.
5. Setelah mendaftar, pelamar langsung masuk dan dapat mulai melamar.

Belum ada fitur reset password mandiri atau verifikasi email di antarmuka saat ini. Jika pelamar lupa password, admin dapat mengganti password melalui dasbor admin.

### 2.3 Keluar

Gunakan tombol keluar di sidebar admin atau halaman akun pelamar. Sesi akan dicabut.

---

## 3. Panduan pelamar

### 3.1 Melihat lowongan

1. Buka `/lowongan` atau menu lowongan di beranda.
2. Pilih lowongan untuk melihat detail: jabatan, unit kerja, jenis kepegawaian, kuota, lokasi, kualifikasi pendidikan, periode pendaftaran, dan deskripsi.
3. Lowongan yang tampil publik hanya yang berstatus **Dibuka** dan belum melewati tanggal tutup.

### 3.2 Mulai lamaran

1. Pada detail lowongan, klik **Mulai lamaran**.
   - Jika belum login, tombol akan mengarahkan ke pendaftaran akun terlebih dahulu.
   - Akun staf tidak dapat melamar; gunakan akun pelamar.
2. Sistem membuat lamaran berstatus **Draft** dengan kode unik `APP-{tahun}-{6 karakter}`.
3. Satu pelamar hanya boleh memiliki satu lamaran aktif untuk lowongan yang sama.

### 3.3 Mengisi formulir

1. Formulir dirender otomatis sesuai lowongan dan versi formulir yang dipilih HRD. Field dapat berupa teks, angka, uang, email, telepon, URL, tanggal, pilihan, checkbox, dan unggah berkas.
2. Isi field wajib. Jika ada field berkas, unggah berkas yang sesuai.
3. Klik **Simpan draft** untuk menyimpan jawaban tanpa mengirim lamaran. Draft dapat dilanjutkan kapan saja dari halaman **Akun saya**.
4. Ketentuan berkas:
   - Ukuran maksimal **1 MB per berkas**.
   - Jenis berkas mengikuti jenis dokumen (umumnya PDF, JPG, atau PNG) dan dideteksi oleh server.
   - Berkas disimpan privat; hanya dapat diakses oleh pelamar yang bersangkutan dan staf berwenang melalui tautan sementara.
5. Setelah selesai, klik **Kirim lamaran**.

### 3.4 Setelah lamaran dikirim

- Server memvalidasi semua field wajib dan berkas yang diwajibkan. Jika belum lengkap, muncul daftar kesalahan; perbaiki lalu kirim ulang.
- Setelah berhasil, status berubah menjadi **Terkirim** dan jawaban tidak dapat diubah lagi.
- Sistem menetapkan **nomor peserta** berupa angka dari komponen kode formasi. Nomor peserta sama untuk pelamar dalam satu formasi; kode lamaran tetap menjadi pembeda.
- Lamaran berstatus **Draft** dapat dihapus. Lamaran yang sudah dikirim tidak dapat dihapus; pelamar dapat memakai aksi **Tarik lamaran** sebelum keputusan final.

### 3.5 Memantau status

Ada dua cara:

1. **Setelah login**: buka `/akun`, lalu pilih **Detail** pada lamaran. Halaman detail menampilkan status, jawaban, berkas, dan linimasa.
2. **Tanpa login**: buka `/lacak`, masukkan kode lamaran dan email. Jika tidak cocok, aplikasi menampilkan pesan umum bahwa data tidak ditemukan.

Arti status lamaran:

| Status di layar | Arti |
|---|---|
| Draft | Masih diisi pelamar dan belum dikirim |
| Terkirim | Lamaran sudah masuk antrean verifikasi |
| Verifikasi berkas | HRD sedang memeriksa kelengkapan berkas |
| Peninjauan HRD | Lamaran lolos verifikasi berkas dan ditinjau HRD |
| Wawancara | Pelamar masuk tahap wawancara |
| Pengumuman | Menunggu/berada pada tahap pengumuman hasil |
| Diterima | Hasil akhir: diterima |
| Tidak diterima | Hasil akhir: ditolak |
| Cadangan | Hasil akhir: cadangan |
| Ditarik | Lamaran ditarik pelamar sebelum keputusan final |

### 3.6 Kartu Tanda Peserta

- Tombol **Kartu Tanda Peserta** muncul di detail lamaran setelah lamaran **lolos verifikasi berkas**, yaitu berstatus **Peninjauan HRD** atau tahap setelahnya.
- Sebelum itu tombol tidak ditampilkan.
- Kartu berisi data peserta, lowongan, nomor peserta, kode lamaran, dan QR; dapat dicetak/disimpan sebagai PDF.

### 3.7 Mengajukan sanggah

1. Buka detail lamaran setelah status akhir (**Diterima**, **Tidak diterima**, atau **Cadangan**).
2. Isi **Alasan sanggah** (minimal 10 karakter) pada bagian **Sanggah hasil seleksi**, lalu klik **Ajukan sanggah**.
3. Sanggah hanya bisa diajukan dalam masa **7 hari** sejak tanggal pengumuman lowongan atau tanggal keputusan.
4. Satu lamaran hanya boleh memiliki satu sanggah yang sedang diproses.
5. Hasil keputusan sanggah (diterima/ditolak) beserta catatan akan tampil di halaman detail lamaran.

---

## 4. Panduan HRD

### 4.1 Menyiapkan master data

Masuk ke menu **Master Data**. Jenis data yang dikelola:

1. **Unit kerja** — kode dan nama unit; dapat memiliki unit induk.
2. **Jabatan** — kode jabatan, **kode jabatan 3 digit** (wajib 3 digit angka, dipakai di kode formasi), nama, dan unit kerja.
3. **Jenis kepegawaian** — kode (dipakai di data lowongan), nama, urutan tampil (mis. Tetap, Kontrak, Harian Lepas, Magang).
4. **Jenjang pendidikan** — kode jenjang (mis. `S1`, dipakai pada kode formasi), nama, urutan tampil, dan **kode angka nomor peserta** (1–3 digit).
   - Kode angka boleh sama untuk beberapa jenjang, misalnya `1` untuk SMA dan D1, `2` untuk D2 dan D3.
   - Kosongkan kode angka untuk memakai digit dari kode jenjang; sistem memakai `sortOrder` sebagai cadangan.
5. **Kode RSUD & nomor urut** — awalan kode formasi dan nomor urut berikutnya untuk lowongan baru.
   - Contoh kode formasi: `RSUD-101-S1-001`.
   - Gunakan angka pada kode RSUD (mis. `1`) agar digit tersebut ikut masuk nomor peserta.

Data master yang masih dipakai lowongan/jabatan tidak dapat dihapus.

### 4.2 Membuat formulir lamaran

Masuk ke menu **Formulir**.

1. Buat template baru (nama dan deskripsi).
2. Buat versi draft baru atau klik **Versi baru**.
3. Isi **Judul bagian** dan tambahkan field. Untuk setiap field tentukan:
   - key field (unik, tanpa spasi),
   - label,
   - tipe field (teks singkat, teks panjang, angka, uang, email, telepon, URL, tanggal, tanggal-waktu, dropdown, radio, pilih ganda, checkbox, atau unggah berkas),
   - wajib/tidak,
   - opsi jawaban untuk field pilihan (minimal dua opsi),
   - jenis dokumen untuk field unggah berkas.
4. Ubah urutan field dengan seret gagang di kiri field; urutan atas ke bawah adalah urutan tampil ke pelamar.
5. Klik simpan untuk menyimpan draft.
6. Setelah siap, klik **Terbitkan**. Versi yang sudah terbit **tidak dapat diubah**; jika perlu perubahan, buat versi baru.
7. Draft versi dapat dihapus selama belum dipakai.

### 4.3 Membuat dan menerbitkan lowongan

Masuk ke menu **Lowongan**.

1. Klik **Tambah lowongan baru**.
2. Isi judul, jabatan, formulir lamaran (wajib pilih versi yang sudah terbit), jenis kepegawaian, kuota, kualifikasi pendidikan, lokasi, periode buka/tutup, dan deskripsi.
3. Kode lowongan, slug, dan kode formasi dibuat otomatis.
4. Simpan sebagai draft. Lowongan berstatus **Draft** masih dapat diubah.
5. Klik **Terbitkan** untuk mengubah status menjadi **Dibuka** (publik dapat melihat).
   - Lowongan belum bisa diterbitkan bila belum memakai formulir yang sudah terbit.
   - Tanggal tutup harus setelah tanggal buka.
6. Aksi lanjutan: **Tutup pendaftaran** (`Ditutup`) dan **Arsipkan** (`Diarsipkan`).
7. Tab **Arsip** menampilkan lowongan terarsip.
8. Hapus lowongan permanen hanya tersedia untuk kondisi yang diizinkan. **Perhatian:** menghapus lowongan yang sudah terarsip dan memiliki lamaran akan menghapus seluruh lamaran, berkas, dan data terkait secara permanen.

### 4.4 Menangani lamaran

Masuk ke menu **Lamaran**.

**Melihat dan memfilter**

- Filter berdasarkan status dan lowongan, cari berdasarkan kode/nama/email, urutkan kolom, dan gunakan pagination.
- Klik baris lamaran untuk membuka panel detail di sisi kanan: data pelamar, jawaban per bagian, daftar berkas, dan linimasa status.

**Verifikasi berkas**

1. Pada panel detail, klik berkas untuk melihat pratinjau/tautan akses.
2. Gunakan tombol **Verifikasi** atau **Tolak**, lalu isi catatan bila perlu, dan simpan keputusan.
3. Status berkas menjadi `VERIFIED` atau `REJECTED` dan tercatat siapa/kerjanya.

**Mengubah tahap**

- Tombol aksi pada baris lamaran menampilkan status tujuan yang diizinkan sesuai aturan transisi:

| Status saat ini | Status tujuan yang diizinkan |
|---|---|
| Terkirim (`SUBMITTED`) | Verifikasi berkas (`ADMINISTRATION`) |
| Verifikasi berkas (`ADMINISTRATION`) | Peninjauan HRD (`HR_REVIEW`) |
| Peninjauan HRD (`HR_REVIEW`) | Wawancara (`INTERVIEW`), Tidak diterima (`REJECTED`), Cadangan (`RESERVE`) |
| Wawancara (`INTERVIEW`) | Pengumuman (`ANNOUNCEMENT`), Tidak diterima, Cadangan |
| Pengumuman (`ANNOUNCEMENT`) | Diterima (`ACCEPTED`), Tidak diterima, Cadangan |

- Lompatan status di luar tabel ditolak oleh server.
- Setiap perubahan tercatat di linimasa beserta aktor dan waktunya.

**Mencetak dokumen**

- **Preview PDF** menampilkan ringkasan lamaran pelamar.
- **Kartu Tanda Peserta** tampil bila status sudah `HR_REVIEW` atau setelahnya.
- Tombol hapus lamaran bersifat permanen; gunakan dengan hati-hati.

### 4.5 Wawancara

Masuk ke menu **Wawancara**.

1. Klik **Jadwalkan wawancara**.
2. Pilih lamaran yang berstatus **Peninjauan HRD** atau **Wawancara**.
3. Isi tanggal/waktu, durasi, mode **Daring** (wajib tautan meeting) atau **Luring** (wajib lokasi), dan pilih panelis dari daftar staf.
4. Setelah tersimpan, wawancara berstatus **Terjadwal**.
5. Buka detail wawancara untuk:
   - melihat panelis dan jadwal,
   - mengubah jadwal selama masih `SCHEDULED`,
   - menandai **Selesai** atau **Batalkan**.
6. Panelis mengisi **Skor total (0–100)**, **Rekomendasi**, dan **Catatan**, lalu klik **Simpan penilaian**. Menyimpan ulang menimpa skor panelis tersebut.
7. Halaman detail menampilkan rekap skor dan rata-rata.

### 4.6 Pengumuman

Masuk ke menu **Pengumuman**.

1. Klik **Tambah pengumuman**.
2. Pilih lowongan, jenis (`Undangan`, `Hasil`, atau `Umum`), judul, dan isi; simpan sebagai draft.
3. Klik **Terbitkan** agar tampil di halaman publik `/pengumuman`. Pengumuman terbit tidak dapat diubah sebelum ditarik.
4. Klik **Tarik** untuk menyembunyikan kembali; setelah ditarik boleh diubah atau dihapus bila masih draft.
5. Pengumuman draft dapat dihapus permanen.

### 4.7 Sanggah

Masuk ke menu **Sanggah**.

1. Gunakan filter status (`Diajukan`, `Ditinjau`, `Diterima`, `Ditolak`).
2. Baca alasan sanggah dan data lamaran terkait.
3. Isi **Catatan keputusan**, lalu klik **Terima** atau **Tolak**.
4. Sanggah yang sudah diputuskan terkunci dan tidak dapat diputuskan ulang.

### 4.8 Laporan

Masuk ke menu **Laporan**.

- **Ringkasan**: jumlah lowongan terpublikasi, lamaran terkirim, berkas menunggu/terverifikasi, sanggah menunggu.
- **Funnel tahapan**: jumlah dan persentase lamaran pada setiap status.
- **Rekap per lowongan**: pilih lowongan untuk melihat funnel, wawancara selesai, rata-rata skor wawancara, jumlah sanggah, dan ringkasan diterima/ditolak/cadangan.
- **Ekspor data**: pilih jenis **Data lamaran** atau **Rekap lowongan**, opsional filter lowongan/status, lalu klik **Buat ekspor**. Setelah selesai, klik **Unduh CSV** pada daftar **Ekspor terakhir**.

---

## 5. Panduan admin

Admin memiliki seluruh akses HRD ditambah fitur berikut.

### 5.1 Mengelola pengguna

Masuk ke menu **Pengaturan**, bagian **Pengguna dan peran**.

- Tab **Pengguna staff**: daftar akun staf.
- Tab **Pelamar**: daftar akun pelamar (dibuat sendiri melalui pendaftaran; tidak dapat dibuat dari sini).
- Klik **Tambah pengguna** untuk membuat akun staf: nama, email, kata sandi, dan peran (`Administrator`, `HRD`, `Pewawancara`, `Pimpinan`).
- Tombol **Nonaktifkan** / **Aktifkan** mengubah status akun. Akun nonaktif tidak dapat login.

### 5.2 Mengubah identitas dan kebijakan

Pada menu **Pengaturan**:

- Nama situs
- Nama instansi
- Versi persetujuan privasi
- Retensi dokumen (tahun)

Klik **Simpan pengaturan**. Perubahan berlaku untuk seluruh aplikasi.

### 5.3 Ganti password pengguna

Khusus admin, tersedia di bagian bawah **Dasbor**:

1. Pilih pengguna staff.
2. Isi kata sandi baru dan konfirmasi; gunakan ikon mata untuk menampilkan/menyembunyikan.
3. Klik **Ganti password**.
4. Password minimal 10 karakter, mengandung huruf dan angka.
5. Sesi pengguna tersebut dicabut otomatis (kecuali sesi admin yang sedang dipakai).

### 5.4 Browsing database (operasional)

Untuk kebutuhan teknis di LAN, database dapat dilihat lewat Adminer di `http://192.168.10.10:8081`. Jangan membuka Adminer ke internet dan jangan membagikan kredensial database.

---

## 6. Panduan pewawancara

1. Login dengan akun peran **Pewawancara**.
2. Buka menu **Wawancara**. Daftar hanya menampilkan wawancara untuk lamaran yang ditugaskan kepada Anda.
3. Buka detail wawancara untuk melihat jadwal, mode, lokasi/tautan, dan panelis.
4. Pada bagian **Penilaian saya**, isi:
   - **Skor total (0–100)**
   - **Rekomendasi** (mis. Lanjut / Tidak lanjut)
   - **Catatan**
5. Klik **Simpan penilaian**. Menyimpan ulang akan menimpa penilaian Anda sebelumnya.
6. Pewawancara tidak dapat menjadwalkan, membatalkan, atau mengubah status wawancara.

---

## 7. Panduan pimpinan

1. Login dengan akun peran **Pimpinan**.
2. Anda dapat melihat **Dasbor**, **Lowongan**, **Lamaran**, **Wawancara**, **Pengumuman**, **Sanggah**, dan **Laporan** dalam mode baca.
3. Perubahan data (transisi status, verifikasi berkas, jadwal wawancara, pengumuman, keputusan sanggah, pembuatan ekspor) hanya dapat dilakukan admin/HRD.

---

## 8. Pertanyaan umum dan penanganan masalah

| Gejala | Penyebab dan solusi |
|---|---|
| “Terlalu banyak percobaan masuk yang gagal” | Batas 5 login gagal per email+IP dalam 5 menit. Tunggu sesuai pesan, lalu coba lagi. |
| Berkas gagal diunggah | Pastikan ukuran ≤ 1 MB, format sesuai jenis dokumen (PDF/JPG/PNG), dan lamaran masih berstatus Draft. |
| Tombol kirim lamaran gagal | Periksa daftar error: field wajib belum diisi atau berkas wajib belum diunggah. |
| Tombol Kartu Tanda Peserta tidak muncul | Kartu baru tersedia setelah lamaran berstatus **Peninjauan HRD** atau tahap setelahnya. |
| Formulir tidak bisa diubah | Versi formulir sudah diterbitkan (immutable). Buat versi baru di menu **Formulir**. |
| Lowongan tidak bisa diterbitkan | Pastikan sudah memilih formulir versi terbit dan tanggal tutup setelah tanggal buka. |
| Lamaran tidak bisa dihapus | Hanya lamaran Draft yang dapat dihapus. Untuk lamaran terkirim, gunakan **Tarik lamaran** sebelum keputusan final. |
| Status tidak bisa dilompati | Ikuti urutan tahap yang tersedia; lompatan status ditolak server. |
| Sanggah ditolak sistem | Pastikan lamaran sudah memiliki keputusan final, masih dalam 7 hari, dan belum ada sanggah aktif lain. |
| Lupa password | Belum ada reset mandiri; minta admin mengganti password melalui Dasbor admin. |
| Domain lain menampilkan aplikasi rekrutmen | Pastikan domain tersebut punya vhost terpisah di aaPanel (redirect/aplikasi lain), bukan memakai site default yang meneruskan ke `127.0.0.1:8080`. |
