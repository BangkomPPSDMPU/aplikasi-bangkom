# Serah Terima Fase 0 – Aplikasi Bangkom

Dokumen ini merangkum seluruh file yang dibuat pada Fase 0, keputusan teknis, hal yang belum dites, serta keterbatasan yang perlu diketahui untuk review dan pengerjaan Fase 1.

## 1. Daftar File

### Konfigurasi & Dokumentasi
- `.gitignore` — Mengabaikan `node_modules/`, `dist/`, `.clasp.json`, folder uji, `dari-gemini/`, dan `docs/PROMPT-GEMINI.md`.
- `.github/workflows/deploy.yml` — Workflow GitHub Actions untuk build `frontend/` (`npm install` + `npm run build`) dan deploy ke GitHub Pages.
- `README.md` — Ringkasan proyek dan perintah dasar.
- `SETUP.md` — Panduan pemasangan langkah demi langkah untuk Windows (GitHub, Google Cloud Console, `clasp`, Apps Script, Web App).
- `docs/SERAH-TERIMA.md` — Dokumen ini.

### Backend (`backend/` – Google Apps Script)
- `backend/appsscript.json` — Konfigurasi zona waktu `Asia/Jakarta`, runtime V8, Web App (`USER_DEPLOYING`, `ANYONE_ANONYMOUS`), dan OAuth scopes minimal (Sheets, Drive, External Request).
- `backend/Db.js` — Skema 17 sheet, format kolom teks biasa (`@`), sanitasi formula injection (`=`, `+`, `-`, `@`, tab, CR), CRUD dasar (`dbList`, `dbFindById`, `dbInsert`, `dbUpdate`), `withScriptLock`, cache singkat untuk `Users` & `Pengaturan`, dan pencatatan `LogAktivitas`.
- `backend/Drive.js` — Pembuatan struktur folder `Aplikasi Bangkom`, 7 subfolder file, dan `Arsip`; sinkronisasi akses **Viewer** hanya pada 7 subfolder file.
- `backend/Auth.js` — Verifikasi ID token Google (`tokeninfo`) saat login, pembuatan & verifikasi token sesi 7 hari (HMAC-SHA256 dengan perbandingan constant-time), pemeriksaan whitelist dan status aktif.
- `backend/Setup.js` — Fungsi `setup()` idempotent untuk folder Drive, Spreadsheet 17 sheet, pengaturan awal, `SESSION_SECRET`, dan admin pertama dari Script Properties.
- `backend/Anggota.js` — Handler `anggota.list`, `anggota.create`, `anggota.update`, `anggota.toggleActive`, `anggota.delete` (soft delete) dengan proteksi agar admin aktif terakhir tidak bisa dihapus/dinonaktifkan/diturunkan perannya.
- `backend/Main.js` — Endpoint `doPost` dan `doGet`, tabel router tunggal (`ROUTES`), pengecekan role minimal, dan format respons/error standar.

### Frontend (`frontend/` – Vite + React JS)
- `frontend/package.json` — Dependensi versi stabil (`react`, `react-dom`, `react-router-dom`, `lucide-react`, `vite`, `@vitejs/plugin-react`).
- `frontend/vite.config.js` — Konfigurasi Vite dengan `base: './'` agar kompatibel dengan GitHub Pages untuk nama repo apa pun.
- `frontend/index.html` — Memuat script Google Identity Services (`gsi/client`).
- `frontend/src/config.js` — Hanya berisi `API_URL` dan `GOOGLE_CLIENT_ID`.
- `frontend/src/index.css` — Gaya aplikasi kerja (biru navy, latar netral, skala jarak 4–32px, warna status siap pakai, tanpa framework CSS tambahan).
- `frontend/src/main.jsx` — Root React dengan `HashRouter` dan `AuthProvider`.
- `frontend/src/App.jsx` — Routing utama, guard login, dan guard role admin untuk `/anggota`.
- `frontend/src/lib/format.js` — Format tanggal WIB, inisial nama, validasi email.
- `frontend/src/api/client.js` — Helper `fetch` POST `Content-Type: text/plain` dan manajemen token sesi di `localStorage`.
- `frontend/src/auth/AuthContext.jsx` — State autentikasi global dan verifikasi sesi (`auth.me`).
- `frontend/src/auth/LoginPage.jsx` — Halaman login Google dengan penanganan error `NOT_REGISTERED` dan `FORBIDDEN`.
- `frontend/src/components/Feedback.jsx` — Komponen `ErrorBanner`, `StatusNotice`, `EmptyState`, `SkeletonTable`, dan `ConfirmDialog` (mendukung tombol `Escape`).
- `frontend/src/layout/AppLayout.jsx` — Sidebar desktop (1280–1440px), topbar user, dan penanda menu fase berikutnya.
- `frontend/src/features/beranda/BerandaPage.jsx` — Beranda dasar Fase 0 (ringkasan anggota & status koneksi).
- `frontend/src/features/anggota/AnggotaPage.jsx` — Layar Kelola Anggota lengkap (pencarian, tambah, ubah, aktif/nonaktif, hapus soft-delete).

### Pengujian
- `tests/fase0.test.js` — Tes unit menggunakan `node --test` yang memuat langsung `backend/Db.js` dan `backend/Auth.js` lewat `node:vm`.

---

