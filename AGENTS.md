# AGENTS.md — Aturan Proyek ZeroMikro

Dokumen ini menjadi pedoman wajib bagi seluruh agent dan pengembang selama membangun aplikasi **ZeroMikro**.

## 1. Identitas & Tujuan Proyek

- **Nama Proyek**: ZeroMikro
- **Misi**: PWA *offline-first* untuk gerakan **"Kurangi 1 Plastik, Lindungi Generasi dari Mikroplastik"** di tingkat RT.
- **Alur Inti**: **nudge → aksi → ukur → advokasi**.
- **Bahasa & Nada UX**: Bahasa Indonesia yang sederhana, hangat, jelas, serta ramah bagi warga awam dan lansia.

## 2. Stack Teknis Wajib

- **Frontend**: React + Vite + TypeScript, Tailwind CSS
- **PWA & Offline**: `vite-plugin-pwa` (Workbox), Dexie (IndexedDB + antrean sinkronisasi offline)
- **State & Routing**: Zustand, React Router
- **Visualisasi & Utilitas**: Leaflet (peta temuan), Recharts (grafik tren), `lucide-react` (ikon), `qrcode.react` (QR pasang aplikasi), `jspdf` (ekspor PDF musyawarah)
- **Pengujian**: Vitest (unit test)

## 3. Arsitektur Data & Pola Repository

- **Database Tahap Awal**: Google Sheets (spreadsheet `ZeroMikro_DB`) diakses melalui Google Apps Script Web App sebagai API JSON; file foto disimpan ke folder Google Drive.
- **Kewajiban Pola Repository**: UI, komponen, dan store Zustand **DILARANG** melakukan `fetch` langsung atau memanggil Dexie secara ad-hoc di luar layer repository. Semua akses data harus melalui interface Repository:
  - `HouseholdRepo`
  - `UserRepo`
  - `ActionRepo`
  - `PointsLedgerRepo`
  - `ChallengeRepo`
  - `BadgeRepo`
  - `ObservationRepo`
  - `ConfigRepo`
  - `MediaRepo`
- **Dua Implementasi Awal**:
  - `MockRepo`: menggunakan seed lokal dan penyimpanan Dexie untuk mode demo/MVP (`VITE_REPO_MODE=mock`).
  - `SheetsRepo`: memanggil Apps Script Web App (`VITE_API_URL`) memakai `Content-Type: text/plain;charset=utf-8` berisi payload JSON pada request `POST` untuk menghindari CORS preflight `OPTIONS` yang tidak didukung Google Apps Script Web App.
- **Tujuan Abstraksi**: Memastikan migrasi di masa depan (misalnya menambahkan `SupabaseRepo`) dapat dilakukan tanpa mengubah kode UI.

## 4. Aturan Data & Integritas

- **Append-Only**: Tabel transaksi (`actions`, `points_ledger`, `badges`, `observations`) bersifat *append-only*.
- **Perhitungan Murni**: Poin keluarga, *streak* harian, dan jumlah KK aktif mingguan wajib dihitung oleh fungsi murni di `src/domain/` dari data `points_ledger` dan `actions`, bukan angka yang disimpan/diedit manual.
- **Idempotensi dengan UUID Klien**: Setiap baris/record baru yang dibuat di klien wajib menghasilkan `id` UUID melalui `crypto.randomUUID()` sebelum masuk antrean, sehingga pengiriman ulang (*retry*) tidak pernah menggandakan baris atau poin.
- **Zona Waktu Lokal (WIB)**: Seluruh perhitungan tanggal harian (`YYYY-MM-DD`) dan siklus tantangan mingguan (Senin–Minggu) wajib memakai tanggal lokal WIB (`Asia/Jakarta`) melalui helper di `src/domain/date.ts`. **Dilarang** memakai `new Date().toISOString().slice(0, 10)` langsung karena berbasis UTC dan dapat bergeser hari pada pukul 00:00–06:59 WIB.

## 5. Peran & Hak Akses

| Peran | Target Perangkat | Cakupan Akses & Aturan |
|---|---|---|
| `warga` | Mobile-first | Melihat beranda keluarga/RT sendiri, mengirim bukti aksi & pengamatan mikroplastik, melihat peringkat RT & peta temuan. |
| `kader` | Desktop-first (tetap responsif) | Mengelola verifikasi foto, daftar KK, checklist arisan + pemberian lencana, serta catat sampel air got. **Hanya boleh melihat & memverifikasi data RT miliknya.** |
| `koordinator` | Desktop (mahasiswa, Dinas LH, perangkat desa) | **Read-only** (tanpa fitur edit/hapus/verifikasi). Melihat KPI gabungan, grafik tren RT, peta gabungan, tautan data mentah Google Sheets, dan membuat PDF Ringkasan Musyawarah Desa. |

## 6. Design System Neumorphism & Aksesibilitas Wajib

