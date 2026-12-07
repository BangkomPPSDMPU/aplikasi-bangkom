// Tes unit logika inti Fase 1: status terlaksana, deadline/terlambat,
// hak akses disposisi (Selesai/Buka Kembali), hak hapus dokumen/file, dan validasi upload.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function createMemoryBackend(seed = {}) {
  let seq = 1;
  const tables = {
    Users: [],
    Surat: [],
    SuratFile: [],
    Disposisi: [],
    TindakLanjut: [],
    Komentar: [],
    LogAktivitas: [],
    Pengaturan: [{ id: 'p1', kunci: 'max_upload_mb', nilai: '20', deleted: 'false' }],
    ...seed
  };
  const archivedDriveIds = [];

  const box = {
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
    Logger: { log: () => {} },
    Utilities: {
      getUuid: () => `uuid-${seq++}`,
      base64Decode: (b64) => Array.from(Buffer.from(b64, 'base64'))
    },
    withScriptLock: (fn) => fn(),
    dbList: (sheet, opts = {}) => {
      const rows = tables[sheet] || [];
      return opts.includeDeleted ? rows.slice() : rows.filter((r) => r.deleted !== 'true');
    },
    dbFindById: (sheet, id, opts = {}) => {
      const rows = box.dbList(sheet, opts);
      return rows.find((r) => r.id === id) || null;
    },
    dbInsert: (sheet, data, actorId) => {
      const rec = {
        id: data.id || `id-${seq++}`,
        created_at: '2026-12-07T09:00:00+07:00',
        created_by: actorId || 'system',
        updated_at: '2026-12-07T09:00:00+07:00',
        updated_by: actorId || 'system',
        deleted: 'false',
        ...data
      };
      if (!tables[sheet]) tables[sheet] = [];
      tables[sheet].push(rec);
      return rec;
    },
    dbUpdate: (sheet, id, patch, actorId) => {
      const list = tables[sheet] || [];
      const idx = list.findIndex((r) => r.id === id);
      if (idx === -1) {
        throw box.createAppError('NOT_FOUND', 'Data tidak ditemukan.');
      }
      list[idx] = {
        ...list[idx],
        ...patch,
        updated_at: '2026-12-07T10:00:00+07:00',
        updated_by: actorId || 'system'
      };
      return list[idx];
    },
    dbWriteLog: (userId, aksi, entitas, entitasId, detail) => {
      box.dbInsert('LogAktivitas', {
        user_id: userId,
        aksi,
        entitas,
        entitas_id: entitasId,
        detail: typeof detail === 'string' ? detail : JSON.stringify(detail || {})
      }, userId);
    },
    moveFileToArchive: (driveId) => {
      archivedDriveIds.push(driveId);
      return { ok: true, warning: '' };
    }
  };

  vm.createContext(box);
  for (const file of ['Db.js', 'Drive.js', 'Surat.js', 'Disposisi.js']) {
    const code = fs.readFileSync(new URL(`../backend/${file}`, import.meta.url), 'utf8');
    vm.runInContext(code, box, { filename: `backend/${file}` });
  }

  // Kembalikan mock DB di atas fungsi Db.js yang butuh SpreadsheetApp.
  box.withScriptLock = (fn) => fn();
  box.dbList = (sheet, opts = {}) => {
    const rows = tables[sheet] || [];
    return opts.includeDeleted ? rows.slice() : rows.filter((r) => r.deleted !== 'true');
  };
  box.dbFindById = (sheet, id, opts = {}) => {
    const rows = box.dbList(sheet, opts);
    return rows.find((r) => r.id === id) || null;
  };
  box.dbInsert = (sheet, data, actorId) => {
    const rec = {
      id: data.id || `id-${seq++}`,
      created_at: '2026-12-07T09:00:00+07:00',
      created_by: actorId || 'system',
      updated_at: '2026-12-07T09:00:00+07:00',
      updated_by: actorId || 'system',
      deleted: 'false',
      ...data
    };
    if (!tables[sheet]) tables[sheet] = [];
    tables[sheet].push(rec);
    return rec;
  };
  box.dbUpdate = (sheet, id, patch, actorId) => {
    const list = tables[sheet] || [];
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) {
      throw box.createAppError('NOT_FOUND', 'Data tidak ditemukan.');
    }
    list[idx] = {
      ...list[idx],
      ...patch,
      updated_at: '2026-12-07T10:00:00+07:00',
      updated_by: actorId || 'system'
    };
    return list[idx];
  };
  box.dbWriteLog = (userId, aksi, entitas, entitasId, detail) => {
    box.dbInsert('LogAktivitas', {
      user_id: userId,
      aksi,
      entitas,
      entitas_id: entitasId,
      detail: typeof detail === 'string' ? detail : JSON.stringify(detail || {})
    }, userId);
  };
  box.moveFileToArchive = (driveId) => {
    archivedDriveIds.push(driveId);
    return { ok: true, warning: '' };
  };
  box.todayWibYmd = () => '2026-12-07';

  return { box, tables, archivedDriveIds };
}

