/**
 * Pintu masuk utama Web App Google Apps Script.
 *
 * Pola penghindaran CORS Apps Script:
 * Frontend mengirim HTTP POST dengan header Content-Type: text/plain
 * dan body berupa string JSON {"action":"...","session":"...","payload":{}}.
 * Browser menganggap text/plain sebagai simple request sehingga tidak mengirim
 * preflight OPTIONS yang tidak didukung oleh Apps Script Web App.
 */

var ROUTES = {
  'auth.login': { handler: handleLogin, minRole: null },
  'auth.me': { handler: handleAuthMe, minRole: 'anggota' },
  'anggota.list': { handler: handleAnggotaList, minRole: 'anggota' },
  'anggota.create': { handler: handleAnggotaCreate, minRole: 'admin' },
  'anggota.update': { handler: handleAnggotaUpdate, minRole: 'admin' },
  'anggota.toggleActive': { handler: handleAnggotaToggleActive, minRole: 'admin' },
  'anggota.delete': { handler: handleAnggotaDelete, minRole: 'admin' }
};

function hasRequiredRole(userRole, minRole) {
  if (!minRole) {
    return true;
  }
  if (minRole === 'anggota') {
    return userRole === 'anggota' || userRole === 'admin';
  }
  if (minRole === 'admin') {
    return userRole === 'admin';
  }
  return false;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Endpoint GET ringan untuk mengecek apakah Web App sudah aktif.
 */
function doGet() {
  return jsonResponse({
    ok: true,
    data: {
      app: 'Aplikasi Bangkom API',
      fase: 0,
      status: 'aktif'
    }
  });
}

/**
 * Satu-satunya endpoint POST untuk semua action API.
 */
function doPost(e) {
  try {
    var rawBody = e && e.postData && e.postData.contents;
    if (!rawBody) {
      throw createAppError('VALIDATION', 'Permintaan kosong.');
    }

    var req;
    try {
      req = JSON.parse(rawBody);
    } catch (parseErr) {
      throw createAppError('VALIDATION', 'Format JSON permintaan tidak valid.');
    }

    var action = req && req.action;
    if (!action || !Object.prototype.hasOwnProperty.call(ROUTES, action)) {
      throw createAppError('NOT_FOUND', 'Aksi tidak dikenali.');
    }

    var route = ROUTES[action];
    var ctx = null;

    if (route.minRole !== null) {
      ctx = authenticateSession(req.session);
      if (!hasRequiredRole(ctx.user.role, route.minRole)) {
        throw createAppError(
          'FORBIDDEN',
          'Anda tidak memiliki hak akses untuk tindakan ini.'
        );
      }
    }

    var data = route.handler(req.payload || {}, ctx);
    return jsonResponse({
      ok: true,
      data: data
    });
  } catch (err) {
    if (err && err.appCode) {
      return jsonResponse({
        ok: false,
        error: {
          code: err.appCode,
          message: err.message
        }
      });
    }

    Logger.log('Server error: ' + (err && err.stack ? err.stack : err));
    return jsonResponse({
      ok: false,
      error: {
        code: 'SERVER',
        message: 'Terjadi kesalahan pada server. Silakan coba lagi.'
      }
    });
  }
}
