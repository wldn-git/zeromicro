# ZeroMikro: Kumpulan Prompt untuk Antigravity

Aplikasi PWA offline-first untuk gerakan **"Kurangi 1 Plastik, Lindungi Generasi dari Mikroplastik"** tingkat RT.
Alur: **nudge → aksi → ukur → advokasi**.
UI: **Neumorphism**. Database tahap awal: **Google Sheets + Apps Script**.

## Cara pakai

1. Gunakan **Planning mode**. Minta agent membuat *implementation plan* dulu, review, baru eksekusi.
2. Satu prompt = satu hasil yang bisa diverifikasi. Jalankan berurutan dari Fase 0.
3. Untuk fase UI, minta agent menguji lewat **browser agent** dan melampirkan screenshot sebagai artifact.
4. Pembuka tiap sesi baru: *"Baca `AGENTS.md` dan implementation plan sebelumnya, lanjutkan dari fase X."*
5. Unggah screenshot desain (slide 15 deck) sebagai referensi visual di fase dashboard.

---

## Fase 0: Rules proyek (`AGENTS.md` atau workspace rules)

```
Proyek: ZeroMikro, PWA offline-first untuk gerakan "Kurangi 1 Plastik, Lindungi Generasi dari Mikroplastik" tingkat RT. Alur: nudge → aksi → ukur → advokasi.

Stack: React + Vite + TypeScript, Tailwind CSS, vite-plugin-pwa (Workbox), Dexie (IndexedDB, antrean offline), Zustand, React Router, Leaflet (peta), Recharts (grafik), Vitest (unit test).

Database tahap awal: Google Sheets (spreadsheet "ZeroMikro_DB") diakses lewat Google Apps Script Web App sebagai API JSON; foto disimpan di folder Google Drive. Semua akses data HARUS lewat interface Repository (HouseholdRepo, ActionRepo, ObservationRepo, dst.) dengan dua implementasi: MockRepo (seed lokal) dan SheetsRepo (fetch ke Apps Script). Tujuannya agar nanti bisa diganti ke Supabase tanpa mengubah UI.

Aturan data: tabel append-only, poin dan streak dihitung dari ledger/aksi (bukan nilai yang diedit), setiap baris punya id UUID yang dibuat di klien agar sinkronisasi idempoten (kirim ulang tidak membuat duplikat).

Peran: Warga, Kader RT, Koordinator (mahasiswa/Dinas LH/perangkat desa, read-only).

Bahasa: Indonesia. Mobile-first untuk Warga, desktop untuk Kader/Koordinator. Teks sederhana, ramah warga awam dan lansia.

Gaya UI: NEUMORPHISM (soft UI). Wajib patuhi design system di Fase 2 untuk semua komponen.

Prinsip: offline-first (aksi disimpan lokal lalu sinkron saat online), foto dikompres di klien, tidak ada data pribadi berlebih, setiap hasil pengamatan mikroplastik wajib berlabel "indikatif, bukan pengukuran laboratorium".
```

---

## Fase 1: Scaffold + PWA

```
Buat project ZeroMikro sesuai rules. Setup Vite React TS, Tailwind, React Router, vite-plugin-pwa dengan manifest (nama "ZeroMikro", ikon hijau, display standalone, theme_color #0F6B53) dan service worker yang meng-cache app shell.

Buat layout: bottom navigation untuk Warga (Beranda, Bukti, Amati, Peringkat) dan sidebar untuk Kader/Koordinator. Tambahkan halaman "Pasang Aplikasi" yang menampilkan QR code ke URL app (untuk dipindai di pertemuan RT) dan tombol install PWA.

Jalankan dev server dan verifikasi lewat browser bahwa app bisa dibuka dan lolos audit PWA Lighthouse.
```

---

## Fase 2: Design system Neumorphism