const ADMIN = { id: 'u-admin', nama: 'Admin', role: 'admin', aktif: 'true', deleted: 'false' };
const BUDI = { id: 'u-budi', nama: 'Budi', role: 'anggota', aktif: 'true', deleted: 'false' };
const CITRA = { id: 'u-citra', nama: 'Citra', role: 'anggota', aktif: 'true', deleted: 'false' };

test('Status terlaksana & terlambat untuk dokumen tanpa disposisi', () => {
  const { box } = createMemoryBackend();
  const sBelum = { deadline: '2026-12-06', terlaksana_manual: 'false' };
  const r1 = box.computeSuratStatus(sBelum, [], '2026-12-07');
  assert.equal(r1.status, 'belum_terlaksana');
  assert.equal(r1.terlaksana, false);
  assert.equal(r1.terlambat, true);
  assert.equal(r1.effective_deadline, '2026-12-06');

  // Deadline sama dengan hari ini belum dianggap lewat.
  const rHariIni = box.computeSuratStatus({ deadline: '2026-12-07', terlaksana_manual: 'false' }, [], '2026-12-07');
  assert.equal(rHariIni.terlambat, false);

  // Jika sudah ditandai terlaksana manual, tidak terlambat lagi.
  const rSelesai = box.computeSuratStatus({ deadline: '2026-12-01', terlaksana_manual: 'true' }, [], '2026-12-07');
  assert.equal(rSelesai.status, 'terlaksana');
  assert.equal(rSelesai.terlaksana, true);
  assert.equal(rSelesai.terlambat, false);
});

test('Status terlaksana, deadline efektif, dan terlambat mengikuti disposisi', () => {
  const { box } = createMemoryBackend();

  // Deadline dokumen kosong -> pakai deadline terdekat disposisi belum Selesai.
  const r1 = box.computeSuratStatus(
    { deadline: '', terlaksana_manual: 'false' },
    [
      { status: 'belum_dikerjakan', deadline: '2026-12-10', deleted: 'false' },
      { status: 'proses', deadline: '2026-12-05', deleted: 'false' }
    ],
    '2026-12-07'
  );
  assert.equal(r1.status, 'dalam_proses');
  assert.equal(r1.terlaksana, false);
  assert.equal(r1.effective_deadline, '2026-12-05');
  assert.equal(r1.terlambat, true);

  // Deadline dokumen belum lewat, tapi ada disposisi belum Selesai yang lewat -> tetap terlambat,
  // kolom deadline tetap menampilkan deadline dokumen.
  const r2 = box.computeSuratStatus(
    { deadline: '2026-12-20', terlaksana_manual: 'false' },
    [{ status: 'belum_dikerjakan', deadline: '2026-12-04', deleted: 'false' }],
    '2026-12-07'
  );
  assert.equal(r2.status, 'didisposisi');
  assert.equal(r2.effective_deadline, '2026-12-20');
  assert.equal(r2.terlambat, true);

  // Disposisi yang lewat sudah Selesai -> tidak terlambat.
  const r3 = box.computeSuratStatus(
    { deadline: '2026-12-20', terlaksana_manual: 'false' },
    [
      { status: 'selesai', deadline: '2026-12-01', deleted: 'false' },
      { status: 'proses', deadline: '2026-12-15', deleted: 'false' }
    ],
    '2026-12-07'
  );
  assert.equal(r3.status, 'dalam_proses');
  assert.equal(r3.terlambat, false);

  // Semua disposisi selesai -> status Terlaksana.
  const r4 = box.computeSuratStatus(
    { deadline: '2026-12-01', terlaksana_manual: 'false' },
    [{ status: 'selesai', deadline: '2026-12-01', deleted: 'false' }],
    '2026-12-07'
  );
  assert.equal(r4.status, 'terlaksana');
  assert.equal(r4.terlaksana, true);
  assert.equal(r4.terlambat, false);
});

