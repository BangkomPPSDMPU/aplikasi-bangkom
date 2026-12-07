import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

/**
 * Memuat langsung file backend Apps Script (Db.js & Auth.js) ke dalam sandbox Node
 * dengan tiruan (mock) ringan untuk Utilities dan PropertiesService.
 * Tujuannya agar tes benar-benar menguji kode backend yang akan di-deploy.
 */
function loadBackendSandbox(initialProps = {}) {
  const props = {
    SESSION_SECRET: 'rahasia-pengujian-bangkom-yang-panjang-dan-acak',
    GOOGLE_CLIENT_ID: '123456-test.apps.googleusercontent.com',
    ...initialProps
  };

  const sandbox = {
    console,
    Date,
    JSON,
    Math,
    Number,
    Object,
    String,
    Error,
    RegExp,
    Array,
    Boolean,
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperty: (k) => (k in props ? props[k] : null),
          setProperty: (k, v) => {
            props[k] = String(v);
          }
        };
      }
    },
    Utilities: {
      Charset: { UTF_8: 'UTF_8' },
      base64EncodeWebSafe(input) {
        const buf = Buffer.isBuffer(input)
          ? input
          : Array.isArray(input)
            ? Buffer.from(input.map((b) => (b < 0 ? b + 256 : b)))
            : Buffer.from(String(input), 'utf8');
        return buf.toString('base64url');
      },
      base64DecodeWebSafe(str) {
        const buf = Buffer.from(str, 'base64url');
        return Array.from(buf);
      },
      newBlob(bytes) {
        const buf = Buffer.from(bytes);
        return {
          getDataAsString: () => buf.toString('utf8')
        };
      },
      computeHmacSha256Signature(value, key) {
        const digest = crypto
          .createHmac('sha256', String(key))
          .update(String(value), 'utf8')
          .digest();
        return Array.from(digest);
      }
    }
  };

  vm.createContext(sandbox);

  const dbCode = fs.readFileSync(path.resolve('backend/Db.js'), 'utf8');
  const authCode = fs.readFileSync(path.resolve('backend/Auth.js'), 'utf8');
  vm.runInContext(dbCode, sandbox, { filename: 'backend/Db.js' });
  vm.runInContext(authCode, sandbox, { filename: 'backend/Auth.js' });

  return sandbox;
}

test('Token sesi HMAC valid dibuat dan lolos verifikasi dalam masa 7 hari', () => {
  const ctx = loadBackendSandbox();
  const start = Date.UTC(2026, 11, 7, 4, 0, 0);
  const token = ctx.createSessionToken('Admin@Contoh.id', start);

  const verified = ctx.verifySessionToken(token, start + 6 * 24 * 60 * 60 * 1000);
  assert.equal(verified.email, 'admin@contoh.id');
  assert.equal(verified.exp, start + 7 * 24 * 60 * 60 * 1000);
});

test('Token sesi ditolak jika sudah lewat 7 hari (kedaluwarsa)', () => {
  const ctx = loadBackendSandbox();
  const start = Date.UTC(2026, 11, 7, 4, 0, 0);
  const token = ctx.createSessionToken('anggota@contoh.id', start);

  assert.throws(
    () => ctx.verifySessionToken(token, start + 7 * 24 * 60 * 60 * 1000 + 1),
    (err) => err.appCode === 'UNAUTHORIZED'
  );
});

test('Token sesi ditolak jika payload dimodifikasi pihak lain', () => {
  const ctx = loadBackendSandbox();
  const start = Date.UTC(2026, 11, 7, 4, 0, 0);
  const token = ctx.createSessionToken('anggota@contoh.id', start);
  const [, sig] = token.split('.');

  const fakePayload = Buffer.from(
    JSON.stringify({ email: 'admin@contoh.id', exp: start + 999999999 })
  ).toString('base64url');

  assert.throws(
    () => ctx.verifySessionToken(`${fakePayload}.${sig}`, start + 1000),
    (err) => err.appCode === 'UNAUTHORIZED'
  );
});

test('Token sesi kosong atau rusak ditolak dengan UNAUTHORIZED', () => {
  const ctx = loadBackendSandbox();
  for (const badToken of ['', null, 'tidak-ada-titik', 'a.b.c']) {
    assert.throws(
      () => ctx.verifySessionToken(badToken),
      (err) => err.appCode === 'UNAUTHORIZED'
    );
  }
});

test('sanitizeCellValue mencegah eksekusi formula di Google Sheets', () => {
  const ctx = loadBackendSandbox();
  assert.equal(ctx.sanitizeCellValue('=SUM(A1:A10)'), "'=SUM(A1:A10)");
  assert.equal(ctx.sanitizeCellValue('+628123456789'), "'+628123456789");
  assert.equal(ctx.sanitizeCellValue('-100'), "'-100");
  assert.equal(ctx.sanitizeCellValue('@IMPORTXML'), "'@IMPORTXML");
  assert.equal(ctx.sanitizeCellValue('Surat Biasa 2026'), 'Surat Biasa 2026');
  assert.equal(ctx.sanitizeCellValue(''), '');
  assert.equal(ctx.sanitizeCellValue(null), '');
});

test('Validasi dan normalisasi email bekerja benar', () => {
  const ctx = loadBackendSandbox();
  assert.equal(ctx.normalizeEmail('  Nama.User@Gmail.COM '), 'nama.user@gmail.com');
  assert.equal(ctx.isValidEmail('nama@gmail.com'), true);
  assert.equal(ctx.isValidEmail('bukan-email'), false);
  assert.equal(ctx.isValidEmail(''), false);
});
