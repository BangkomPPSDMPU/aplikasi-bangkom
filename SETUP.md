# Panduan Pemasangan Aplikasi Bangkom (Fase 0)

Panduan ini disusun untuk laptop **Windows** yang sudah memiliki **Git** dan **Node.js**. Ikuti langkah secara berurutan dari atas ke bawah.

---

## Bagian 1: Siapkan Repo GitHub

1. Buat repositori baru di GitHub (misalnya bernama `aplikasi-bangkom`, boleh **Public** agar GitHub Pages gratis). Jangan centang pilihan menambah README, .gitignore, atau license.
2. Aktifkan GitHub Pages **sebelum** mengunggah kode:
   - Buka repo di GitHub → **Settings** → **Pages**.
   - Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
   - Catat alamat situs Anda nanti: `https://USERNAME_ANDA.github.io/NAMA_REPO_ANDA/`.
3. Atur identitas Git (sekali saja). Karena repo publik, pakai email samaran dari GitHub:
   - Di GitHub: **Settings** (akun) → **Emails** → centang **Keep my email addresses private**, lalu salin alamat yang berakhiran `@users.noreply.github.com`.
   - Di PowerShell:
     ```powershell
     git config --global user.name "USERNAME_ANDA"
     git config --global user.email "ALAMAT_NOREPLY_ANDA"
     ```
4. Buka **PowerShell** di folder proyek lalu unggah kode:
   ```powershell
   git init
   git add .
   git commit -m "Fase 0: fondasi dan kelola anggota"
   git branch -M main
   git remote add origin https://github.com/USERNAME_ANDA/NAMA_REPO_ANDA.git
   git push -u origin main
   ```
   Jika muncul jendela login GitHub, masuk dengan akun Anda.

---

## Bagian 2: Buat Google OAuth Client ID (untuk Login Google)

Gunakan akun Google **bangkom** untuk langkah ini.

