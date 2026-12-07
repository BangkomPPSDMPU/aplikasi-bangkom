# Panduan Pemasangan Aplikasi Bangkom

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

---

# Pembaruan Fase 1 (Persuratan, Disposisi, Tugas Saya)

Kerjakan sesudah Fase 0 berjalan. `frontend/src/config.js`, `appsscript.json`, dan pengaturan Google Cloud **tidak berubah**. Urutannya penting: backend dulu, baru tampilan.

## Langkah 1: Cek di laptop

Di PowerShell, dari folder utama proyek:

```powershell
node --test tests/*.test.js
```

Semua tes harus lulus (`fail 0`).

## Langkah 2: Kirim backend baru

```powershell
cd backend
```
```powershell
clasp push -f
```
```powershell
clasp open-script
```

## Langkah 3: Jalankan `setup()` lagi

1. Di editor Apps Script, buka file **Setup.gs**.
2. Pilih fungsi **setup** di bilah atas, lalu klik **Run**.
3. Tunggu sampai **Execution log** menampilkan `Setup selesai` dengan `"totalSharedSubfolders":10` dan `"aksesDriveGagal":[]`.

Aman untuk data lama: hanya menambah 3 subfolder Drive (Surat Keputusan, Nota Dinas, Surat Tugas) dan judul kolom baru di sheet `Surat` serta `Disposisi`.

## Langkah 4: Perbarui Web App (URL tetap sama)

1. Klik **Deploy → Manage deployments**.
2. Klik ikon pensil pada deployment yang sudah ada. Jangan membuat deployment baru.
3. Pada **Version**, pilih **New version**, isi keterangan `Fase 1`, klik **Deploy**.
4. Buka URL Web App di tab baru. Harus tampil `"fase":1`.

## Langkah 5: Tayangkan tampilan

Kembali ke folder utama proyek:

```powershell
cd ..
```
```powershell
git add -A
```
```powershell
git commit -m "Fase 1: persuratan, disposisi, dan Tugas Saya"
```
```powershell
git push
```

Tunggu tab **Actions** di GitHub centang hijau, lalu buka situsnya dan tekan `Ctrl+Shift+R` sekali.

## Langkah 6: Cara mengetes

#### 1. Menu & 5 Tab Persuratan
1. Masuk ke aplikasi. Pastikan menu **Persuratan** dan **Tugas Saya** sudah aktif di sidebar.
2. Buka **Persuratan**. Pastikan ada 5 tab terpisah: **Surat Masuk**, **Surat Keluar**, **SK**, **Nota Dinas**, dan **Surat Tugas**.
3. Di tab **Surat Masuk**, klik **Catat Surat Masuk**:
   - Isi nomor surat manual, tanggal surat, tanggal diterima, asal surat, perihal, deadline (coba isi tanggal kemarin untuk menguji tanda Terlambat), dan pilih 1 file PDF atau gambar.
   - Klik **Simpan Dokumen**. Pastikan dokumen muncul di daftar dengan status **Belum Terlaksana** dan tanda **Terlambat**.
4. Coba catat satu **Surat Masuk** lagi dengan **nomor surat yang sama** pada tahun yang sama. Pastikan muncul peringatan duplikat (kuning), tetapi dokumen **tetap tersimpan**.
5. Coba catat satu **SK** atau **Nota Dinas**: pastikan kolom Tanggal Diterima/Dikirim tidak muncul dan Asal/Tujuan boleh dikosongkan.

#### 2. Saringan & Urutan Daftar
1. Uji kotak pencarian, saringan **Belum Terlaksana**, **Terlambat**, tahun, bulan, sifat, dan PIC.
2. Ubah urutan ke **Urut: Deadline terdekat** dan pastikan dokumen dengan deadline lebih awal berada di atas.

#### 3. Halaman Detail, File, & Tanda Terlaksana Manual
1. Klik **Detail** pada salah satu dokumen tanpa disposisi.
2. Klik **Pratinjau** pada file lampiran. Pastikan muncul pratinjau Drive beserta tombol **Buka di Drive** dan **Unduh**.
3. Cek Google Drive akun bangkom: pastikan file tersimpan di `Aplikasi Bangkom/<Jenis>/<tahun>/<bulan>/`.
4. Klik **Tandai Terlaksana** di kanan atas. Pastikan status berubah menjadi **Terlaksana** dan tercatat nama pelaku beserta waktunya. Coba klik **Batalkan Terlaksana**.

#### 4. Disposisi, Hak Akses Selesai, & Laporan Tindak Lanjut
1. Di halaman detail dokumen, klik **Tambah Disposisi**:
   - Pastikan kolom **Deadline** otomatis terisi dari deadline dokumen dan tetap bisa diubah.
   - Pilih 1 anggota lain (misal Anggota B) dan simpan.
   - Pastikan tombol **Tandai Terlaksana** manual di kanan atas hilang (status dokumen sekarang mengikuti disposisi: **Didisposisi**).
2. Masih dengan akun Anda (bukan penerima disposisi):
   - Klik **Mulai Proses** → harus berhasil (status berubah menjadi **Proses** dan dokumen menjadi **Dalam Proses**).
   - Pastikan tombol **Tandai Selesai** tidak muncul untuk disposisi milik orang lain.
   - Klik **Tambah Laporan**, tulis uraian dan unggah 1 file lampiran. Cek di Drive bahwa file masuk ke `Aplikasi Bangkom/Tindak Lanjut/<nomor agenda atau nomor surat> [<id singkat>]/`.
3. Masuk menggunakan akun **Anggota B** (penerima disposisi):
   - Buka menu **Tugas Saya**. Pastikan disposisi muncul di kelompok yang sesuai (**Terlambat**, **Mendekati Deadline**, atau **Aktif**).
   - Klik **Selesai** (dari Tugas Saya atau dari detail dokumen) → harus berhasil, dan status dokumen berubah menjadi **Terlaksana**.
   - Coba klik **Buka Kembali** → harus berhasil kembali ke **Proses**.

#### 5. Komentar, Riwayat, & Hapus (Soft Delete)
1. Kirim komentar di kolom kanan halaman detail dan pastikan langsung muncul.
2. Cek panel **Riwayat Aktivitas**: pastikan urutan kejadian (catat, unggah file, disposisi, ubah status, laporan, komentar) tercatat lengkap.
3. Uji hak hapus:
   - Login sebagai anggota lain (bukan pencatat dokumen dan bukan admin) → tombol **Hapus** dokumen tidak muncul.
   - Login sebagai pencatat dokumen atau admin → klik **Hapus** dokumen, konfirmasi di dialog.
   - Pastikan dokumen hilang dari daftar dan file lampirannya berpindah ke folder `Aplikasi Bangkom/Arsip` di Drive.

### 6. Hal yang diperbaiki saat review
1. Unggah file dengan nama sangat panjang (lebih dari 80 karakter) dan satu file Word atau Excel: keduanya harus berhasil.
2. Di halaman detail, gulir ke bawah lalu ubah status disposisi: halaman tidak boleh kosong atau loncat ke atas, dan pemberitahuan tetap terlihat.
3. Pada sebuah laporan tindak lanjut, klik **Tambah File** (dipakai juga kalau unggahan laporan sebelumnya gagal).
4. Tekan `Tab` sampai tombol **Unggah File** bergaris biru, lalu tekan `Enter`: jendela pilih file harus muncul.
