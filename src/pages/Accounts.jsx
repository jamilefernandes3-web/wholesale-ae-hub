import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { ACCOUNT_STATUSES } from '../lib/constants.js';
import { fmtDate } from '../lib/format.js';
import { matchesQuery, sortRows, uniq } from '../lib/filters.js';
import { Empty, GeoFlag, Icon, StatusBadge } from '../components/ui.jsx';
import AccountForm from '../components/AccountForm.jsx';

const COLS = [
  ['studio_name', 'Studio'], ['account_number', 'Account #'], ['status', 'Status'], ['category', 'Category'],
  ['city', 'City'], ['state', 'State'], ['buyer_name', 'Buyer'], ['last_order_date', 'Last order'], ['last_contact_date', 'Last contact'],
];

export default function Accounts() {
  const { accounts, loading } = useStore();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'studio_name', dir: 'asc' });
  const [adding, setAdding] = useState(false);
  const f = {
    status: params.get('status') || '', category: params.get('category') || '', state: params.get('state') || '',
    territory: params.get('territory') || '', archived: params.get('archived') === '1', flag: params.get('flag') === '1',
  };
  const setFilter = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }); };

  const pool = accounts.filter((a) => (f.archived ? a.archived_at : !a.archived_at));
  const rows = useMemo(() => sortRows(pool.filter((a) =>
    (!f.status || a.status === f.status) && (!f.category || a.category === f.category) && (!f.state || (a.state || '').trim() === f.state) &&
    (!f.territory || a.territory === f.territory) && (!f.flag || ['failed', 'missing'].includes(a.geocode_status)) &&
    matchesQuery(a, q, ['studio_name', 'account_number', 'buyer_name', 'buyer_email', 'city', 'state', 'zip', 'instagram'])
  ), sort.key, sort.dir), [pool, f.status, f.category, f.state, f.territory, f.flag, q, sort]);

  const th = (key, label) => (
    <th key={key} onClick={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))} className="sortable" aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      {label}{sort.key === key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
    </th>
  );

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>My Accounts</h1><p className="muted">{pool.length} {f.archived ? 'archived' : 'accounts'}</p></div>
        <div className="head-actions">
          <Link to="/import" className="btn"><Icon name="imp" />Import</Link>
          <button className="btn primary" onClick={() => setAdding(true)} id="add-account"><Icon name="plus" />Add account</button>
        </div>
      </header>
      <div className="toolbar">
        <input className="search" type="search" placeholder="Search name, account #, buyer, city…" value={q} onChange={(e) => setQ(e.target.value)} id="account-search" aria-label="Search accounts" />
        <select value={f.status} onChange={(e) => setFilter('status', e.target.value)} id="filter-status" aria-label="Filter by status">
          <option value="">All statuses</option>
          {ACCOUNT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select value={f.category} onChange={(e) => setFilter('category', e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>{uniq(pool.map((a) => a.category)).map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={f.state} onChange={(e) => setFilter('state', e.target.value)} aria-label="Filter by state">
          <option value="">All states</option>{uniq(pool.map((a) => a.state)).map((c) => <option key={c}>{c}</option>)}
        </select>
        {uniq(pool.map((a) => a.territory)).length > 0 && (
          <select value={f.territory} onChange={(e) => setFilter('territory', e.target.value)} aria-label="Filter by territory">
            <option value="">All territories</option>{uniq(pool.map((a) => a.territory)).map((c) => <option key={c}>{c}</option>)}
          </select>
        )}
        <label className="check"><input type="checkbox" checked={f.flag} onChange={(e) => setFilter('flag', e.target.checked ? '1' : '')} />Needs address fix</label>
        <label className="check"><input type="checkbox" checked={f.archived} onChange={(e) => setFilter('archived', e.target.checked ? '1' : '')} />Archived</label>
      </div>
      {loading ? <div className="muted pad">Loading…</div> : rows.length === 0 ? (
        <Empty title={pool.length ? 'No accounts match these filters' : 'No accounts yet'}>
          {pool.length ? 'Try clearing the search or filters.' : <>Add your first account or <Link to="/import">import a report</Link>.</>}
        </Empty>
      ) : (
        <div className="table-wrap">
          <table className="table stack" id="accounts-table">
            <thead><tr>{COLS.map(([k, l]) => th(k, l))}</tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} onClick={() => nav(`/accounts/${a.id}`)} className="clickable">
                  <td><Link to={`/accounts/${a.id}`} onClick={(e) => e.stopPropagation()} className="strong">{a.studio_name || '(no name)'}</Link> <GeoFlag r={a} /></td>
                  <td className="mono">{a.account_number}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td>{a.category}</td><td>{a.city}</td><td>{a.state}</td><td>{a.buyer_name}</td>
                  <td className="nowrap">{fmtDate(a.last_order_date)}</td><td className="nowrap">{fmtDate(a.last_contact_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="muted small pad">Showing {rows.length} of {pool.length}</div>
        </div>
      )}
      {adding && <AccountForm onClose={() => setAdding(false)} onSaved={(a) => nav(`/accounts/${a.id}`)} />}
    </div>
  );
}
