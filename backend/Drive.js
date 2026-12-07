/**
 * Pengelolaan folder Google Drive untuk Aplikasi Bangkom.
 * Aturan keamanan:
 * - Folder utama "Aplikasi Bangkom", file "Database Bangkom", dan folder "Arsip"
 *   TIDAK pernah di-share.
 * - Hanya 7 subfolder file yang di-share ke anggota aktif sebagai Viewer.
 * - Jangan pernah menyentuh file/folder lain di luar "Aplikasi Bangkom".
 */

var ROOT_FOLDER_NAME = 'Aplikasi Bangkom';
var ARCHIVE_FOLDER_NAME = 'Arsip';

var SHARED_SUBFOLDERS = [
  'Surat Masuk',
  'Surat Keluar',
  'Tindak Lanjut',
  'Absensi - Bukti',
  'Agenda & Notulen',
  'Bank Dokumen & Template',
  'Pustaka Regulasi'
];

/**
 * Mengambil folder root Aplikasi Bangkom dari Script Properties.
 * Jika belum ada, cari di My Drive berdasarkan nama atau buat baru.
 */
function getOrCreateRootFolder() {
  var savedId = getProp('ROOT_FOLDER_ID');
  if (savedId) {
    try {
      var existing = DriveApp.getFolderById(savedId);
      if (!existing.isTrashed()) {
        return existing;
      }
    } catch (e) {
      // Lanjut cari berdasarkan nama jika ID lama tidak valid.
    }
  }

  var matches = DriveApp.getRootFolder().getFoldersByName(ROOT_FOLDER_NAME);
  var folder = matches.hasNext()
    ? matches.next()
    : DriveApp.getRootFolder().createFolder(ROOT_FOLDER_NAME);

  setProp('ROOT_FOLDER_ID', folder.getId());
  return folder;
}

/**
 * Mengambil atau membuat subfolder langsung di bawah parentFolder.
 */
function getOrCreateChildFolder(parentFolder, name) {
  var matches = parentFolder.getFoldersByName(name);
  if (matches.hasNext()) {
    return matches.next();
  }
  return parentFolder.createFolder(name);
}

// Database ditaruh di folder utama, jadi folder itu tidak boleh bisa dibuka orang lain.
function assertFolderPrivate(folder) {
  var owner = folder.getOwner().getEmail();
  var others = folder.getEditors().concat(folder.getViewers()).filter(function (u) {
    return u.getEmail() !== owner;
  });
  if (others.length || folder.getSharingAccess() !== DriveApp.Access.PRIVATE) {
    throw new Error(
      'Folder "' + folder.getName() + '" di Drive sudah dibagikan ke orang lain. ' +
      'Hapus semua akses berbagi folder itu (atau ganti namanya), lalu jalankan setup() lagi.'
    );
  }
}

/**
 * Memastikan folder utama, 7 subfolder file, dan folder Arsip tersedia.
 * Aman dijalankan berulang kali.
 */
function ensureDriveStructure() {
  var root = getOrCreateRootFolder();
  assertFolderPrivate(root);
  var createdSubfolders = [];

  for (var i = 0; i < SHARED_SUBFOLDERS.length; i++) {
    var folder = getOrCreateChildFolder(root, SHARED_SUBFOLDERS[i]);
    createdSubfolders.push(folder.getName());
  }

  // Folder Arsip berada di dalam root dan tidak di-share.
  getOrCreateChildFolder(root, ARCHIVE_FOLDER_NAME);

  return {
    rootFolderId: root.getId(),
    rootFolderName: root.getName(),
    subfolders: createdSubfolders
  };
}

/**
 * Memberikan atau mencabut akses Viewer untuk satu email anggota
 * hanya pada 7 subfolder file.
 */
function syncMemberFolderAccess(email, shouldHaveAccess) {
  var normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) {
    return { ok: false, warning: 'Format email tidak valid untuk sinkronisasi Drive.' };
  }

  var rootId = getProp('ROOT_FOLDER_ID');
  if (!rootId) {
    return { ok: false, warning: 'Folder Drive belum disiapkan. Jalankan setup() terlebih dahulu.' };
  }

  try {
    var root = DriveApp.getFolderById(rootId);
    for (var i = 0; i < SHARED_SUBFOLDERS.length; i++) {
      var sub = getOrCreateChildFolder(root, SHARED_SUBFOLDERS[i]);
      if (shouldHaveAccess) {
        sub.addViewer(normalized);
      } else {
        sub.removeViewer(normalized);
      }
    }
    return { ok: true, warning: '' };
  } catch (e) {
    return {
      ok: false,
      warning: 'Data anggota tersimpan, tetapi sinkronisasi akses Drive perlu diperiksa: ' + e.message
    };
  }
}
