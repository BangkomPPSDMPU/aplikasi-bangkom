# Aplikasi Bangkom

Aplikasi kerja internal Unit Bangkom berbasis web (Vite + React) dengan backend Google Apps Script, database Google Spreadsheet, dan penyimpanan file di Google Drive.

## Status Saat Ini
- **Fase 0 (Selesai kode):** Fondasi repo, `setup()` Apps Script, Login Google + token sesi 7 hari, layout desktop, layar Kelola Anggota, dan deploy GitHub Pages.
- **Fase 1–5:** Akan dikerjakan bertahap.

## Panduan Pemasangan
Lihat langkah lengkap berbahasa Indonesia di [`SETUP.md`](./SETUP.md).

## Menjalankan Tes Lokal
```bash
node --test tests/fase0.test.js
```

## Menjalankan Frontend di Komputer Lokal
```bash
cd frontend
npm install
npm run dev
```
