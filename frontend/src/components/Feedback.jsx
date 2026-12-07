import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, X } from 'lucide-react';

export function ErrorBanner({ message, onRetry }) {
  if (!message) {
    return null;
  }
  return (
    <div className="alert alert-error" role="alert">
      <div className="alert-content">
        <AlertCircle size={16} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          Coba Lagi
        </button>
      )}
    </div>
  );
}

export function StatusNotice({ type = 'success', message, onClose }) {
  if (!message) {
    return null;
  }
  const cls = type === 'warning' ? 'alert alert-warning' : 'alert alert-success';
  const Icon = type === 'warning' ? AlertCircle : CheckCircle2;

  return (
    <div className={cls} role="status">
      <div className="alert-content">
        <Icon size={16} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onClose}
          aria-label="Tutup pemberitahuan"
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={28} aria-hidden="true" />}
      <h3 className="empty-state-title">{title}</h3>
      <p className="empty-state-desc">{description}</p>
      {action}
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 4 }) {
  return (
    <table className="data-table" aria-busy="true" aria-label="Memuat data">
      <tbody>
        {Array.from({ length: rows }).map((_, rIdx) => (
          <tr key={rIdx}>
            {Array.from({ length: cols }).map((__, cIdx) => (
              <td key={cIdx}>
                <div
                  className="skeleton-line"
                  style={{ width: cIdx === 0 ? '70%' : '50%' }}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Dialog bawaan browser. Selama `busy`, Esc tidak menutup supaya pesan error tidak hilang.
export function Modal({ labelledBy, busy = false, onClose, children }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close(); // mengembalikan fokus ke tombol pembuka
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal-box"
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) {
          onClose();
        }
      }}
      onClose={() => {
        // Browser bisa menutup paksa (Esc ditekan dua kali): samakan lagi dengan state React.
        if (ref.current?.open) {
          return;
        }
        if (busy) {
          ref.current?.showModal();
        } else {
          onClose();
        }
      }}
    >
      {children}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Hapus',
  confirmVariant = 'danger',
  loading = false,
  onConfirm,
  onCancel
}) {
  const cancelRef = useRef(null);

  // Fokus awal di "Batal", bukan di tombol yang menghapus.
  useEffect(() => {
    if (open) {
      cancelRef.current?.focus();
    }
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <Modal labelledBy="confirm-title" busy={loading} onClose={onCancel}>
        <div className="modal-header">
          <h2 id="confirm-title" className="modal-title">
            {title}
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onCancel}
            disabled={loading}
            aria-label="Tutup dialog"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="modal-body">
          <p style={{ margin: 0 }}>{message}</p>
        </div>
        <div className="modal-footer">
          <button
            ref={cancelRef}
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={loading}
          >
            Batal
          </button>
          <button
            type="button"
            className={confirmVariant === 'danger' ? 'btn btn-danger' : 'btn btn-primary'}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
    </Modal>
  );
}
