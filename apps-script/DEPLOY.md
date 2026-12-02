# Panduan Deploy Backend Google Apps Script (`ZeroMikro_DB`)

Antigravity tidak dapat membuat Google Sheet atau men-deploy Apps Script atas nama akun Google Anda. Ikuti langkah manual berikut saat siap menghubungkan aplikasi dari `MockRepo` ke Google Sheets sungguhan.

## 1. Buat Spreadsheet

1. Buka Google Drive dan buat Google Sheet baru bernama **`ZeroMikro_DB`**.
2. **Jangan jadikan Sheet publik.** Biarkan akses Sheet tetap privat (hanya pemilik/koordinator yang diundang). Web App Apps Script adalah satu-satunya pintu masuk data.

## 2. Pasang Kode Apps Script

1. Di dalam spreadsheet `ZeroMikro_DB`, klik **Extensions → Apps Script**.
2. Hapus kode bawaan di `Code.gs`, lalu salin seluruh isi file [Code.gs](file:///f:/Zeromicro/apps-script/Code.gs) ke editor Apps Script dan simpan (`Ctrl + S`).

## 3. Jalankan `setup()` Otomatis

1. Di toolbar atas editor Apps Script, pilih fungsi **`setup`** lalu klik **Run**.
2. Setujui izin akses Spreadsheet & Google Drive saat diminta pertama kali.
3. Periksa kembali spreadsheet `ZeroMikro_DB`: seluruh 9 tab (`households`, `users`, `actions`, `points_ledger`, `challenges`, `badges`, `observations`, `config`, `rekap_rt`) sudah terbentuk lengkap dengan header, `target_rt_persen = 70`, dan rumus otomatis pada `rekap_rt`.

## 4. (Opsional) Tentukan Folder Foto Google Drive

- Secara default, `uploadPhoto` akan membuat folder **`ZeroMikro_Photos`** otomatis di Google Drive Anda dan menyimpan ID-nya di Script Properties (`DRIVE_FOLDER_ID`).
- Jika ingin memakai folder tertentu, buka **Project Settings → Script Properties** lalu tambahkan:
  - Key: `DRIVE_FOLDER_ID`
  - Value: `<ID folder Google Drive Anda>`

## 5. Tambahkan Token Pengguna di Tab `users`

- Token disimpan sebagai **SHA-256 hash**, bukan teks mentah.
- Di editor Apps Script, jalankan `hashToken('token-rahasia-pak-jawin')` (atau lewat `Logger.log(hashToken('...'))`) lalu tempel hasil hash-nya ke kolom `token_hash` di tab `users`.

## 6. Deploy sebagai Web App

1. Klik **Deploy → New deployment**.
2. Pilih tipe **Web app**.
3. Atur:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
4. Klik **Deploy** dan salin **Web app URL** (`https://script.google.com/macros/s/.../exec`).

## 7. Hubungkan ke Aplikasi ZeroMikro

Buat file `.env` di root proyek `f:\Zeromicro\` (salin dari `.env.example`):

```env
VITE_REPO_MODE=sheets
VITE_API_URL=https://script.google.com/macros/s/.../exec
VITE_SHEETS_URL=https://docs.google.com/spreadsheets/d/.../edit
```

Lalu jalankan `npm run build` / `npm run dev`.
