import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { ErrorBanner, SkeletonTable } from '../../components/Feedback.jsx';

export default function BerandaPage() {
  const { user } = useAuth();
  const [anggota, setAnggota] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('anggota.list');
      setAnggota(data.items || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat ringkasan anggota.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const totalAktif = anggota.filter((a) => a.aktif).length;
  const totalAdmin = anggota.filter((a) => a.aktif && a.role === 'admin').length;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Selamat datang, {user?.nama}</h1>
          <p className="page-subtitle">
            Fondasi aplikasi sudah aktif. Anda dapat memverifikasi koneksi dan mengelola anggota tim.
          </p>
        </div>
        {user?.role === 'admin' && (
          <Link to="/anggota" className="btn btn-primary">
            <Users size={16} aria-hidden="true" />
            Kelola Anggota
          </Link>
        )}
      </div>

      <ErrorBanner message={error} onRetry={loadSummary} />

      <div className="metrics-row">
        <div className="metric-box">
          <p className="metric-label">Anggota Aktif</p>
          <p className="metric-value">{loading ? '...' : totalAktif}</p>
          <p className="metric-hint">Dari total {anggota.length} akun terdaftar</p>
        </div>
        <div className="metric-box">
          <p className="metric-label">Admin Aktif</p>
          <p className="metric-value">{loading ? '...' : totalAdmin}</p>
          <p className="metric-hint">Memiliki akses menu Kelola Anggota</p>
        </div>
        <div className="metric-box">
          <p className="metric-label">Status Koneksi</p>
          <p className="metric-value">{error ? 'Gangguan' : 'Terhubung'}</p>
          <p className="metric-hint">Sesi login berlaku 7 hari</p>
        </div>
      </div>

      <section className="panel" aria-labelledby="daftar-tim-title">
        <div className="panel-header">
          <h2 id="daftar-tim-title" className="panel-title">
            Anggota Terdaftar
          </h2>
        </div>
        {loading ? (
          <SkeletonTable rows={4} cols={3} />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th>Peran</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {anggota.map((item) => (
                <tr key={item.id}>
                  <td>{item.nama}</td>
                  <td>{item.email}</td>
                  <td>
                    <span className={item.role === 'admin' ? 'badge badge-admin' : 'badge badge-anggota'}>
                      {item.role === 'admin' ? 'Admin' : 'Anggota'}
                    </span>
                  </td>
                  <td>
                    <span className={item.aktif ? 'badge badge-aktif' : 'badge badge-nonaktif'}>
                      {item.aktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
