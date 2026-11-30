import { useEffect, useState } from 'react';
import { api } from '../data/api.js';
import { useStore } from '../data/store.jsx';
import { ACCOUNT_STATUSES } from '../lib/constants.js';
import { fmtDate } from '../lib/format.js';

export default function Settings() {
  const { user, accounts, prospects, runGeocoder, geo, notify } = useStore();
  const [history, setHistory] = useState([]);
  const [pw, setPw] = useState('');
  useEffect(() => { api.imports.history().then(setHistory).catch(() => {}); }, []);
  const failed = [...accounts, ...prospects].filter((r) => r.geocode_status === 'failed' && !r.archived_at).length;
  const pending = [...accounts, ...prospects].filter((r) => r.geocode_status === 'pending' && !r.archived_at).length;

  return (
    <div className="page">
      <header className="page-head"><div><h1>Settings</h1></div></header>
      <div className="dash-grid two">
        <section className="card">
          <h2>Your login</h2>
          <p>Signed in as <b>{user.email}</b>. Your data is private to this login.</p>
          <form className="mini-form" onSubmit={async (e) => { e.preventDefault(); try { await api.auth.updatePassword(pw); setPw(''); notify('Password changed'); } catch (er) { notify(er.message, 'err'); } }}>
            <input type="password" minLength={8} placeholder="New password (8+ characters)" value={pw} onChange={(e) => setPw(e.target.value)} required autoComplete="new-password" />
            <div className="actions left"><button className="btn">Change password</button><button type="button" className="btn" onClick={() => api.auth.signOut()} id="sign-out">Sign out</button></div>
          </form>
        </section>
        <section className="card">
          <h2>Map locations</h2>
          <p className="muted small">Addresses are geocoded with the US Census Bureau geocoder, with OpenStreetMap as a fallback. Unmatched addresses are flagged, never guessed.</p>
          <p>{pending} waiting · {failed} not found</p>
          <div className="actions left">
            <button className="btn" disabled={geo.running} onClick={() => runGeocoder()}>Locate pending addresses</button>
            <button className="btn" disabled={geo.running || !failed} onClick={() => runGeocoder({ retryFailed: true })}>Retry not-found addresses</button>
          </div>
        </section>
        <section className="card">
          <h2>Status colors</h2>
          <ul className="legend-list">{ACCOUNT_STATUSES.map((s) => <li key={s.value}><i style={{ background: s.color }} />{s.label}{s.value === 'prospect' ? ` (and all records in Prospects)` : ''}</li>)}</ul>
        </section>
        <section className="card">
          <h2>Import history</h2>
          {history.length === 0 ? <p className="muted">No imports yet.</p> : (
            <table className="table" id="import-history"><thead><tr><th>Date</th><th>File</th><th className="num">Added</th><th className="num">Updated</th><th className="num">Skipped</th></tr></thead>
              <tbody>{history.map((b) => <tr key={b.id}><td className="nowrap">{fmtDate(b.created_at)}</td><td>{b.file_name}</td><td className="num">{b.inserted}</td><td className="num">{b.updated}</td><td className="num">{b.errors}</td></tr>)}</tbody>
            </table>
          )}
        </section>
        <section className="card">
          <h2>Coming next</h2>
          <p className="muted small">Phase 2: order history imports, monthly and quarterly sales, account performance and health score, follow-up recommendations. Phase 3: sales pipeline, reorder predictions, daily follow-up dashboard, calendar integration.</p>
        </section>
      </div>
    </div>
  );
}