test('Toggle terlaksana manual ditolak pada dokumen yang sudah didisposisikan', () => {
  const { box } = createMemoryBackend({
    Users: [ADMIN, BUDI],
    Surat: [{ id: 's1', jenis: 'masuk', nomor_surat: '01', terlaksana_manual: 'false', deleted: 'false' }],
    Disposisi: [{ id: 'd1', surat_id: 's1', penerima_id: BUDI.id, status: 'belum_dikerjakan', deleted: 'false' }]
  });

  assert.throws(
    () => box.handleSuratToggleTerlaksana({ id: 's1', terlaksana: true }, { user: BUDI }),
    { appCode: 'VALIDATION' }
  );
});

test('Penentuan tahun dan peringatan nomor surat duplikat saat membuat dokumen', () => {
  const { box } = createMemoryBackend({ Users: [ADMIN, BUDI] });

  // Surat Masuk: tahun dari tanggal_terima_kirim
  const sm1 = box.handleSuratCreate({
    jenis: 'masuk',
    nomor_surat: 'UM.001/2025',
    tanggal_surat: '2025-12-30',
    tanggal_terima_kirim: '2026-01-03',
    asal_tujuan: 'BPSDMP',
    perihal: 'Undangan'
  }, { user: BUDI });
  assert.equal(sm1.item.tahun, '2026');
  assert.equal(sm1.warning, '');

  // Nomor surat sama di jenis dan tahun sama -> tetap tersimpan dengan peringatan
  const sm2 = box.handleSuratCreate({
    jenis: 'masuk',
    nomor_surat: 'UM.001/2025',
    tanggal_surat: '2026-01-04',
    tanggal_terima_kirim: '2026-01-05',
    asal_tujuan: 'BPSDMP',
    perihal: 'Undangan Susulan'
  }, { user: BUDI });
  assert.match(sm2.warning, /sudah pernah dicatat/);

  // SK: tahun dari tanggal_surat, asal_tujuan boleh kosong
  const sk = box.handleSuratCreate({
    jenis: 'sk',
    nomor_surat: 'KP-10/2026',
    tanggal_surat: '2026-06-12',
    perihal: 'Penetapan Tim'
  }, { user: BUDI });
  assert.equal(sk.item.tahun, '2026');
  assert.equal(sk.item.tanggal_terima_kirim, '');
});

