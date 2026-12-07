import React from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  Contact,
  FileText,
  FolderOpen,
  Home,
  LogOut,
  Mail,
  Users
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { getInitials } from '../lib/format.js';

const PAGE_TITLES = {
  '/': 'Beranda',
  '/anggota': 'Kelola Anggota'
};

const UPCOMING_MENUS = [
  { label: 'Surat Masuk & Keluar', icon: Mail, fase: 'Fase 1' },
  { label: 'Tugas Saya', icon: CheckSquare, fase: 'Fase 1' },
  { label: 'Absensi', icon: Calendar, fase: 'Fase 2' },
  { label: 'Agenda & Notulen', icon: FileText, fase: 'Fase 4' },
  { label: 'Bank Dokumen', icon: FolderOpen, fase: 'Fase 4' },
  { label: 'Pustaka Regulasi', icon: BookOpen, fase: 'Fase 4' },
  { label: 'Buku Kontak', icon: Contact, fase: 'Fase 4' }
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const currentTitle = PAGE_TITLES[location.pathname] || 'Aplikasi Bangkom';

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Navigasi utama">
        <div className="sidebar-brand">
          <h1 className="sidebar-brand-title">Aplikasi Bangkom</h1>
          <p className="sidebar-brand-sub">Portal Kerja Unit</p>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Menu Utama</div>
          <NavLink
            to="/"
            end
            className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
          >
            <Home size={16} aria-hidden="true" />
            <span>Beranda</span>
          </NavLink>

          {user?.role === 'admin' && (
            <NavLink
              to="/anggota"
              className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
            >
              <Users size={16} aria-hidden="true" />
              <span>Kelola Anggota</span>
            </NavLink>
          )}

          <div className="sidebar-section-label">Tahap Berikutnya</div>
          {UPCOMING_MENUS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="nav-item disabled"
                aria-disabled="true"
                title={`Akan tersedia di ${item.fase}`}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{item.label}</span>
                <span className="nav-badge-soon">{item.fase}</span>
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          Fase 0 &middot; Fondasi &amp; Anggota
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <h2 className="topbar-title">{currentTitle}</h2>
          <div className="topbar-user">
            {user?.foto_url ? (
              <img
                src={user.foto_url}
                alt={`Foto ${user.nama}`}
                className="user-avatar"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="user-avatar" aria-hidden="true">
                {getInitials(user?.nama)}
              </span>
            )}
            <div className="user-meta">
              <span className="user-name">{user?.nama}</span>
              <span className="user-role">
                {user?.role === 'admin' ? 'Admin' : 'Anggota'}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={logout}
            >
              <LogOut size={14} aria-hidden="true" />
              Keluar
            </button>
          </div>
        </header>

        <main className="content-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