```
Buat design system Neumorphism untuk ZeroMikro sebagai Tailwind config + CSS variables + komponen dasar.

Prinsip fisika: satu sumber cahaya di kiri-atas. Elemen "timbul" (raised) = bayangan terang di kiri-atas + bayangan gelap di kanan-bawah. Elemen "tertekan" (inset) = kebalikannya, dipakai untuk input, progress track, dan tombol saat ditekan. Semua elemen berwarna sama dengan latar, sehingga bentuk hanya terbaca dari bayangan.

Token:
--bg: #E3EAE5 (latar semua halaman dan kartu)
--shadow-light: #FFFFFF
--shadow-dark: #B5C2BA
--brand: #0F6B53 (hijau tua), --leaf: #5B8552, --accent: #F2B33D
--text: #1F2D27 (kontras tinggi), --text-muted: #4F6158
Raised: box-shadow: 8px 8px 16px var(--shadow-dark), -8px -8px 16px var(--shadow-light)
Raised-sm: 4px 4px 8px ..., -4px -4px 8px ...
Inset: inset 6px 6px 12px var(--shadow-dark), inset -6px -6px 12px var(--shadow-light)
Radius besar (16-24px). Transisi 150ms antara raised dan inset saat ditekan.

Komponen: NeuCard, NeuButton (primer = isi warna brand dengan teks putih, tetap ber-shadow), NeuInput (inset), NeuProgress (track inset, isi gradien hijau), NeuToggle, NeuBadge (lencana bulat timbul), NeuTabBar, NeuDayDot (bulatan hari Sen-Min: timbul = belum, tertekan dengan centang kuning = selesai).

WAJIB aksesibilitas (neumorphism rawan kontras rendah, sedangkan pengguna kita ibu-ibu dan lansia):
- Teks dan ikon penting minimal rasio kontras 4.5:1 terhadap latar.
- Jangan mengandalkan bayangan saja untuk status: tombol aktif/terpilih harus punya perubahan warna atau ikon, bukan hanya inset.
- Aksi utama ("Kirim bukti") selalu pakai warna solid brand.
- Focus ring terlihat (outline 2px --brand) untuk navigasi keyboard.
- Target sentuh minimal 48px.
- Dukung prefers-reduced-motion.

Buat halaman /design-system berisi semua komponen, lalu uji lewat browser agent dan jalankan audit Lighthouse aksesibilitas; lampirkan screenshot.
```

---

## Fase 3: Data layer + sinkronisasi

```
Buat tipe TypeScript dan interface Repository untuk entitas: Household, User, Action, PointsLedger, Challenge, Badge, Observation, Config.

Implementasikan MockRepo dengan seed (1 RW, 5 RT; RT 03 punya 25 KK dengan 18 aktif; "Keluarga Pak Jawin" 120 poin, seri 5 hari). Implementasikan SheetsRepo yang memanggil Apps Script Web App (URL dari env VITE_API_URL) dengan token pengguna.

Sinkronisasi: semua tulis masuk antrean Dexie dengan status pending/synced/failed, dikirim di latar belakang saat online dengan retry exponential backoff, id UUID dari klien agar idempoten.

Buat fungsi murni untuk menghitung poin, streak, dan KK aktif mingguan dari data ledger/aksi, lengkap dengan unit test Vitest.
```

---

## Fase 4: Backend Google Apps Script

### Struktur tab Google Sheet (`ZeroMikro_DB`)

```
households:     id | rt | rw | nama_keluarga | jumlah_anggota | aktif
users:          id | household_id | nama | role(warga/kader/koordinator) | rt | token_hash
actions:        id | household_id | tanggal | jenis_aksi | foto_url | status(pending/approved/rejected) | verifier_id | alasan_tolak | created_at
points_ledger:  id | household_id | tanggal | alasan | poin | ref_action_id
challenges:     id | minggu_mulai | judul | target_hari
badges:         id | household_id | kode_lencana | tanggal | diberikan_oleh
observations:   id | rt | jenis(air_got/air_hujan/udara_pm25) | lat | lng | jumlah_partikel | dominasi(serat/fragmen/film) | pm25 | foto_url | status | tanggal
config:         kunci | nilai   (contoh: target_rt_persen = 70)
rekap_rt:       (diisi rumus: KK aktif, total aksi approved, total poin per RT)
```

