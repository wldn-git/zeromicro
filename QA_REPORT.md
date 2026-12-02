# Laporan QA Akhir — ZeroMikro

Tanggal Audit: 2 Desember 2026  
Cakupan: Seluruh alur inti aplikasi PWA *offline-first* **ZeroMikro** (Fase 0–9 & Fase 11; Fase 10 *Pengingat WhatsApp* dilewati sesuai arahan pengguna).

---

## 1. Ringkasan Hasil Pengujian

| Kategori Audit | Status | Hasil Terukur |
|---|---|---|
| **TypeScript & Build Produksi (`tsc -b && vite build`)** | LULUS | 0 error TypeScript; manifest & Workbox SW (`dist/sw.js`, 18 precache entries) terbentuk |
| **Unit & Contract Test (`npx vitest run`)** | LULUS | **8 file test, 48 test lulus** (domain WIB, gamifikasi, lencana, advokasi, SyncEngine, SyncQueue 7 skenario, contract test Mock vs Sheets) |
| **Alur E2E Browser (Offline & Online)** | LULUS | Seluruh 5 langkah alur Warga → Offline Upload → Kader → Peta & Peringkat → Koordinator + PDF lulus |
| **Kompresi Foto Klien (`imageCompressor.ts`)** | LULUS | Kompresi `<canvas>` maks sisi `1280px` & target `< 200 KB` (uji `/icons/icon-512.png` menghasilkan `8 KB` JPEG) |
| **Idempotensi & Antrean Offline** | LULUS | UUID klien sekali pakai, transaksi atomik job+foto, upload resumable, `navigator.locks`, backoff+jitter, 409 dianggap sukses, 4xx → `failed` |
| **Otorisasi & Keamanan Server (`apps-script/Code.gs`)** | LULUS | `LockService.getScriptLock()`, token SHA-256, isolasi KK (`warga`), isolasi RT (`kader`), blokir tulis (`koordinator`), batas ukuran foto |

---

## 2. Rincian Uji End-to-End Browser (`http://localhost:4173`)

Pengujian dilakukan pada build produksi (`vite preview`) menggunakan *isolated browser context*:

1. **Beranda Warga (`/`)**:
   - Menampilkan `Keluarga Pak Jawin` (`RT 03 · RW 05`), `120` poin, seri `5 hari`, progres RT `18 dari 25 KK (72%)`, dan status header `Terkirim`.
2. **Mode Offline & Kompresi Foto (`/bukti`)**:
   - Saat simulasi `navigator.onLine = false`, tampil banner `Mode offline · Bukti aksi tetap bisa dikirim dan disimpan di HP.` dan indikator `Offline`.
   - Foto uji diproses oleh kompresor klien menjadi `8 KB` (`< 200 KB`) dengan pratinjau tampil.
   - Saat dikirim offline, muncul status `Tersimpan di HP — Menunggu sinkron`, badge header menampilkan `Menunggu 1`, dan riwayat menampilkan `Menunggu sinkron`.
   - Saat kembali online (`online` event), sinkronisasi berjalan otomatis: badge `Menunggu` hilang, status header kembali `Terkirim`, dan status riwayat berubah menjadi `Menunggu verifikasi`.
3. **Alur Kader RT (`/kader`, `/kader/arisan`, `/kader/sampel`)**:
   - Menyetujui kiriman `Keluarga Pak Jawin` menambahkan `+10 poin` ke buku poin (poin warga naik dari `120` menjadi `130`).
   - Checklist arisan `Zero Galon`: tombol `Beri lencana` nonaktif sebelum 4/4 syarat aktif, lalu aktif setelah seluruh syarat terpenuhi dan status `Zero Galon` berubah menjadi `Diraih`.
   - Pencatatan sampel air got baru (`14` partikel, `Serat`) tersimpan dengan disclaimer *"Hasil indikatif, bukan pengukuran laboratorium."*.
4. **Peta Temuan & Peringkat (`/amati`, `/peringkat`)**:
   - Sampel air got baru muncul di `Peta Temuan (8)` beserta disclaimer wajib.
   - Di `/peringkat`, `RT 03` disorot (`RT kamu`, peringkat `2 dari 5`) dan lencana `Zero Galon` berstatus `Diraih`.