test('Hanya penerima disposisi yang boleh menandai Selesai atau membuka kembali', () => {
  const { box } = createMemoryBackend({
    Users: [ADMIN, BUDI, CITRA],
    Surat: [{ id: 's1', jenis: 'masuk', nomor_surat: '01', deleted: 'false' }],
    Disposisi: [{
      id: 'd1',
      surat_id: 's1',
      penerima_id: CITRA.id,
      status: 'belum_dikerjakan',
      created_by: BUDI.id,
      deleted: 'false'
    }]
  });

  // Anggota lain (Budi) boleh mengubah Belum Dikerjakan -> Proses
  const proses = box.handleDisposisiUpdateStatus({ id: 'd1', status: 'proses' }, { user: BUDI });
  assert.equal(proses.item.status, 'proses');

  // Anggota lain maupun admin DITOLAK menandai Selesai
  assert.throws(
    () => box.handleDisposisiUpdateStatus({ id: 'd1', status: 'selesai' }, { user: BUDI }),
    { appCode: 'FORBIDDEN' }
  );
  assert.throws(
    () => box.handleDisposisiUpdateStatus({ id: 'd1', status: 'selesai' }, { user: ADMIN }),
    { appCode: 'FORBIDDEN' }
  );

  // Penerima (Citra) BOLEH menandai Selesai
  const selesai = box.handleDisposisiUpdateStatus({ id: 'd1', status: 'selesai' }, { user: CITRA });
  assert.equal(selesai.item.status, 'selesai');
  assert.ok(selesai.item.selesai_at);

  // Anggota lain maupun admin DITOLAK membuka kembali yang sudah Selesai
  assert.throws(
    () => box.handleDisposisiUpdateStatus({ id: 'd1', status: 'proses' }, { user: BUDI }),
    { appCode: 'FORBIDDEN' }
  );
  assert.throws(
    () => box.handleDisposisiUpdateStatus({ id: 'd1', status: 'proses' }, { user: ADMIN }),
    { appCode: 'FORBIDDEN' }
  );

  // Penerima (Citra) BOLEH membuka kembali
  const dibuka = box.handleDisposisiUpdateStatus({ id: 'd1', status: 'proses' }, { user: CITRA });
  assert.equal(dibuka.item.status, 'proses');
  assert.equal(dibuka.item.selesai_at, '');
});

test('Hak ubah/hapus disposisi: hanya pembuat atau admin, dan belum Selesai', () => {
  const { box } = createMemoryBackend({
    Users: [ADMIN, BUDI, CITRA],
    Surat: [{ id: 's1', jenis: 'masuk', nomor_surat: '01', deleted: 'false' }],
    Disposisi: [
      { id: 'd1', surat_id: 's1', penerima_id: CITRA.id, status: 'proses', created_by: BUDI.id, deleted: 'false' },
      { id: 'd2', surat_id: 's1', penerima_id: CITRA.id, status: 'selesai', created_by: BUDI.id, deleted: 'false' }
    ]
  });

  // Citra (bukan pembuat dan bukan admin) ditolak menghapus d1
  assert.throws(
    () => box.handleDisposisiDelete({ id: 'd1' }, { user: CITRA }),
    { appCode: 'FORBIDDEN' }
  );

  // Disposisi yang sudah Selesai ditolak dihapus bahkan oleh admin
  assert.throws(
    () => box.handleDisposisiDelete({ id: 'd2' }, { user: ADMIN }),
    { appCode: 'VALIDATION' }
  );

  // Budi (pembuat) boleh menghapus d1
  const res = box.handleDisposisiDelete({ id: 'd1' }, { user: BUDI });
  assert.equal(res.deleted, true);
});

test('Hak hapus dokumen dan file lampiran + pengarsipan file Drive', () => {
  const { box, archivedDriveIds } = createMemoryBackend({
    Users: [ADMIN, BUDI, CITRA],
    Surat: [{ id: 's1', jenis: 'masuk', nomor_surat: '01', created_by: BUDI.id, deleted: 'false' }],
    SuratFile: [{
      id: 'f1',
      surat_id: 's1',
      drive_file_id: 'drv-1',
      nama: 'scan.pdf',
      created_by: BUDI.id,
      deleted: 'false'
    }]
  });

  // Citra bukan pencatat surat dan bukan admin -> ditolak hapus file & dokumen
  assert.throws(
    () => box.handleSuratDeleteFile({ id: 'f1' }, { user: CITRA }),
    { appCode: 'FORBIDDEN' }
  );
  assert.throws(
    () => box.handleSuratDelete({ id: 's1' }, { user: CITRA }),
    { appCode: 'FORBIDDEN' }
  );

  // Admin boleh menghapus dokumen dan file dipindahkan ke Arsip
  const delRes = box.handleSuratDelete({ id: 's1' }, { user: ADMIN });
  assert.equal(delRes.deleted, true);
  assert.deepEqual(archivedDriveIds, ['drv-1']);
});