### Prompt

```
Tulis kode Google Apps Script (Code.gs) untuk Web App API ZeroMikro di atas spreadsheet dengan tab: households, users, actions, points_ledger, challenges, badges, observations, config.

Endpoint lewat doGet(action=...) dan doPost(JSON body {action, token, payload}):
- login/whoami (validasi token, kembalikan role dan rt)
- listActions, submitAction (append, status pending), reviewAction (hanya role kader pada RT yang sama; set approved/rejected dan otomatis append ke points_ledger)
- submitObservation, listObservations
- getRtStats (agregat KK aktif, total aksi approved, total poin per RT)
- uploadPhoto (terima base64 hasil kompresi klien, simpan ke folder Drive tertentu, kembalikan URL)

Syarat: pakai LockService.getScriptLock() untuk setiap tulis; idempoten berdasarkan id (jika id sudah ada, abaikan); cek peran di server (warga hanya data KK sendiri, kader hanya RT sendiri, koordinator hanya baca); validasi input; respon JSON seragam {ok, data, error}; header CORS; token disimpan sebagai hash di tab users.

Sertakan langkah deploy (Deploy > Web app > Execute as: Me, Access: Anyone) dan fungsi setup() yang membuat semua tab beserta header otomatis.
```

> **Langkah manual** (Antigravity tidak bisa membuat Spreadsheet atau deploy Apps Script atas nama akun Google Anda):
> buat Google Sheet → *Extensions > Apps Script* → tempel kode → jalankan `setup()` → deploy sebagai Web App → salin URL ke `.env` sebagai `VITE_API_URL`.
> Jangan jadikan Sheet publik. Web App adalah satu-satunya pintu masuk data.

---

## Fase 5: Dashboard Warga

```
Bangun Beranda Warga mengikuti desain referensi dan design system Neumorphism: header kartu timbul dengan nama keluarga, kartu "Poin keluarga" dan "Seri aksi" berdampingan, kartu Tantangan Minggu Ini (Senin-Minggu sebagai NeuDayDot), tombol "Kirim bukti hari ini", progress RT dengan track inset ("18 dari 25 KK di RT 03 sudah ikut minggu ini", target RT 70%), dan kartu "Amati mikroplastik".

Halaman Kirim Bukti: pilih aksi (bawa tas belanja sendiri, bawa tumbler/botol minum, bawa wadah makan sendiri, lainnya) lalu ambil/unggah foto dengan kompresi di klien. Saat offline, simpan ke antrean lokal dan tampilkan status "menunggu sinkron". Beri animasi kecil saat poin bertambah dan streak naik (hormati prefers-reduced-motion).
```

---

## Fase 6: Dashboard Kader

```
Bangun dashboard Kader RT (desktop, sidebar timbul dengan item aktif berstatus inset plus penanda warna brand):
(a) antrean verifikasi foto (setujui/tolak + alasan, poin otomatis bertambah saat disetujui),
(b) daftar KK dengan poin dan status aktif mingguan,
(c) mode checklist arisan Minggu dengan syarat lencana; tombol "Beri lencana" aktif hanya jika semua syarat terpenuhi,
(d) form catat pengamatan sampel air got bulanan.

Pastikan hak akses: Kader hanya melihat data RT-nya.
```

---

## Fase 7: Citizen science + peta temuan

