/**
 * Modul Kelola Anggota (whitelist pengguna).
 * - anggota.list: dapat diakses semua anggota aktif (dibutuhkan juga untuk
 *   disposisi & absensi pada fase berikutnya).
 * - anggota.create, update, toggleActive, delete: khusus admin.
 */

var ALLOWED_ROLES = ['admin', 'anggota'];

function countActiveAdmins(users) {
  var count = 0;
  for (var i = 0; i < users.length; i++) {
    if (users[i].role === 'admin' && users[i].aktif === 'true') {
      count++;
    }
  }
  return count;
}

/**
 * Action: anggota.list
 */
function handleAnggotaList(payload, ctx) {
  var users = dbList('Users');
  users.sort(function (a, b) {
    return String(a.created_at).localeCompare(String(b.created_at));
  });

  var items = users.map(toPublicUser);

  // Waktu login terakhir hanya dikirim ke admin, diambil dari log aktivitas.
  if (ctx.user.role === 'admin') {
    // shortcut: membaca seluruh LogAktivitas, pindahkan ke kolom Users kalau log sudah ribuan baris
    var terakhir = {};
    dbList('LogAktivitas').forEach(function (log) {
      if (log.aksi === 'login' && !(terakhir[log.entitas_id] > log.created_at)) {
        terakhir[log.entitas_id] = log.created_at;
      }
    });
    items.forEach(function (item) {
      item.terakhir_login = terakhir[item.id] || '';
    });
  }

  return { items: items };
}

/**
 * Action: anggota.create (khusus admin)
 */
function handleAnggotaCreate(payload, ctx) {
  var nama = String((payload && payload.nama) || '').trim();
  var email = normalizeEmail(payload && payload.email);
  var role = String((payload && payload.role) || 'anggota').trim().toLowerCase();

  if (nama.length < 2) {
    throw createAppError('VALIDATION', 'Nama anggota minimal 2 karakter.');
  }
  if (!isValidEmail(email)) {
    throw createAppError('VALIDATION', 'Format alamat email tidak valid.');
  }
  if (ALLOWED_ROLES.indexOf(role) === -1) {
    throw createAppError('VALIDATION', 'Peran harus "admin" atau "anggota".');
  }

  return withScriptLock(function () {
    var existing = findUserByEmail(email);
    if (existing) {
      throw createAppError('VALIDATION', 'Email tersebut sudah terdaftar.');
    }

    var created = dbInsert('Users', {
      nama: nama,
      email: email,
      role: role,
      aktif: 'true',
      foto_url: '',
      pref_email: JSON.stringify({
        disposisi_baru: true,
        pengingat_deadline: true,
        komentar_baru: true,
        pengingat_agenda: true
      })
    }, ctx.user.id);

    var driveSync = syncMemberFolderAccess(email, true);
    dbWriteLog(ctx.user.id, 'create', 'Users', created.id, {
      nama: nama,
      email: email,
      role: role
    });

    return {
      item: toPublicUser(created),
      warning: driveSync.warning
    };
  });
}

/**
 * Action: anggota.update (khusus admin)
 */
function handleAnggotaUpdate(payload, ctx) {
  var id = String((payload && payload.id) || '').trim();
  var nama = String((payload && payload.nama) || '').trim();
  var role = String((payload && payload.role) || '').trim().toLowerCase();

  if (!id) {
    throw createAppError('VALIDATION', 'ID anggota wajib diisi.');
  }
  if (nama.length < 2) {
    throw createAppError('VALIDATION', 'Nama anggota minimal 2 karakter.');
  }
  if (ALLOWED_ROLES.indexOf(role) === -1) {
    throw createAppError('VALIDATION', 'Peran harus "admin" atau "anggota".');
  }

  return withScriptLock(function () {
    var target = dbFindById('Users', id);
    if (!target) {
      throw createAppError('NOT_FOUND', 'Anggota tidak ditemukan.');
    }

    // Cegah sistem kehilangan admin aktif terakhir.
    if (target.role === 'admin' && target.aktif === 'true' && role !== 'admin') {
      var allUsers = dbList('Users');
      if (countActiveAdmins(allUsers) <= 1) {
        throw createAppError(
          'VALIDATION',
          'Tidak dapat mengubah peran karena harus ada minimal satu admin aktif.'
        );
      }
    }

    var updated = dbUpdate('Users', id, {
      nama: nama,
      role: role
    }, ctx.user.id);

    dbWriteLog(ctx.user.id, 'update', 'Users', id, {
      nama: nama,
      role: role
    });

    return {
      item: toPublicUser(updated)
    };
  });
}

/**
 * Action: anggota.toggleActive (khusus admin)
 */
function handleAnggotaToggleActive(payload, ctx) {
  var id = String((payload && payload.id) || '').trim();
  if (!id) {
    throw createAppError('VALIDATION', 'ID anggota wajib diisi.');
  }
  if (id === ctx.user.id) {
    throw createAppError('VALIDATION', 'Anda tidak dapat menonaktifkan akun sendiri.');
  }

  return withScriptLock(function () {
    var target = dbFindById('Users', id);
    if (!target) {
      throw createAppError('NOT_FOUND', 'Anggota tidak ditemukan.');
    }

    var nextActive = target.aktif !== 'true';
    if (!nextActive && target.role === 'admin') {
      var allUsers = dbList('Users');
      if (countActiveAdmins(allUsers) <= 1) {
        throw createAppError(
          'VALIDATION',
          'Tidak dapat menonaktifkan admin aktif terakhir.'
        );
      }
    }

    var updated = dbUpdate('Users', id, {
      aktif: nextActive ? 'true' : 'false'
    }, ctx.user.id);

    var driveSync = syncMemberFolderAccess(target.email, nextActive);
    dbWriteLog(ctx.user.id, nextActive ? 'activate' : 'deactivate', 'Users', id, {
      email: target.email,
      aktif: nextActive
    });

    return {
      item: toPublicUser(updated),
      warning: driveSync.warning
    };
  });
}

/**
 * Action: anggota.delete (khusus admin, soft delete)
 */
function handleAnggotaDelete(payload, ctx) {
  var id = String((payload && payload.id) || '').trim();
  if (!id) {
    throw createAppError('VALIDATION', 'ID anggota wajib diisi.');
  }
  if (id === ctx.user.id) {
    throw createAppError('VALIDATION', 'Anda tidak dapat menghapus akun sendiri.');
  }

  return withScriptLock(function () {
    var target = dbFindById('Users', id);
    if (!target) {
      throw createAppError('NOT_FOUND', 'Anggota tidak ditemukan.');
    }

    if (target.role === 'admin' && target.aktif === 'true') {
      var allUsers = dbList('Users');
      if (countActiveAdmins(allUsers) <= 1) {
        throw createAppError(
          'VALIDATION',
          'Tidak dapat menghapus admin aktif terakhir.'
        );
      }
    }

    dbUpdate('Users', id, {
      aktif: 'false',
      deleted: 'true'
    }, ctx.user.id);

    var driveSync = syncMemberFolderAccess(target.email, false);
    dbWriteLog(ctx.user.id, 'delete', 'Users', id, {
      email: target.email
    });

    return {
      deleted: true,
      id: id,
      warning: driveSync.warning
    };
  });
}