5. **Dasbor Koordinator & PDF (`/koordinator`, `/koordinator/peta`)**:
   - Tampil dalam mode *read-only* tanpa kontrol edit/verifikasi, 4 KPI (`79 / 122 KK`, `84` aksi terverifikasi, `141 buah` plastik tertahan, `8 titik` pengamatan), grafik Recharts tren RT 01–05, 3 rekomendasi advokasi berbasis data, tombol `Buka data mentah di Google Sheets`, dan unduhan PDF `ZeroMikro_Musyawarah_Desa_2026-12-02.pdf` berhasil.

---

## 3. Audit Teknis & Keamanan Backend (`Code.gs`)

- **Concurrency & Idempotensi**: Semua operasi tulis (`submitAction`, `reviewAction`, `submitObservation`, `grantBadge`) dibungkus `LockService.getScriptLock()` (`waitLock(15000)`) dan mengecek `id` sebelum `appendRow`. Penambahan poin di `points_ledger` memeriksa `ref_action_id` agar review ulang tidak menggandakan poin.
- **Kontrol Akses Peran**:
  - `warga`: hanya dapat membaca dan mengirim aksi untuk `household_id` miliknya.
  - `kader`: hanya dapat membaca, memverifikasi, memberi lencana, dan mencatat sampel untuk `rt` miliknya.
  - `koordinator`: diizinkan memanggil endpoint baca via `GET` maupun `POST`, namun diblokir pada seluruh endpoint tulis.
- **Autentikasi**: Token klien dicocokkan terhadap SHA-256 hash (`token_hash`) di tab `users`.
- **Verifikasi Endpoint Live**: Deployment Web App di `VITE_API_URL` sudah diuji via `GET` & `POST` dan mengembalikan respons JSON terstruktur `{ ok, data, error }`.

---

## 4. Perbaikan yang Dilakukan Selama Pengembangan

1. **Sinkronisasi Tanggal WIB (`src/domain/date.ts`)**: Memakai `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })` untuk menghindari pergeseran hari UTC pada pukul 00:00–06:59 WIB.
2. **Aksesibilitas Neumorphism (`src/index.css` & `src/components/neu/`)**: Menghindari teks kuning `#F2B33D` di atas latar `#E3EAE5`; seluruh teks berlatar `#F2B33D` memakai `#1F2D27`, target sentuh minimal `48px × 48px`, `focus-visible` ring, dan dukungan `prefers-reduced-motion`.
3. **Padding Bawah Form Warga (`AmatiPage.tsx`)**: Menambahkan `pb-8` agar tombol submit di bagian bawah form tidak tertutup bottom navigation.
4. **Dukungan Standalone Apps Script (`Code.gs`)**: Menambahkan `getSpreadsheet()` dengan fallback `SPREADSHEET_ID` di Script Properties serta mendukung endpoint baca di `doPost` untuk `SheetsClient`.
5. **Antrean Offline Lanjutan (`src/data/sheets/`)**: Pemisahan tabel Dexie `queue` + `photos` dalam 1 transaksi, upload foto resumable (`uploadedUrl`), penguncian `navigator.locks`, backoff + jitter maks 5 menit, dan pemisahan error 4xx (`failed`) vs sementara (`pending`).

---

## 5. Artefak & Catatan

- Rekaman uji E2E Fase 11 tersedia di conversation artifacts (`recording.mp4`).
- **Langkah opsional berikutnya**:
  - Jika ingin mengaktifkan penyimpanan Google Sheets sungguhan, isi tab `households` & `users` (dengan `hashToken(...)`) pada `ZeroMikro_DB` lalu ubah `VITE_DATA_SOURCE=sheets` dan `VITE_REPO_MODE=sheets` di [.env](file:///f:/Zeromicro/.env).
  - Fase 10 (pengingat WhatsApp `wa.me`) dapat dikerjakan kapan saja jika dibutuhkan nanti.
