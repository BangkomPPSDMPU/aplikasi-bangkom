/**
 * Fungsi setup() untuk inisialisasi awal & pembaruan struktur Aplikasi Bangkom.
 * Aman dijalankan berulang kali (idempotent): tidak membuat folder,
 * spreadsheet, sheet, atau admin ganda, serta menambahkan judul kolom baru
 * tanpa mengubah data lama.
 *
 * Prasyarat Script Properties sebelum menjalankan setup():
 * - GOOGLE_CLIENT_ID
 * - ADMIN_EMAIL
 * - ADMIN_NAME
 */

var SPREADSHEET_NAME = 'Database Bangkom';

var DEFAULT_PENGATURAN = [
  { kunci: 'sisa_cuti_maks', nilai: '6' },
  { kunci: 'cuti_bersama_potong_saldo', nilai: 'false' },
  { kunci: 'saldo_cuti_tahunan_default', nilai: '12' },
  { kunci: 'max_upload_mb', nilai: '20' }
];

function generateRandomSecret() {
  // Gabungkan beberapa UUID acak agar panjang dan sulit ditebak.
  return [
    Utilities.getUuid(),
    Utilities.getUuid(),
    Utilities.getUuid()
  ].join('').replace(/-/g, '');
}

function getOrCreateDatabaseSpreadsheet(rootFolder) {
  var savedId = getProp('SPREADSHEET_ID');
  if (savedId) {
    try {
      var existingFile = DriveApp.getFileById(savedId);
      if (!existingFile.isTrashed()) {
        return SpreadsheetApp.openById(savedId);
      }
    } catch (e) {
      // Lanjut cari di dalam folder root.
    }
  }

  var matches = rootFolder.getFilesByName(SPREADSHEET_NAME);
  var ss;
  if (matches.hasNext()) {
    ss = SpreadsheetApp.openById(matches.next().getId());
  } else {
    ss = SpreadsheetApp.create(SPREADSHEET_NAME);
    var file = DriveApp.getFileById(ss.getId());
    // Pindahkan spreadsheet ke dalam folder "Aplikasi Bangkom".
    file.moveTo(rootFolder);
  }

  setProp('SPREADSHEET_ID', ss.getId());
  return ss;
}

/**
 * Memastikan seluruh sheet dan judul kolomnya tersedia.
 * Jika ada kolom baru di akhir skema, hanya judul kolom yang kosong yang ditulis
 * dan diformat teks biasa (@); data lama di baris 2 ke bawah tidak disentuh.
 */
function ensureAllSheets(ss) {
  var sheetNames = Object.keys(DB_SCHEMAS);

  for (var i = 0; i < sheetNames.length; i++) {
    var name = sheetNames[i];
    var headers = DB_SCHEMAS[name];
    var sheet = ss.getSheetByName(name);

    if (!sheet) {
      sheet = ss.insertSheet(name);
    }

    if (sheet.getMaxColumns() < headers.length) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
    }

    var existingHeaders = sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0];
    var firstCell = existingHeaders[0];

    if (!firstCell) {
      // Sheet baru: format seluruh kolom sebagai teks biasa dan tulis semua header.
      sheet.getRange(1, 1, sheet.getMaxRows(), headers.length).setNumberFormat('@');
      var headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange.setValues([headers]);
      headerRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
    } else {
      // Sheet sudah ada: tambahkan hanya judul kolom baru yang masih kosong.
      for (var c = 0; c < headers.length; c++) {
        if (!existingHeaders[c]) {
          sheet.getRange(1, c + 1, sheet.getMaxRows(), 1).setNumberFormat('@');
          var cell = sheet.getRange(1, c + 1);
          cell.setValue(headers[c]);
          cell.setFontWeight('bold');
        }
      }
    }
  }

  // Hapus sheet bawaan "Sheet1" jika masih ada dan bukan bagian skema.
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }
}

function ensureDefaultSettings() {
  var existing = dbList('Pengaturan');
  var existingKeys = {};
  for (var i = 0; i < existing.length; i++) {
    existingKeys[existing[i].kunci] = true;
  }

  for (var j = 0; j < DEFAULT_PENGATURAN.length; j++) {
    var item = DEFAULT_PENGATURAN[j];
    if (!existingKeys[item.kunci]) {
      dbInsert('Pengaturan', item, 'system');
    }
  }
}

function ensureInitialAdmin() {
  var adminEmail = normalizeEmail(getProp('ADMIN_EMAIL'));
  var adminName = String(getProp('ADMIN_NAME') || '').trim();

  if (!isValidEmail(adminEmail) || !adminName) {
    throw new Error(
      'Script Properties ADMIN_EMAIL dan ADMIN_NAME wajib diisi sebelum menjalankan setup().'
    );
  }

  var existing = findUserByEmail(adminEmail);
  if (existing) {
    return { created: false, email: adminEmail };
  }

  dbInsert('Users', {
    nama: adminName,
    email: adminEmail,
    role: 'admin',
    aktif: 'true',
    foto_url: '',
    pref_email: JSON.stringify({
      disposisi_baru: true,
      pengingat_deadline: true,
      komentar_baru: true,
      pengingat_agenda: true
    })
  }, 'system');

  return { created: true, email: adminEmail };
}

// Dijalankan tiap setup() supaya akses Drive yang dulu gagal atau subfolder baru ikut dibagikan.
function syncAllMemberAccess() {
  var warnings = [];
  dbList('Users').forEach(function (user) {
    if (user.aktif !== 'true') {
      return;
    }
    var result = syncMemberFolderAccess(user.email, true);
    if (!result.ok) {
      warnings.push(user.email + ': ' + result.warning);
    }
  });
  return warnings;
}

/**
 * Jalankan fungsi ini dari editor Apps Script untuk menyiapkan atau memperbarui fondasi.
 */
function setup() {
  if (!getProp('GOOGLE_CLIENT_ID')) {
    throw new Error(
      'Script Property GOOGLE_CLIENT_ID wajib diisi sebelum menjalankan setup().'
    );
  }

  if (!getProp('SESSION_SECRET')) {
    setProp('SESSION_SECRET', generateRandomSecret());
  }

  var driveInfo = ensureDriveStructure();
  var rootFolder = DriveApp.getFolderById(driveInfo.rootFolderId);
  var ss = getOrCreateDatabaseSpreadsheet(rootFolder);

  ensureAllSheets(ss);
  ensureDefaultSettings();
  var adminResult = ensureInitialAdmin();

  var summary = {
    status: 'OK',
    rootFolderId: driveInfo.rootFolderId,
    spreadsheetId: ss.getId(),
    totalSheets: Object.keys(DB_SCHEMAS).length,
    totalSharedSubfolders: driveInfo.subfolders.length,
    adminCreated: adminResult.created,
    aksesDriveGagal: syncAllMemberAccess()
  };

  Logger.log('Setup selesai: ' + JSON.stringify(summary));
  return summary;
}
