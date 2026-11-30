import { useEffect } from 'react';
import { statusMeta, PROSPECT_COLOR } from '../lib/constants.js';

export function StatusBadge({ status }) {
  const m = statusMeta(status);
  return <span className="badge" style={{ '--c': m.color }} data-status={status}><i />{m.label}</span>;
}
export function ProspectBadge({ label }) {
  return <span className="badge" style={{ '--c': PROSPECT_COLOR }}><i />{label || 'Prospect'}</span>;
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close">×</button></header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, span }) {
  return <label className={'field' + (span ? ' span' + span : '')}><span>{label}</span>{children}</label>;
}

export function GeoFlag({ r }) {
  if (r.geocode_status === 'ok' || r.geocode_status === 'manual') return null;
  const text = { pending: 'Locating…', failed: 'Address not found', missing: 'No address' }[r.geocode_status];
  return <span className={'geo-flag ' + r.geocode_status} title={r.geocode_note || ''}>{text}</span>;
}

export function Empty({ title, children }) {
  return <div className="empty"><strong>{title}</strong><div>{children}</div></div>;
}

export const Icon = ({ name }) => {
  const p = {
    dash: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
    map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
    acc: 'M4 21V8l8-5 8 5v13M9 21v-6h6v6',
    pros: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 4v6M9 9h6',
    set: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    imp: 'M12 3v12m0 0-4-4m4 4 4-4M4 17v3h16v-3',
    plus: 'M12 5v14M5 12h14',
    menu: 'M3 6h18M3 12h18M3 18h18',
    cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  }[name];
  return <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p} /></svg>;
};
