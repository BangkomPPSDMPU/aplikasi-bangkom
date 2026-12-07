// Aturan yang diperbaiki setelah review Fase 0. Backend dimuat apa adanya, layanan Google ditiru.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function load(file, globals) {
  const box = {
    createAppError: (code, message) => Object.assign(new Error(message), { appCode: code }),
    ...globals
  };
  vm.runInNewContext(fs.readFileSync(new URL(`../backend/${file}`, import.meta.url), 'utf8'), box);
  return box;
}

function anggota(users) {
  return load('Anggota.js', {
    withScriptLock: (fn) => fn(),
    dbList: () => users,
    dbFindById: (_, id) => users.find((u) => u.id === id),
    dbUpdate: (_, id, patch) => ({ ...users.find((u) => u.id === id), ...patch }),
    dbWriteLog: () => {},
    toPublicUser: (u) => u,
    syncMemberFolderAccess: () => ({ ok: true, warning: '' })
  });
}

const A = { id: 'a', role: 'admin', aktif: 'true' };
const B = { id: 'b', role: 'admin', aktif: 'false' };

test('admin aktif terakhir tidak bisa diturunkan', () => {
  assert.throws(
    () => anggota([A, B]).handleAnggotaUpdate({ id: 'a', nama: 'Aa', role: 'anggota' }, { user: A }),
    { appCode: 'VALIDATION' }
  );
});

test('admin nonaktif boleh diturunkan walau admin aktif tinggal satu', () => {
  const res = anggota([A, B]).handleAnggotaUpdate({ id: 'b', nama: 'Bb', role: 'anggota' }, { user: A });
  assert.equal(res.item.role, 'anggota');
});

test('akun dinonaktifkan atau dihapus membuat sesi berakhir (UNAUTHORIZED)', () => {
  for (const code of ['FORBIDDEN', 'NOT_REGISTERED']) {
    const box = load('Auth.js', {});
    box.verifySessionToken = () => ({ email: 'x@uji.test' });
    box.assertRegisteredAndActive = () => { throw box.createAppError(code, 'ditolak'); };
    assert.throws(() => box.authenticateSession('t'), { appCode: 'UNAUTHORIZED', message: 'ditolak' });
  }
});

test('setup menolak folder utama yang sudah dibagikan', () => {
  const box = load('Drive.js', { DriveApp: { Access: { PRIVATE: 'PRIVATE' } } });
  const user = (email) => ({ getEmail: () => email });
  const folder = (viewers, access) => ({
    getName: () => 'Aplikasi Bangkom',
    getOwner: () => user('bangkom@uji.test'),
    getEditors: () => [],
    getViewers: () => viewers.map(user),
    getSharingAccess: () => access
  });
  box.assertFolderPrivate(folder([], 'PRIVATE'));
  assert.throws(() => box.assertFolderPrivate(folder(['lain@uji.test'], 'PRIVATE')), /sudah dibagikan/);
  assert.throws(() => box.assertFolderPrivate(folder([], 'ANYONE_WITH_LINK')), /sudah dibagikan/);
});

test('waktu login terakhir hanya dikirim ke admin, memakai log login terbaru', () => {
  const box = anggota([]);
  const log = (aksi, id, waktu) => ({ aksi, entitas_id: id, created_at: waktu });
  box.dbList = (sheet) => (sheet === 'Users'
    ? [{ id: 'a', created_at: '1' }, { id: 'b', created_at: '2' }]
    : [log('login', 'a', '2026-12-07T10:00:00+07:00'), log('login', 'a', '2026-12-07T09:00:00+07:00'),
       log('update', 'a', '2026-12-08T00:00:00+07:00')]);
  box.toPublicUser = (u) => ({ id: u.id });
  const admin = box.handleAnggotaList({}, { user: { role: 'admin' } }).items;
  assert.deepEqual([...admin.map((u) => u.terakhir_login)], ['2026-12-07T10:00:00+07:00', '']);
  const biasa = box.handleAnggotaList({}, { user: { role: 'anggota' } }).items;
  assert.equal('terakhir_login' in biasa[0], false);
});
