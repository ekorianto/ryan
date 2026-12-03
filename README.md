# Ryan — Data App

Aplikasi web satu halaman (*single-page app*) untuk membaca, menganalisis, menambah, mengubah, dan mengekspor data langsung dari **Google Sheets** (`1jCzqZUkb18s0Ssgm0EHkCmSug0upgPuIhhfGBiNG4Us` · tab utama **`ProductionLine`**).

- **GitHub Pages:** <https://ekorianto.github.io/ryan/>
- **Spreadsheet Sumber:** `1jCzqZUkb18s0Ssgm0EHkCmSug0upgPuIhhfGBiNG4Us` (`ProductionLine`)

## Fitur Utama

- **Koneksi Ganda ke Google Sheets:**
  1. **Mode Live (Baca & Tulis):** melalui Google Apps Script Web App (`/exec`) — mendukung tambah baris (`append`), edit sel langsung di tabel (`update`), hapus baris (`delete`), dan sinkronisasi antrean offline.
  2. **Fallback Baca Langsung (`gviz` CSV):** bila URL `/exec` belum diisi atau sedang gangguan, aplikasi otomatis memuat data asli dari Spreadsheet (`ProductionLine`), bukan data contoh/demo.
- **Dashboard & Grafik Otomatis:** KPI (`Qty`, `JamKerja`, `Rijeck`, kelengkapan sel), tren bulanan, distribusi `Line`, ringkasan `Shift`, dan aktivitas terbaru.
- **Input Cepat:** dropdown otomatis dari nilai kolom eksisting + opsi `+ nilai baru…`, serta pengisian otomatis `ID` (UUID) dan *timestamp* (`CreatedAt` / `UpdatedAt`).
- **Laporan & Export:** rekap berkop perusahaan siap cetak PDF, Excel (`.xls`), dan CSV UTF-8.

## Struktur File

- `index.html` — Aplikasi utama (HTML + CSS + JS mandiri, siap GitHub Pages & Vercel)
- `apps-script/Code.gs` — Kode backend Google Apps Script Web App (`doGet` & `doPost` dengan `LockService`)
- `vercel.json` — Konfigurasi header & URL untuk Vercel
- `.nojekyll` — Memastikan GitHub Pages menyajikan aset statis secara langsung

## Cara Menghubungkan Backend Apps Script (`/exec`)

1. Buka Google Spreadsheet Anda → **Extensions ▸ Apps Script**.
2. Salin isi `apps-script/Code.gs` ke editor Apps Script lalu simpan (**Ctrl+S**).
3. Klik **Deploy ▸ New deployment** (atau **Manage deployments ▸ Edit ▸ Version: New version**).
4. Pilih jenis **Web app**:
   - *Execute as:* **Me**
   - *Who has access:* **Anyone**
5. Salin URL yang berakhiran `/exec`, tempel ke menu **Pengaturan ▸ URL Web App (/exec)** di aplikasi (atau isi `CFG.scriptUrl` di `index.html`), klik **🔌 Uji koneksi**, lalu **Simpan & muat ulang**.