## 2. Keputusan & Asumsi yang Diambil
1. **Vite `base: './'` + `HashRouter`:** Dipilih agar pemilik proyek tidak perlu mengedit `vite.config.js` meskipun nama repo GitHub diubah.
2. **Akses `anggota.list` untuk role `anggota`:** Menu **Kelola Anggota** hanya tampil dan bisa dibuka oleh `admin`, tetapi endpoint `anggota.list` diizinkan untuk `anggota` karena daftar anggota akan dibutuhkan oleh semua anggota (di Beranda, Disposisi Fase 1, dan Absensi Fase 2). Semua operasi ubah (`create`, `update`, `toggleActive`, `delete`) tetap terkunci khusus `admin`.
3. **Tanpa CSS framework (Tailwind, dsb.):** Memakai satu file `index.css` dengan CSS variables agar dependensi minimal, build cepat, dan mudah dipelihara.
4. **Cakupan Fase 0 sesuai Bagian A:** Bottom navigation, tampilan HP khusus, kamera, dan PWA sengaja **tidak** dibuat di Fase 0 (dipindah ke Fase 5 sesuai aturan A1.1).
5. **Sinkronisasi Drive non-blocking terhadap penyimpanan user:** Jika `DriveApp` gagal membagi akses Viewer (misalnya email yang didaftarkan belum terkait akun Google atau ada batas sementara), data anggota tetap tersimpan di sheet `Users` dan backend mengembalikan pesan `warning` agar admin mengetahuinya.
6. **Workflow GitHub Actions memakai `npm install`:** Tidak bergantung pada `package-lock.json` di repo.

---

## 3. Yang Belum Dites
Karena kode disusun tanpa akses eksekusi terminal maupun akun Google pemilik:
- `node --test tests/fase0.test.js` belum dijalankan secara aktual.
- `npm install` dan `npm run build` di `frontend/` belum dijalankan.
- `setup()`, deploy Web App Apps Script, login Google OAuth, dan sinkronisasi sharing Drive belum diuji langsung di akun Google bangkom.
- Deploy GitHub Actions ke GitHub Pages belum diuji pada repo aktual.

---

## 4. Keterbatasan & Catatan untuk Fase Berikutnya
- **Waktu respon Apps Script (cold start 1–3 detik):** Sudah diantisipasi dengan skeleton loading di frontend dan `CacheService` 60 detik untuk sheet `Users`.
- **Sharing Drive (`addViewer`) mengirimkan email notifikasi Google Drive** secara bawaan saat `DriveApp.Folder.addViewer()` dipanggil (7 subfolder berarti anggota baru bisa menerima notifikasi berbagi dari Drive). Jika di Fase 1+ ingin tanpa notifikasi email Drive, perlu mengaktifkan Advanced Drive Service (`Drive.Permissions.create` dengan `sendNotificationEmail: false`).
- **OAuth Consent Screen mode Testing:** Pada akun Gmail biasa, jika OAuth Consent Screen tetap di mode *Testing*, hanya akun yang masuk daftar *Test users* di Google Cloud Console yang bisa login. Solusinya sudah dijelaskan di `SETUP.md` (tambahkan 6 email ke Test users atau klik Publish App).
- **Batas email harian Gmail biasa (~100 penerima/hari):** Belum dipakai di Fase 0; akan ditangani di Fase 3 dengan penggabungan email ringkasan harian.

---

## 5. Perbaikan setelah review (jangan ditimpa versi lama)
- `AnggotaPage.jsx`: isian form hanya di-reset saat dibuka; error simpan tampil di dalam form.
- Sesi berakhir ditangani di satu tempat: backend membalas `UNAUTHORIZED` untuk akun nonaktif/terhapus, `client.js` mengirim event `bangkom:sesi-berakhir`, `AuthContext` kembali ke login. Gagal jaringan menampilkan "Coba Lagi" (`App.jsx`).
- `withScriptLock` memanggil `SpreadsheetApp.flush()` sebelum melepas kunci.
- `setup()` menolak folder utama yang sudah dibagikan, dan menyinkronkan ulang akses Drive semua anggota aktif.
- Admin nonaktif boleh diturunkan perannya.
- `react-router-dom` naik ke 7.18.7.
- `SETUP.md`: perintah Git dan `clasp` diperbaiki.
- Tes tambahan: `tests/review.test.js`.
- File yang berubah: `backend/{Db,Drive,Setup,Anggota,Auth}.js`, `frontend/package.json`, `frontend/src/{App.jsx,api/client.js,auth/AuthContext.jsx,features/anggota/AnggotaPage.jsx}`, `SETUP.md`.

## 6. Poles tampilan Fase 0 (Claude, 2026-12-07)

Wajib dipertahankan saat menambah fitur:
- Tidak ada topbar. Info akun dan tombol keluar ada di dasar sidebar (`AppLayout.jsx`). Judul halaman hanya di `.page-header`.
- Semua popup memakai komponen `Modal` di `components/Feedback.jsx` (`<dialog>` bawaan browser). Jangan membuat backdrop atau listener Esc sendiri.
- Menu yang belum jadi ada di grup "Segera hadir", tanpa label fase.
- Badge hanya untuk status. Peran ditulis sebagai teks biasa.
- Kelas tabel: `.cell-name`, `.cell-email`, `.cell-nowrap`; tombol hapus `.btn-hapus`.
- Hover hanya di dalam `@media (hover: hover) and (pointer: fine)`; tombol punya efek tekan; gerak dimatikan bila `prefers-reduced-motion`.
- Beranda: kotak angka dan "Status Koneksi" dihapus, diganti satu baris ringkasan di judul tabel (dashboard lengkap menyusul di Fase 3).
- Kolom "Terdaftar" di Kelola Anggota diganti "Terakhir login" (permintaan user). `anggota.list` mengirim `terakhir_login` hanya ke admin, diambil dari `LogAktivitas`. Pencatatan log login sekarang memakai `withScriptLock`.