test('Validasi upload file dan folder Tindak Lanjut unik per dokumen', () => {
  const { box } = createMemoryBackend();

  // Tolak ekstensi terlarang
  assert.throws(
    () => box.validateAndDecodeUpload('bahaya.exe', 'QUJD', 20),
    { appCode: 'VALIDATION' }
  );

  // Tolak PDF palsu (header bukan %PDF)
  const fakePdf = Buffer.from('NOT-A-PDF').toString('base64');
  assert.throws(
    () => box.validateAndDecodeUpload('palsu.pdf', fakePdf, 20),
    { appCode: 'VALIDATION' }
  );

  // Terima PDF valid
  const validPdf = Buffer.from('%PDF-1.4 contoh').toString('base64');
  const ok = box.validateAndDecodeUpload('surat/masuk:1.pdf', validPdf, 20);
  assert.equal(ok.mime, 'application/pdf');
  assert.equal(ok.nama, 'surat-masuk-1.pdf');

  // Dua dokumen dengan nomor surat sama menghasilkan nama folder berbeda dan aman
  const fA = box.buildTindakLanjutFolderName({ id: 'aaaa1111-xxxx', no_agenda: '', nomor_surat: 'UM/01:2026' });
  const fB = box.buildTindakLanjutFolderName({ id: 'bbbb2222-xxxx', no_agenda: '', nomor_surat: 'UM/01:2026' });
  assert.notEqual(fA, fB);
  assert.equal(fA.includes('/'), false);
  assert.equal(fA.includes(':'), false);
});

test('Pengelompokan Tugas Saya (terlambat, mendekati <= 3 hari, aktif, selesai)', () => {
  const { box } = createMemoryBackend();
  assert.equal(box.classifyTugasGroup({ status: 'proses', deadline: '2026-12-06' }, '2026-12-07'), 'terlambat');
  assert.equal(box.classifyTugasGroup({ status: 'belum_dikerjakan', deadline: '2026-12-07' }, '2026-12-07'), 'mendekati');
  assert.equal(box.classifyTugasGroup({ status: 'belum_dikerjakan', deadline: '2026-12-10' }, '2026-12-07'), 'mendekati');
  assert.equal(box.classifyTugasGroup({ status: 'belum_dikerjakan', deadline: '2026-12-11' }, '2026-12-07'), 'aktif');
  assert.equal(box.classifyTugasGroup({ status: 'belum_dikerjakan', deadline: '' }, '2026-12-07'), 'aktif');
  assert.equal(box.classifyTugasGroup({ status: 'selesai', deadline: '2026-12-01' }, '2026-12-07'), 'selesai');
});

test('Nama file panjang tetap diterima dan ekstensinya dipertahankan', () => {
  const { box } = createMemoryBackend();
  const pdf = Buffer.from('%PDF-1.4 contoh').toString('base64');
  const hasil = box.validateAndDecodeUpload(`${'Undangan Rapat Koordinasi '.repeat(6)}.PDF`, pdf, 20);
  assert.ok(hasil.nama.endsWith('.PDF'));
  assert.ok(hasil.nama.length <= 90);
  assert.equal(hasil.mime, 'application/pdf');
});

test('Surat keluar tetap bisa diubah walau surat masuk yang dibalas sudah dihapus', () => {
  const { box } = createMemoryBackend({
    Users: [BUDI],
    Surat: [
      { id: 'm1', jenis: 'masuk', nomor_surat: '01', deleted: 'true' },
      { id: 'k1', jenis: 'keluar', nomor_surat: '02', balasan_dari_id: 'm1', deleted: 'false' }
    ]
  });
  const isi = {
    id: 'k1', nomor_surat: '02', tanggal_surat: '2026-12-01', tanggal_terima_kirim: '2026-12-01',
    asal_tujuan: 'BPSDMP', perihal: 'Balasan', balasan_dari_id: 'm1'
  };
  assert.equal(box.handleSuratUpdate(isi, { user: BUDI }).item.balasan_dari_id, 'm1');
  // Menautkan ke dokumen terhapus yang lain tetap ditolak.
  assert.throws(
    () => box.handleSuratUpdate({ ...isi, balasan_dari_id: 'tidak-ada' }, { user: BUDI }),
    { appCode: 'VALIDATION' }
  );
});
