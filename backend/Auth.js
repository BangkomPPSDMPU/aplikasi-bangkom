/**
 * Autentikasi Google Identity Services & manajemen token sesi 7 hari.
 * - ID token Google diverifikasi hanya saat login melalui endpoint tokeninfo.
 * - Setelah login, backend menerbitkan token sesi bertanda tangan HMAC-SHA256.
 * - Setiap request berikutnya memverifikasi signature sesi, masa berlaku,
 *   keberadaan di whitelist Users, dan status aktif.
 */

var SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

function base64UrlEncodeBytes(bytes) {
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function base64UrlEncodeText(text) {
  return Utilities.base64EncodeWebSafe(text, Utilities.Charset.UTF_8).replace(/=+$/, '');
}

function base64UrlDecodeText(encoded) {
  var padded = encoded;
  while (padded.length % 4 !== 0) {
    padded += '=';
  }
  var bytes = Utilities.base64DecodeWebSafe(padded);
  return Utilities.newBlob(bytes).getDataAsString('UTF-8');
}

/**
 * Perbandingan string waktu konstan agar tahan terhadap timing attack.
 */
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getSessionSecret() {
  var secret = getProp('SESSION_SECRET');
  if (!secret) {
    throw createAppError(
      'SERVER',
      'SESSION_SECRET belum tersedia. Jalankan setup() di Apps Script terlebih dahulu.'
    );
  }
  return secret;
}

/**
 * Membuat token sesi bertanda tangan HMAC-SHA256 berlaku 7 hari.
 */
function createSessionToken(email, nowMs) {
  var current = typeof nowMs === 'number' ? nowMs : Date.now();
  var payload = {
    email: normalizeEmail(email),
    exp: current + SESSION_DURATION_MS
  };
  var payloadPart = base64UrlEncodeText(JSON.stringify(payload));
  var signatureBytes = Utilities.computeHmacSha256Signature(
    payloadPart,
    getSessionSecret(),
    Utilities.Charset.UTF_8
  );
  var sigPart = base64UrlEncodeBytes(signatureBytes);
  return payloadPart + '.' + sigPart;
}

/**
 * Memverifikasi tanda tangan dan masa berlaku token sesi.
 * Mengembalikan { email, exp } jika valid, atau melempar AppError UNAUTHORIZED.
 */
function verifySessionToken(token, nowMs) {
  if (!token || typeof token !== 'string') {
    throw createAppError('UNAUTHORIZED', 'Sesi tidak ditemukan. Silakan masuk kembali.');
  }

  var parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw createAppError('UNAUTHORIZED', 'Format sesi tidak valid. Silakan masuk kembali.');
  }

  var payloadPart = parts[0];
  var providedSig = parts[1];

  var expectedBytes = Utilities.computeHmacSha256Signature(
    payloadPart,
    getSessionSecret(),
    Utilities.Charset.UTF_8
  );
  var expectedSig = base64UrlEncodeBytes(expectedBytes);

  if (!safeEqual(providedSig, expectedSig)) {
    throw createAppError('UNAUTHORIZED', 'Sesi tidak valid. Silakan masuk kembali.');
  }

  var payload;
  try {
    payload = JSON.parse(base64UrlDecodeText(payloadPart));
  } catch (e) {
    throw createAppError('UNAUTHORIZED', 'Data sesi rusak. Silakan masuk kembali.');
  }

  var current = typeof nowMs === 'number' ? nowMs : Date.now();
  if (!payload.email || typeof payload.exp !== 'number' || payload.exp <= current) {
    throw createAppError('UNAUTHORIZED', 'Sesi Anda telah berakhir. Silakan masuk kembali.');
  }

  return {
    email: normalizeEmail(payload.email),
    exp: payload.exp
  };
}

/**
 * Memverifikasi ID token Google lewat endpoint tokeninfo.
 */
function verifyGoogleIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw createAppError('VALIDATION', 'Token login Google tidak ditemukan.');
  }

  var expectedClientId = getProp('GOOGLE_CLIENT_ID');
  if (!expectedClientId) {
    throw createAppError(
      'SERVER',
      'GOOGLE_CLIENT_ID belum diatur di Script Properties.'
    );
  }

  var url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken);
  var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) {
    throw createAppError('UNAUTHORIZED', 'Verifikasi akun Google gagal. Silakan coba masuk lagi.');
  }

  var info = JSON.parse(resp.getContentText());
  var validIssuer =
    info.iss === 'https://accounts.google.com' || info.iss === 'accounts.google.com';
  var emailVerified = info.email_verified === true || info.email_verified === 'true';
  var expMs = Number(info.exp) * 1000;

  if (info.aud !== expectedClientId || !validIssuer || !emailVerified || !expMs || expMs <= Date.now()) {
    throw createAppError('UNAUTHORIZED', 'Token akun Google tidak valid atau sudah kedaluwarsa.');
  }

  return {
    email: normalizeEmail(info.email),
    name: info.name || '',
    picture: info.picture || ''
  };
}

function findUserByEmail(email) {
  var target = normalizeEmail(email);
  var users = dbList('Users');
  for (var i = 0; i < users.length; i++) {
    if (normalizeEmail(users[i].email) === target) {
      return users[i];
    }
  }
  return null;
}

function toPublicUser(user) {
  var prefEmail = {};
  if (user.pref_email) {
    try {
      prefEmail = JSON.parse(user.pref_email);
    } catch (e) {
      prefEmail = {};
    }
  }
  return {
    id: user.id,
    nama: user.nama,
    email: user.email,
    role: user.role,
    aktif: user.aktif === 'true',
    foto_url: user.foto_url || '',
    pref_email: prefEmail,
    created_at: user.created_at,
    updated_at: user.updated_at
  };
}

/**
 * Memastikan user ada di whitelist dan statusnya aktif.
 */
function assertRegisteredAndActive(email) {
  var user = findUserByEmail(email);
  if (!user) {
    throw createAppError(
      'NOT_REGISTERED',
      'Akun Anda belum terdaftar, hubungi admin Bangkom.'
    );
  }
  if (user.aktif !== 'true') {
    throw createAppError(
      'FORBIDDEN',
      'Akun Anda sedang dinonaktifkan, hubungi admin Bangkom.'
    );
  }
  return user;
}

/**
 * Action: auth.login
 */
function handleLogin(payload) {
  var idToken = payload && payload.idToken;
  var googleProfile = verifyGoogleIdToken(idToken);
  var user = assertRegisteredAndActive(googleProfile.email);

  // Perbarui foto profil Google jika berubah.
  if (googleProfile.picture && googleProfile.picture !== user.foto_url) {
    user = dbUpdate('Users', user.id, { foto_url: googleProfile.picture }, user.id);
  }

  var sessionToken = createSessionToken(user.email);
  // Dikunci supaya dua login bersamaan tidak menimpa baris log yang sama.
  withScriptLock(function () {
    dbWriteLog(user.id, 'login', 'Users', user.id, 'Masuk ke aplikasi');
  });

  return {
    session: sessionToken,
    user: toPublicUser(user)
  };
}

/**
 * Middleware autentikasi untuk semua action selain auth.login.
 */
function authenticateSession(sessionToken) {
  var session = verifySessionToken(sessionToken);
  var user;
  try {
    user = assertRegisteredAndActive(session.email);
  } catch (err) {
    // Dihapus/dinonaktifkan = sesi berakhir; beda dengan FORBIDDEN karena peran.
    if (err.appCode === 'NOT_REGISTERED' || err.appCode === 'FORBIDDEN') {
      throw createAppError('UNAUTHORIZED', err.message);
    }
    throw err;
  }
  return {
    user: user,
    session: session
  };
}

/**
 * Action: auth.me
 */
function handleAuthMe(payload, ctx) {
  return {
    user: toPublicUser(ctx.user),
    session_exp: ctx.session.exp
  };
}
