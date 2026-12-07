/**
 * Konstanta dan label tampilan untuk modul Persuratan & Disposisi.
 */

export const JENIS_TABS = [
  { key: 'masuk', label: 'Surat Masuk', shortLabel: 'Surat Masuk' },
  { key: 'keluar', label: 'Surat Keluar', shortLabel: 'Surat Keluar' },
  { key: 'sk', label: 'SK', shortLabel: 'Surat Keputusan (SK)' },
  { key: 'nota_dinas', label: 'Nota Dinas', shortLabel: 'Nota Dinas' },
  { key: 'surat_tugas', label: 'Surat Tugas', shortLabel: 'Surat Tugas' }
];

export const JENIS_LABEL_MAP = {
  masuk: 'Surat Masuk',
  keluar: 'Surat Keluar',
  sk: 'Surat Keputusan (SK)',
  nota_dinas: 'Nota Dinas',
  surat_tugas: 'Surat Tugas'
};

export const SIFAT_OPTIONS = ['Biasa', 'Segera', 'Sangat Segera', 'Rahasia'];

export const INSTRUKSI_CEPAT = [
  'Tindak lanjuti',
  'Hadiri',
  'Siapkan bahan',
  'Buat konsep balasan',
  'Koordinasikan',
  'Untuk diketahui'
];

export const BULAN_OPTIONS = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' }
];

export function getSuratStatusInfo(status) {
  switch (status) {
    case 'terlaksana':
      return { label: 'Terlaksana', badgeClass: 'badge badge-terlaksana' };
    case 'dalam_proses':
      return { label: 'Dalam Proses', badgeClass: 'badge badge-proses' };
    case 'didisposisi':
      return { label: 'Didisposisi', badgeClass: 'badge badge-didisposisi' };
    default:
      return { label: 'Belum Terlaksana', badgeClass: 'badge badge-belum' };
  }
}

export function getDisposisiStatusInfo(status) {
  switch (status) {
    case 'selesai':
      return { label: 'Selesai', badgeClass: 'badge badge-terlaksana' };
    case 'proses':
      return { label: 'Proses', badgeClass: 'badge badge-proses' };
    default:
      return { label: 'Belum Dikerjakan', badgeClass: 'badge badge-belum' };
  }
}

export function getAsalTujuanLabel(jenis) {
  if (jenis === 'masuk') return 'Asal Surat';
  if (jenis === 'keluar') return 'Tujuan Surat';
  if (jenis === 'sk') return 'Unit Penerbit / Asal (opsional)';
  if (jenis === 'nota_dinas') return 'Asal / Tujuan (opsional)';
  return 'Asal / Tujuan Penugasan (opsional)';
}
