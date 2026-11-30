import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { OUTREACH_STATUSES, outreachLabel } from '../lib/constants.js';
import { fmtDate, fmtMoney, todayISO } from '../lib/format.js';
import { matchesQuery, sortRows, uniq } from '../lib/filters.js';
import { Empty, GeoFlag, Icon } from '../components/ui.jsx';
import ProspectForm from '../components/ProspectForm.jsx';

const COLS = [['studio_name', 'Studio'], ['category', 'Category'], ['city', 'City'], ['state', 'State'], ['contact_name', 'Contact'],
  ['potential_value', 'Potential'], ['outreach_status', 'Outreach'], ['last_contact_date', 'Last contact'], ['next_follow_up_date', 'Follow-up']];

export default function Prospects() {
  const { prospects } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [f, setF] = useState({ outreach: '', category: '', state: '', view: 'open' });
  const [sort, setSort] = useState({ key: 'next_follow_up_date', dir: 'asc' });
  const [adding, setAdding] = useState(false);
  const today = todayISO();

  const pool = prospects.filter((p) => (f.view === 'open' ? !p.archived_at && !p.converted_account_id : f.view === 'converted' ? p.converted_account_id : p.archived_at && !p.converted_account_id));
  const rows = useMemo(() => sortRows(pool.filter((p) => (!f.outreach || p.outreach_status === f.outreach) && (!f.category || p.category === f.category) &&
    (!f.state || (p.state || '').trim() === f.state) && matchesQuery(p, q, ['studio_name', 'contact_name', 'contact_email', 'city', 'state', 'instagram'])), sort.key, sort.dir), [pool, f, q, sort]);
  const totalValue = pool.reduce((s, p) => s + (Number(p.potential_value) || 0), 0);

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Prospects</h1><p className="muted">{pool.length} {f.view} · {fmtMoney(totalValue) || '$0'} potential</p></div>
        <div className="head-actions"><button className="btn primary" onClick={() => setAdding(true)} id="add-prospect"><Icon name="plus" />Add prospect</button></div>
      </header>
      <div className="toolbar">
        <input className="search" type="search" placeholder="Search studio, contact, city…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search prospects" />
        <select value={f.outreach} onChange={(e) => setF({ ...f, outreach: e.target.value })} aria-label="Outreach status"><option value="">All outreach</option>{OUTREACH_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Category"><option value="">All categories</option>{uniq(pool.map((p) => p.category)).map((c) => <option key={c}>{c}</option>)}</select>
        <select value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })} aria-label="State"><option value="">All states</option>{uniq(pool.map((p) => p.state)).map((c) => <option key={c}>{c}</option>)}</select>
        <div className="seg">{['open', 'converted', 'archived'].map((v) => <button key={v} className={f.view === v ? 'on' : ''} onClick={() => setF({ ...f, view: v })}>{v[0].toUpperCase() + v.slice(1)}</button>)}</div>
      </div>
      {rows.length === 0 ? <Empty title={pool.length ? 'No prospects match' : 'No prospects here yet'}>{pool.length ? 'Try clearing filters.' : 'Add studios you want to open.'}</Empty> : (
        <div className="table-wrap">
          <table className="table stack" id="prospects-table">
            <thead><tr>{COLS.map(([k, l]) => <th key={k} className="sortable" onClick={() => setSort((s) => ({ key: k, dir: s.key === k && s.dir === 'asc' ? 'desc' : 'asc' }))}>{l}{sort.key === k ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</th>)}</tr></thead>
            <tbody>{rows.map((p) => (
              <tr key={p.id} className="clickable" onClick={() => nav(`/prospects/${p.id}`)}>
                <td><Link to={`/prospects/${p.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{p.studio_name}</Link> <GeoFlag r={p} /></td>
                <td>{p.category}</td><td>{p.city}</td><td>{p.state}</td><td>{p.contact_name}</td>
                <td className="num">{fmtMoney(p.potential_value)}</td><td><span className="chip orange">{outreachLabel(p.outreach_status)}</span></td>
                <td className="nowrap">{fmtDate(p.last_contact_date)}</td>
                <td className={'nowrap' + (p.next_follow_up_date && p.next_follow_up_date < today && !p.converted_account_id ? ' overdue' : '')}>{fmtDate(p.next_follow_up_date)}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}
      {adding && <ProspectForm onClose={() => setAdding(false)} onSaved={(p) => nav(`/prospects/${p.id}`)} />}
    </div>
  );
}