Semua komponen UI wajib mematuhi token dan aturan berikut (diimplementasikan lengkap pada Fase 2):

- **Prinsip Fisika**: Satu sumber cahaya dari kiri-atas. Elemen timbul (*raised*) memakai bayangan terang di kiri-atas dan bayangan gelap di kanan-bawah. Elemen tertekan (*inset*) memakai arah sebaliknya untuk input, track progress, dan status aktif/ditekan. Warna permukaan menyatu dengan latar sehingga bentuk terbaca lewat bayangan dan kontras.
- **Token Warna & Bayangan**:
  - `--bg: #E3EAE5` (latar halaman & kartu)
  - `--shadow-light: #FFFFFF`
  - `--shadow-dark: #B5C2BA`
  - `--brand: #0F6B53` (hijau tua utama)
  - `--leaf: #5B8552` (hijau daun)
  - `--accent: #F2B33D` (kuning aksen)
  - `--text: #1F2D27` (teks utama kontras tinggi)
  - `--text-muted: #4F6158` (teks sekunder)
  - **Raised**: `box-shadow: 8px 8px 16px var(--shadow-dark), -8px -8px 16px var(--shadow-light)`
  - **Raised-sm**: `box-shadow: 4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)`
  - **Inset**: `box-shadow: inset 6px 6px 12px var(--shadow-dark), inset -6px -6px 12px var(--shadow-light)`
  - **Radius & Transisi**: Sudut membulat `16px–24px`, transisi `150ms` antara *raised* dan *inset* saat ditekan.
- **Syarat Aksesibilitas Wajib (untuk ibu-ibu & lansia)**:
  1. Rasio kontras teks dan ikon penting minimal **4.5:1** terhadap latar. **Dilarang** menaruh teks berwarna `#F2B33D` di atas latar `#E3EAE5`; gunakan teks `#1F2D27` di atas latar `#F2B33D` atau teks putih di atas `#0F6B53`.
  2. **Jangan mengandalkan bayangan saja** untuk menandai status: item aktif/terpilih (tab, sidebar, toggle, day dot) harus memiliki perubahan warna, border, atau ikon yang jelas selain `inset`.
  3. Tombol aksi utama (mis. *"Kirim bukti hari ini"*, *"Kirim Bukti"*) selalu memakai warna solid `--brand` (`#0F6B53`) dengan teks putih dan tetap ber-shadow.
  4. Focus ring navigasi keyboard selalu terlihat jelas (`outline: 2px solid var(--brand)`).
  5. Ukuran target sentuh minimal **`48px × 48px`** untuk semua tombol, tautan navigasi, dan kontrol interaktif.
  6. Hormati preferensi pengguna `@media (prefers-reduced-motion: reduce)` untuk seluruh animasi dan transisi.

## 7. Prinsip Offline-First, Privasi & Citizen Science

- **Offline-First**: Penulisan aksi dan pengamatan disimpan ke antrean lokal Dexie (`pending | synced | failed`) beserta foto lokal, lalu disinkronkan di latar belakang saat koneksi tersedia dengan *exponential backoff*.
- **Kompresi Foto**: Semua foto wajib dikompres di klien menggunakan `<canvas>` sebelum disimpan/dikirim (sisi terpanjang maks `1280px`, target ukuran file `< 200 KB`).
- **Minimasi Data Pribadi**: Jangan meminta atau menyimpan NIK, nomor KK resmi, alamat detail rumah tangga, atau data sensitif lain yang tidak diperlukan.
- **Disclaimer Wajib**: Setiap tampilan data, kartu detail, peta temuan, maupun ekspor PDF pengamatan mikroplastik wajib menampilkan label jelas: **"Hasil indikatif, bukan pengukuran laboratorium"**.

## 8. Alur Kerja Pengembangan Per Fase

- **Strategi Eksekusi**: Jalur **MVP Cepat** (`Fase 0 → Fase 1 → Fase 2 → Fase 3 → Fase 5 → Fase 6`) menggunakan `MockRepo` terlebih dahulu, dikerjakan **per fase** dengan review pengguna sebelum berpindah ke fase berikutnya. Setelah MVP stabil, dilanjutkan ke `Fase 4` (Apps Script) dan `Fase 7 → Fase 11`.
- **Verifikasi**:
  - Fase logika/data wajib disertai `npx vitest run` dan `npm run build` tanpa error.
  - Fase UI wajib diuji melalui **browser agent**, termasuk audit Lighthouse sesuai cakupan fase, serta melampirkan screenshot bukti verifikasi.
- **Pembaruan Plan**: Setiap selesai satu fase, perbarui checklist status dan catatan ringkas di [IMPLEMENTATION_PLAN.md](file:///f:/Zeromicro/IMPLEMENTATION_PLAN.md).
- **Kebersihan Sumber**: Jangan mengubah atau menghapus `ZeroMikro_Antigravity_Prompts.md` dan `zero mikro.pdf`.