```
Bangun modul "Amati": form pengamatan untuk air got, air hujan, dan udara (PM2.5 input manual), ambil koordinat GPS, hitung partikel terlihat, pilih dominasi tipe (serat/fragmen/film), unggah foto.

Tampilkan Peta Temuan dengan Leaflet di dalam kartu inset bersudut membulat: filter Semua/Air got/Air hujan/Udara, penanda berbeda warna, panel detail titik, dan daftar titik. Wajib tampilkan disclaimer "Hasil indikatif, bukan pengukuran laboratorium". Cache tile peta area RT agar tetap tampil saat offline.
```

---

## Fase 8: Gamifikasi dan Peringkat RT

```
Implementasikan mesin poin: aturan poin per aksi, bonus streak 3/7/14 hari, bonus RT mencapai target 70% KK aktif. Buat Peringkat RT (bar progres antar RT, RT sendiri disorot), katalog lencana (misalnya "Minggu Tanpa Plastik", "Pengamat Air Got") dan kartu "Lencana RT".

Pisahkan logika di modul murni dan tulis unit test (Vitest) untuk perhitungan poin dan streak.
```

---

## Fase 9: Dasbor Koordinator + ringkasan musyawarah

```
Bangun dasbor web read-only untuk Koordinator: KPI (KK aktif, total aksi terverifikasi, perkiraan kantong plastik tertahan, jumlah pengamatan), tren mingguan per RT (Recharts), peta temuan gabungan, dan ketercapaian target.

Tambahkan tombol "Buat Ringkasan Musyawarah Desa" yang menghasilkan PDF 1-2 halaman: capaian, temuan peta, 3 rekomendasi advokasi berbasis data. Tambahkan juga tombol "Buka data mentah di Google Sheets" (tautan ke spreadsheet, hanya tampil untuk role koordinator). Pastikan tidak ada fitur edit.
```

---

## Fase 10: Pengingat WhatsApp

```
Implementasikan pengingat harian WhatsApp sebagai pendamping, bukan inti app: tahap 1 pakai tautan wa.me berisi pesan nudge pagi dengan deep link ke app. Siapkan interface agar nanti bisa diganti ke WhatsApp Cloud API tanpa mengubah logika lain.
```

---

## Fase 11: QA akhir

```
Jalankan audit menyeluruh: uji alur 6 langkah (pengingat → foto → verifikasi → lencana → sampel air got → dasbor) lewat browser agent dalam mode offline dan online. Periksa Lighthouse (PWA, performa, aksesibilitas), kompresi foto, idempotensi sinkronisasi (kirim ulang tidak menggandakan baris), dan pengecekan peran di Apps Script.

Buat laporan berisi temuan, screenshot, dan perbaikan yang sudah dilakukan.
```

---

## Perbandingan database (referensi)

| Opsi | Kelebihan | Kekurangan | Cocok untuk |
|---|---|---|---|
| **Google Sheets + Apps Script** | Gratis, kader dan perangkat desa bisa langsung lihat dan edit tabel, rumus dan pivot bawaan, foto ke Drive | Lambat (1-3 detik per request), tanpa auth/RLS sungguhan, ada kuota harian | **Pilot 1 RT (25-100 KK)** |
| Supabase (free) | Postgres sungguhan, Auth, RLS, Storage | Project free bisa *pause* jika lama tidak aktif, kurang ramah untuk non-teknis | Skala RW/desa |
| Baserow / NocoDB | Tampilan spreadsheet di atas database, ada REST API | Perlu hosting sendiri (NocoDB) atau terbatas di paket free (Baserow) | "Sheets rasa database" |

**Kapan pindah dari Sheets ke Supabase:** lebih dari sekitar 100-200 KK aktif, banyak foto dikirim bersamaan, atau butuh keamanan per baris yang ketat. Karena semua akses lewat Repository, migrasi cukup membuat `SupabaseRepo`.

## MVP cepat

Jika waktu terbatas, kerjakan **Fase 0-3 dan 5-6** dengan `MockRepo` dulu. Itu sudah cukup untuk demo alur warga mengirim bukti dan kader memverifikasi. Sambungkan Sheets (Fase 4) setelah UI stabil.
