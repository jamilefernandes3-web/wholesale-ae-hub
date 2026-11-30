import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { ACCOUNT_STATUSES, PROSPECT_COLOR, statusMeta } from '../lib/constants.js';
import { fmtDate, todayISO } from '../lib/format.js';
import { Icon, StatusBadge } from '../components/ui.jsx';
import AccountForm from '../components/AccountForm.jsx';
import ProspectForm from '../components/ProspectForm.jsx';

export default function Dashboard() {
  const { accounts, prospects, user } = useStore();
  const nav = useNavigate();
  const [modal, setModal] = useState(null);
  const live = accounts.filter((a) => !a.archived_at);
  const openProspects = prospects.filter((p) => !p.archived_at && !p.converted_account_id);
  const by = (s) => live.filter((a) => a.status === s).length;
  const flagged = [...live, ...openProspects].filter((r) => ['failed', 'missing'].includes(r.geocode_status));
  const recentAdded = [...live].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6);
  const recentUpdated = [...live].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6);
  const today = todayISO();
  const dueFollowUps = openProspects.filter((p) => p.next_follow_up_date && p.next_follow_up_date <= today).length;

  const stateCounts = {};
  live.forEach((a) => { const s = (a.state || '').trim() || 'No state'; stateCounts[s] = (stateCounts[s] || 0) + 1; });
  const states = Object.entries(stateCounts).sort((a, b) => b[1] - a[1]);
  const maxState = states[0]?.[1] || 1;

  const tiles = [
    ['Total accounts', live.length, '#111827', '/accounts'],
    ['Active', by('active'), statusMeta('active').color, '/accounts?status=active'],
    ['New', by('new'), statusMeta('new').color, '/accounts?status=new'],
    ['High-potential', by('high_potential'), statusMeta('high_potential').color, '/accounts?status=high_potential'],
    ['Inactive', by('inactive'), statusMeta('inactive').color, '/accounts?status=inactive'],
    ['Prospects', openProspects.length, PROSPECT_COLOR, '/prospects'],
  ];
  const first = user.email.split('@')[0];

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Hi {first}</h1><p className="muted">Here's your territory today.</p></div>
        <div className="head-actions quick">
          <button className="btn primary" onClick={() => setModal('account')} id="qa-account"><Icon name="plus" />Add new account</button>
          <button className="btn" onClick={() => setModal('prospect')}><Icon name="plus" />Add prospect</button>
          <Link className="btn" to="/import"><Icon name="imp" />Import accounts</Link>
          <Link className="btn" to="/map"><Icon name="map" />Open territory map</Link>
        </div>
      </header>

      <div className="tiles" id="dash-tiles">
        {tiles.map(([label, n, c, to]) => (
          <Link key={label} to={to} className="tile" style={{ '--c': c }}><span className="tile-n">{n}</span><span className="tile-l"><i />{label}</span></Link>
        ))}
      </div>

      {(flagged.length > 0 || dueFollowUps > 0) && (
        <div className="attention">
          {flagged.length > 0 && <Link to="/map" className="note warn">{flagged.length} record{flagged.length > 1 ? 's' : ''} can't be shown on the map (missing or unmatched address). Review →</Link>}
          {dueFollowUps > 0 && <Link to="/prospects" className="note">{dueFollowUps} prospect follow-up{dueFollowUps > 1 ? 's' : ''} due. View →</Link>}
        </div>
      )}

      <div className="dash-grid">
        <section className="card">
          <div className="card-head"><h2>Territory overview</h2><Link to="/map" className="link">Map →</Link></div>
          {states.length === 0 ? <p className="muted">No accounts yet. <Link to="/import">Import your account report</Link> to get started.</p> : (
            <>
              <div className="status-bar">{ACCOUNT_STATUSES.map((s) => { const n = by(s.value); return n ? <span key={s.value} style={{ flex: n, background: s.color }} title={`${s.label}: ${n}`} /> : null; })}</div>
              <ul className="bars">{states.slice(0, 8).map(([s, n]) => (
                <li key={s}><span>{s}</span><span className="bar"><span style={{ width: `${(n / maxState) * 100}%` }} /></span><b>{n}</b></li>
              ))}</ul>
            </>
          )}
        </section>
        <section className="card">
          <div className="card-head"><h2>Recently added</h2><Link to="/accounts" className="link">All →</Link></div>
          <ul className="list" id="recent-added">{recentAdded.map((a) => (
            <li key={a.id} onClick={() => nav(`/accounts/${a.id}`)}><div><strong>{a.studio_name}</strong><span className="muted small">{a.account_number} · {[a.city, a.state].filter(Boolean).join(', ')}</span></div><StatusBadge status={a.status} /></li>
          ))}{!recentAdded.length && <li className="muted">Nothing yet.</li>}</ul>
        </section>
        <section className="card">
          <div className="card-head"><h2>Recently updated</h2></div>
          <ul className="list">{recentUpdated.map((a) => (
            <li key={a.id} onClick={() => nav(`/accounts/${a.id}`)}><div><strong>{a.studio_name}</strong><span className="muted small">Updated {fmtDate(a.updated_at)}</span></div><StatusBadge status={a.status} /></li>
          ))}{!recentUpdated.length && <li className="muted">Nothing yet.</li>}</ul>
        </section>
      </div>
      {modal === 'account' && <AccountForm onClose={() => setModal(null)} onSaved={(a) => nav(`/accounts/${a.id}`)} />}
      {modal === 'prospect' && <ProspectForm onClose={() => setModal(null)} onSaved={(p) => nav(`/prospects/${p.id}`)} />}
    </div>
  );
}