1. Buka [Google Cloud Console](https://console.cloud.google.com/).
2. Buat project baru bernama **Aplikasi Bangkom** (klik pemilih project di kiri atas → **New Project**).
3. Di menu kiri, buka **APIs & Services → OAuth consent screen** (atau **Google Auth Platform → Branding / Audience**):
   - Pilih tipe **External** (karena memakai akun Gmail biasa).
   - Isi **App name**: `Aplikasi Bangkom`.
   - Isi **User support email** dan **Developer contact**: email akun bangkom.
   - Simpan sampai selesai.
   - Jika status aplikasi masih **Testing**, tambahkan email 6 anggota di menu **Audience → Test users**, atau klik **Publish App** agar semua anggota yang masuk whitelist bisa login tanpa perlu didaftarkan dua kali di Google Cloud.
4. Buat **Client ID**:
   - Buka **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
   - Application type: **Web application**.
   - Name: `Aplikasi Bangkom Web`.
   - Di **Authorized JavaScript origins**, tambahkan TIGA alamat:
     - `http://localhost` (untuk tes di laptop)
     - `http://localhost:5173` (untuk tes di laptop)
     - `https://USERNAME_ANDA.github.io` (ganti dengan username GitHub Anda, tanpa garis miring di akhir)
   - Kosongkan **Authorized redirect URIs** (tidak dipakai oleh Google Identity Services).
   - Klik **Create**.
5. Salin **Client ID** yang muncul (bentuknya seperti `1234567890-xxxx.apps.googleusercontent.com`). Simpan di Notepad sementara.

---

## Bagian 3: Pasang `clasp` dan Deploy Backend Apps Script

Gunakan akun Google **bangkom** saat login `clasp`.

1. Di PowerShell, pasang `clasp` secara global:
   ```powershell
   npm install -g @google/clasp
   ```
2. Aktifkan Apps Script API di akun bangkom:
   - Buka https://script.google.com/home/usersettings
   - Nyalakan **Google Apps Script API** (ON).
3. Login `clasp` dari PowerShell:
   ```powershell
   clasp login
   ```
   Browser akan terbuka. Pilih akun Google **bangkom** dan klik **Allow**.
4. Masuk ke folder `backend` dan buat proyek Apps Script baru:
   ```powershell
   cd backend
   clasp create-script --type standalone --title "Aplikasi Bangkom Backend"
   ```
   Perintah ini akan membuat file `.clasp.json` (sudah diabaikan oleh `.gitignore`, jadi tidak akan terunggah ke GitHub).

   **Cek:** buka `appsscript.json`. Harus masih ada tulisan `Asia/Jakarta` dan `ANYONE_ANONYMOUS`. Kalau hilang (tertimpa), kembalikan dengan:
   ```powershell
   git checkout -- appsscript.json
   ```
5. Unggah seluruh kode backend ke Apps Script:
   ```powershell
   clasp push
   ```
   Jika ditanya apakah ingin menimpa `appsscript.json`, jawab **y**.
6. Buka proyek di browser:
   ```powershell
   clasp open-script
   ```

---

## Bagian 4: Isi Script Properties & Jalankan `setup()`

Di halaman editor Apps Script yang baru terbuka:

1. Klik ikon roda gigi (**Project Settings**) di menu kiri.
2. Gulir ke bawah ke bagian **Script Properties** → klik **Add script property** dan tambahkan 3 properti berikut:
   - `GOOGLE_CLIENT_ID` → isi Client ID dari Bagian 2.
   - `ADMIN_EMAIL` → isi email Gmail pribadi Anda (sebagai admin pertama).
   - `ADMIN_NAME` → isi nama lengkap Anda.
   - Klik **Save script properties**.
   *(Properti `SESSION_SECRET`, `SPREADSHEET_ID`, dan `ROOT_FOLDER_ID` akan diisi otomatis oleh `setup()`.)*
3. Kembali ke menu **Editor** (ikon `<>` di kiri), buka file `Setup.js`.
4. Di bilah atas, pilih fungsi **`setup`** lalu klik **Run**.
5. Saat diminta izin (Authorization required):
   - Klik **Review permissions** → pilih akun Google **bangkom**.
   - Jika muncul layar *"Google hasn't verified this app"*, klik **Advanced → Go to Aplikasi Bangkom Backend (unsafe) → Allow**.
6. Tunggu hingga selesai. Di bagian **Execution log** akan muncul `Setup selesai: {"status":"OK", ...}`.
   - Bagian `aksesDriveGagal` harus kosong (`[]`). Kalau ada isinya, perbaiki email yang disebut lalu jalankan `setup()` lagi.
   - Kalau muncul pesan folder **sudah dibagikan**: di Drive akun bangkom sudah ada folder `Aplikasi Bangkom` yang di-share. Hapus akses berbaginya (atau ganti namanya), lalu jalankan `setup()` lagi.
7. Cek Google Drive akun bangkom: sekarang sudah ada folder **`Aplikasi Bangkom`** berisi spreadsheet **`Database Bangkom`**, folder **`Arsip`**, dan 7 subfolder file.

---

## Bagian 5: Deploy Backend sebagai Web App

1. Di editor Apps Script, klik **Deploy → New deployment** di kanan atas.
2. Klik ikon roda gigi di sebelah *Select type* → pilih **Web app**.
3. Isi:
   - Description: `Fase 0`
   - Execute as: **Me** (akun bangkom)
   - Who has access: **Anyone**
4. Klik **Deploy**.
5. Salin **Web app URL** yang muncul (berakhiran `/exec`).

*(Catatan: Setiap kali Anda mengubah kode backend di masa depan dan menjalankan `clasp push`, buat versi baru lewat **Deploy → Manage deployments → Edit (ikon pensil) → New version → Deploy** agar URL-nya tidak berubah.)*

---

## Bagian 6: Hubungkan Frontend & Terbitkan ke GitHub Pages

1. Buka file `frontend/src/config.js` di komputer Anda, lalu isi:
   ```javascript
   export const API_URL = 'TEMPEL_WEB_APP_URL_DARI_BAGIAN_5';
   export const GOOGLE_CLIENT_ID = 'TEMPEL_CLIENT_ID_DARI_BAGIAN_2';
   ```
2. Tes dulu di komputer lokal:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Buka `http://localhost:5173` di browser dan coba masuk dengan akun Google admin.
3. Jika sudah berjalan baik, kirim perubahan `config.js` ke GitHub agar otomatis tayang di GitHub Pages:
   ```powershell
   git add frontend/src/config.js
   git commit -m "Isi konfigurasi API dan Google Client ID"
   git push
   ```
4. Cek tab **Actions** di repo GitHub Anda. Setelah centang hijau, buka alamat GitHub Pages Anda.
