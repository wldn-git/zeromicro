# Implementation Plan — ZeroMikro

Blueprint implementasi aplikasi PWA *offline-first* **ZeroMikro** (*"Kurangi 1 Plastik, Lindungi Generasi dari Mikroplastik"* — alur **nudge → aksi → ukur → advokasi**).
Disusun berdasarkan [ZeroMikro_Antigravity_Prompts.md](file:///f:/Zeromicro/ZeroMikro_Antigravity_Prompts.md) dan referensi visual pada [zero mikro.pdf](file:///f:/Zeromicro/zero%20mikro.pdf) (Slide 07–15).

---

## 1. Strategi & Status Pengerjaan (Per Fase — MVP Dahulu)

### Jalur MVP Cepat (`MockRepo`)
- [x] **Fase 0**: Aturan proyek (`AGENTS.md`), `IMPLEMENTATION_PLAN.md`, `.gitignore`, dan inisialisasi Git
- [x] **Fase 1**: Scaffold Vite + React + TS + Tailwind + PWA (manifest & Workbox) + Bottom Nav Warga & Sidebar Kader/Koordinator + halaman **Pasang Aplikasi** (`/pasang` dengan QR code & tombol install) *(Lulus build `tsc -b && vite build`, preview browser agent untuk Warga/Kader/Koordinator/`/pasang`, serta `manifest.webmanifest` & Workbox; catatan: `take_screenshot`/`evaluate_script` tidak tersedia di MCP browser agent sesi ini)*
- [x] **Fase 2**: Design System Neumorphism (tokens CSS + Tailwind + 8 komponen `Neu*` + standar aksesibilitas 4.5:1 / 48px / focus ring / `prefers-reduced-motion`) + halaman `/design-system` *(Lulus `npm run build` & uji interaksi/ARIA di `/design-system` lewat browser agent)*
- [x] **Fase 3**: Data Layer (`src/domain/` + Repository interfaces + `MockRepo` seed + `SheetsRepo` + Dexie `SyncEngine` idempoten + unit test Vitest) *(Lulus `npx vitest run` 3 file / 12 test & `npm run build`)*
- [x] **Fase 5**: Dashboard Warga (Beranda Warga + halaman Kirim Bukti + kompresi foto klien + antrean offline + micro-animation) *(Lulus `npx vitest run` 12/12, `npm run build`, dan verifikasi alur penuh di browser agent)*
- [x] **Fase 6**: Dashboard Kader RT (Antrean Verifikasi Foto, Daftar KK, Checklist Arisan + Beri Lencana, Form Sampel Air Got Bulanan, isolasi hak akses RT) *(Lulus `npx vitest run` 12/12, `npm run build`, dan verifikasi 4 modul penuh di browser agent)*

### Jalur Pasca-MVP (Lanjutan Per Fase)
- [x] **Fase 4**: Backend Google Apps Script (`apps-script/Code.gs` + `DEPLOY.md`) & verifikasi kontrak `SheetsRepo` *(Lulus `npx vitest run` 4 file / 15 test & `npm run build`)*
- [x] **Fase 7**: Citizen Science ("Amati") + Peta Temuan Leaflet dalam kartu inset + cache tile peta offline + disclaimer wajib *(Lulus `npx vitest run` 43/43, `npm run build`, dan verifikasi Peta Temuan + filter + input PM2.5 di browser agent)*
- [x] **Fase 8**: Gamifikasi Penuh (aturan poin per aksi, bonus streak 3/7/14 hari, bonus target RT 70%, Peringkat RT, katalog lencana, unit test Vitest lengkap) *(Lulus `npx vitest run` 7 file / 45 test, `npm run build`, dan verifikasi `/peringkat` di browser agent)*
- [x] **Fase 9**: Dasbor Koordinator *read-only* + grafik tren mingguan Recharts + peta gabungan + ekspor PDF 1–2 halaman Ringkasan Musyawarah Desa + tautan Google Sheets *(Lulus `npx vitest run` 8 file / 48 test, `npm run build`, dan verifikasi Dasbor + unduh PDF + Peta Gabungan di browser agent)*
- [ ] **Fase 10**: *(Dilewati / ditunda sesuai arahan pengguna)* Pengingat WhatsApp pendamping (`ReminderProvider` interface + implementasi `wa.me` deep link)
- [x] **Fase 11**: QA Akhir menyeluruh (uji E2E offline & online, cek kompresi/idempotensi/otorisasi `Code.gs`, laporan QA di `QA_REPORT.md`) *(Lulus `npx vitest run` 8 file / 48 test, `npm run build`, dan E2E browser agent)*

---

## 2. Acuan Visual & Seed Data (Sinkronisasi `zero mikro.pdf` & Prompt)

Data contoh (*seed*) berikut menjadi acuan konsisten di `MockRepo` maupun antarmuka UI agar tampilan demo sesuai dengan deck rancangan (Slide 07 & Slide 15):

- **Wilayah**: 1 RW (`RW 05`), 5 RT (`RT 01` s.d. `RT 05`).
- **Partisipasi & Peringkat RT Mingguan**:
  1. `RT 02`: **84%**
  2. `RT 03` *(RT pengguna demo)*: **72%** (**18 dari 25 KK aktif minggu ini**) — Target RT: **70% KK aktif tiap minggu**
  3. `RT 05`: **68%**
  4. `RT 01`: **56%**
  5. `RT 04`: **41%**
- **Akun Demo**:
  - **Warga**: *Keluarga Pak Jawin* (`RT 03 · RW 05`), total **120 poin** (dihitung dari `points_ledger`), **seri aksi 5 hari** (Senin–Jumat selesai, Sabtu–Minggu belum).
  - **Kader**: *Kader RT 03* (akses terbatas pada data `RT 03`).
  - **Koordinator**: *Koordinator RW 05* (akses *read-only* lintas RT).
- **Penanda Mode Mock**: Pil status **"Data contoh"** di pojok kanan atas saat `VITE_REPO_MODE=mock`.
- **Tantangan Mingguan**: Judul **"Minggu tanpa plastik sekali pakai"** (Sen–Min pada `NeuDayDot`).
- **4 Pilihan Aksi Warga (Halaman Kirim Bukti)**:
  1. **Bawa tas belanja sendiri** — *Belanja tanpa kantong plastik*
  2. **Bawa tumbler atau botol minum** — *Tanpa gelas atau botol sekali pakai*
  3. **Bawa wadah makan sendiri** — *Tanpa styrofoam atau kemasan plastik*
  4. **Lainnya** — *Kegiatan mengurangi pemakaian plastik sekali pakai*
- **Lencana RT 03**:
  - **Acara Bebas Plastik** (*Diraih arisan RT*)
  - **Zero Galon** (*Belum diraih*)
  - Katalog tambahan Fase 8: **Minggu Tanpa Plastik**, **Pengamat Air Got**, **RT Tangguh 70%**.
- **Data Temuan Citizen Science Seed**:
  - `Air got · RT 01`: 12 partikel terlihat (serat dan fragmen)
  - `Air got · RT 03`: 18 partikel terlihat (dominan serat), lokasi *saluran belakang balai warga*, status *Menunggu verifikasi*
  - `Air got · RT 02`: 7 partikel terlihat (fragmen)
  - `Air hujan · RT 01`: 5 partikel terlihat (serat)
  - `Air hujan · RT 02`: 14 partikel terlihat (serat dan film tipis)
  - `Air hujan · RT 04`: 6 partikel terlihat (fragmen)
  - `Udara (PM2.5) · RT 03`: data contoh udara PM2.5

### Tata Letak Acuan Beranda Warga
- **Mobile (utama untuk Warga)**:
  - Kartu header timbul berwarna hijau brand/gelap lembut atau selaras tema Neumorphism sesuai Fase 2/5: penanda `RT 03 · RW 05`, nama `Keluarga Pak Jawin`, pil `Data contoh`.
  - 2 kartu metrik berdampingan: `Poin keluarga` (**120**) dan `Seri aksi` (**5 hari**, aksen kuning `#F2B33D` dengan teks gelap `#1F2D27` agar kontras > 4.5:1).
  - Kartu `TANTANGAN MINGGU INI`: judul *Minggu tanpa plastik sekali pakai*, 7 `NeuDayDot` (Sen–Min), tombol solid `#0F6B53` bertuliskan **Kirim bukti hari ini**.
  - Kartu progres RT (track `inset`): *"18 dari 25 KK di RT 03 sudah ikut minggu ini"* + subteks *"Target RT: 70% KK aktif tiap minggu"*.
  - Kartu pintasan `Amati mikroplastik` (*Ambil sampel air hujan atau air got*).
  - Bottom Navigation: **Beranda**, **Bukti**, **Amati**, **Peringkat**.
- **Desktop Warga**: 3 kartu KPI sejajar (`Poin keluarga`, `Seri aksi`, `KK aktif di RT 03 minggu ini`) + grid 2 kolom (kiri: Tantangan & Kirim Bukti; kanan: Peringkat RT & Lencana RT 03).

---

## 3. Struktur Folder Target

```text
f:\Zeromicro\
├── AGENTS.md
├── IMPLEMENTATION_PLAN.md
├── .gitignore
├── .env.example
├── apps-script/
│   ├── Code.gs                       # Fase 4
│   └── DEPLOY.md                     # Fase 4
├── public/
│   └── icons/                        # Fase 1: Ikon PWA hijau (192, 512, maskable)
└── src/
    ├── index.css                     # Fase 2: Token Neumorphism & a11y
    ├── domain/                       # Fase 3 & 8: Tipe, tanggal WIB, gamifikasi, lencana, advokasi
    │   ├── types.ts
    │   ├── date.ts
    │   ├── gamification.ts
    │   ├── badges.ts
    │   └── advocacy.ts
    ├── repositories/                 # Fase 3: Abstraksi akses data & sync
    │   ├── interfaces.ts
    │   ├── db.ts
    │   ├── seed.ts
    │   ├── mockRepo.ts
    │   ├── sheetsRepo.ts
    │   ├── syncEngine.ts
    │   └── index.ts
    ├── services/
    │   ├── imageCompressor.ts        # Fase 5: Kompresi foto Canvas
    │   ├── pdfReport.ts              # Fase 9: PDF Musyawarah Desa
    │   └── reminder/                 # Fase 10: ReminderProvider + wa.me
    ├── stores/                       # Fase 1 & 3: useAuthStore, useSyncStore
    ├── components/
    │   ├── neu/                      # Fase 2: 8 komponen Neumorphism dasar
    │   └── layout/                   # Fase 1: WargaBottomNav, DesktopSidebar, RoleGuard, OfflineBanner
    └── pages/
        ├── InstallAppPage.tsx        # Fase 1: /pasang
        ├── DesignSystemPage.tsx      # Fase 2: /design-system
        ├── LoginPage.tsx             # Fase 1/3: /masuk & switcher peran demo
        ├── warga/                    # Fase 5, 7, 8
        ├── kader/                    # Fase 6
        └── koordinator/              # Fase 9
```

---

## 4. Rincian Deliverable & Kriteria Verifikasi Per Fase

### Fase 0: Rules Proyek & Inisialisasi Repo
- **Deliverable**: `AGENTS.md`, `IMPLEMENTATION_PLAN.md`, `.gitignore`, dan `git init`.
- **Verifikasi**: Seluruh file terbuat tanpa menyentuh `ZeroMikro_Antigravity_Prompts.md` maupun `zero mikro.pdf`; `git status` bersih mendeteksi file baru.

### Fase 1: Scaffold + PWA + Layout Navigasi
- **Deliverable**:
  - Setup Vite + React + TypeScript + Tailwind CSS + React Router + Zustand + Vitest + `lucide-react` + `qrcode.react`.
  - Konfigurasi `vite-plugin-pwa`: manifest (`name: "ZeroMikro"`, `short_name: "ZeroMikro"`, ikon hijau 192px/512px/maskable, `display: "standalone"`, `theme_color: "#0F6B53"`, `background_color: "#E3EAE5"`) dan Workbox service worker caching *app shell*.
  - Shell layout adaptif: bottom nav Warga (`Beranda`, `Bukti`, `Amati`, `Peringkat`), sidebar Kader & Koordinator, serta halaman `/pasang` berisi QR code ke URL aktif aplikasi + tombol pasang PWA (`beforeinstallprompt` + fallback panduan browser).
  - Switcher peran demo sederhana agar navigasi lintas peran dapat langsung diuji sebelum fase auth penuh.
- **Verifikasi**: `npm run build` berhasil; preview produksi diuji via browser agent; audit Lighthouse PWA lulus; screenshot dilampirkan.

### Fase 2: Design System Neumorphism & Aksesibilitas
- **Deliverable**:
  - Variabel CSS & kelas utilitas Neumorphism di `src/index.css` & konfigurasi Tailwind (`--bg: #E3EAE5`, `--shadow-light: #FFFFFF`, `--shadow-dark: #B5C2BA`, `--brand: #0F6B53`, `--leaf: #5B8552`, `--accent: #F2B33D`, `--text: #1F2D27`, `--text-muted: #4F6158`, radius `16px–24px`, transisi `150ms`).
  - 8 komponen di `src/components/neu/`: `NeuCard`, `NeuButton`, `NeuInput`, `NeuProgress`, `NeuToggle`, `NeuBadge`, `NeuTabBar`, `NeuDayDot`.
  - Halaman `/design-system` menampilkan semua komponen beserta variasi state dan uji navigasi keyboard.
- **Verifikasi**: Uji visual & interaktif lewat browser agent; audit Lighthouse Accessibility memenuhi target kontras >= 4.5:1, touch target >= 48px, focus ring visible, dan `prefers-reduced-motion`; screenshot dilampirkan.

### Fase 3: Data Layer + Sinkronisasi + Unit Test
- **Deliverable**:
  - Entitas `Household`, `User`, `Action`, `PointsLedger`, `Challenge`, `Badge`, `Observation`, `Config` di `src/domain/types.ts` + helper tanggal lokal WIB di `src/domain/date.ts`.
  - Kontrak interface di `src/repositories/interfaces.ts`.
  - Skema Dexie (`src/repositories/db.ts`), seed lengkap (`src/repositories/seed.ts`), `MockRepo`, dan `SheetsRepo` (menggunakan `VITE_API_URL` & `Content-Type: text/plain;charset=utf-8`).
  - `SyncEngine` (`pending | synced | failed`, UUID klien idempoten, antrean upload foto + record, auto-flush saat `online`, *exponential backoff*).
  - Fungsi murni perhitungan poin, streak, dan KK aktif mingguan + unit test Vitest (`gamification.test.ts`, `date.test.ts`, `syncEngine.test.ts`).
- **Verifikasi**: `npx vitest run` dan `npm run build` lulus 100%; angka seed Pak Jawin (120 poin, seri 5 hari) dan RT 03 (18 dari 25 KK aktif = 72%) terverifikasi lewat unit test.

### Fase 5: Dashboard Warga + Kirim Bukti (MVP)
- **Deliverable**:
  - Halaman **Beranda Warga** (`/`) mengikuti struktur visual PDF Slide 07 & 15 dengan komponen `Neu*`.
  - Halaman **Kirim Bukti** (`/bukti`): 4 pilihan jenis aksi, input kamera/galeri, kompresi foto `<canvas>` (`imageCompressor.ts`), simpan ke `ActionRepo` + antrean offline, badge *"Menunggu sinkron"* saat offline, dan animasi ringan saat poin/streak bertambah (menghormati `prefers-reduced-motion`).
- **Verifikasi**: Uji alur kirim bukti saat online dan saat DevTools diset offline via browser agent + screenshot.

### Fase 6: Dashboard Kader RT (MVP)
- **Deliverable**:
  - Sidebar Kader timbul dengan item aktif *inset* + indikator warna `--brand`.
  - 4 panel utama: (a) Antrean verifikasi foto (Setujui / Tolak dengan alasan, otomatis append `points_ledger` saat disetujui), (b) Daftar KK RT 03 beserta poin, streak, dan status aktif mingguan, (c) Mode checklist arisan Minggu dengan tombol **"Beri lencana"** yang aktif hanya jika semua syarat terpenuhi, (d) Form catat pengamatan sampel air got bulanan (berlabel *"Hasil indikatif, bukan pengukuran laboratorium"*).
  - Isolasi hak akses: Kader RT hanya melihat dan mengelola data RT miliknya.
- **Verifikasi**: Uji seluruh aksi Kader & isolasi RT via browser agent + screenshot.

### Fase 4 & Fase 7–11 (Pasca-MVP)
- Akan dieksekusi bertahap per fase setelah MVP Fase 0–3, 5–6 selesai dan disetujui:
  - **Fase 4**: `apps-script/Code.gs` (`LockService.getScriptLock()`, SHA-256 token hash, idempotensi `id`, cek peran server-side, CORS JSON `{ok, data, error}`, `setup()` untuk 9 tab termasuk `rekap_rt`) + `apps-script/DEPLOY.md`.
  - **Fase 7**: Modul Citizen Science `/amati` + peta Leaflet dalam kartu `inset` + filter + cache tile area RT offline + disclaimer wajib.
  - **Fase 8**: Halaman `/peringkat` lengkap + aturan poin & bonus streak 3/7/14 + bonus target RT 70% + katalog lencana + unit test Vitest tambahan.
  - **Fase 9**: Dasbor Koordinator *read-only* + grafik Recharts + PDF Ringkasan Musyawarah Desa (`jspdf`) dengan 3 rekomendasi advokasi berbasis data + tombol Google Sheets.
  - **Fase 10**: Layanan pengingat WhatsApp (`ReminderProvider` + `WaMeReminder` dengan *deep link* `/bukti?ref=wa-nudge`).
  - **Fase 11**: Audit QA 6 langkah (online & offline), Lighthouse final, verifikasi kompresi/idempotensi/role, dan laporan QA akhir.
