import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { ACCOUNT_STATUSES } from '../lib/constants.js';
import { extUrl, fmtDate, igUrl } from '../lib/format.js';
import { StatusBadge } from '../components/ui.jsx';
import AccountForm from '../components/AccountForm.jsx';
import ActivityPanel from '../components/ActivityPanel.jsx';
import ContactsPanel from '../components/ContactsPanel.jsx';
import NotesPanel from '../components/NotesPanel.jsx';
import LocationPanel from '../components/LocationPanel.jsx';

const Row = ({ k, children }) => (children ? <><dt>{k}</dt><dd>{children}</dd></> : null);

export default function AccountProfile() {
  const { id } = useParams();
  const { accounts, prospects, saveAccount, notify, loading } = useStore();
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState('overview');
  const a = accounts.find((x) => x.id === id);
  if (!a) return <div className="page">{loading ? 'Loading…' : <>Account not found. <Link to="/accounts">Back to accounts</Link></>}</div>;
  const from = a.converted_from_prospect_id && prospects.find((p) => p.id === a.converted_from_prospect_id);
  const patch = async (p, msg) => { try { await saveAccount(a.id, p); if (msg) notify(msg); } catch (e) { notify(e.message, 'err'); } };

  return (
    <div className="page profile">
      <Link to="/accounts" className="back">← My Accounts</Link>
      <header className="page-head">
        <div>
          <h1 id="profile-name">{a.studio_name || '(no name)'}</h1>
          <p className="muted">Account <span className="mono" id="profile-number">{a.account_number}</span>{a.category && ` · ${a.category}`}{a.territory && ` · ${a.territory}`}</p>
          {a.archived_at && <div className="note warn">Archived on {fmtDate(a.archived_at)}. It is hidden from the map and lists.</div>}
        </div>
        <div className="head-actions">
          <label className="status-pick"><StatusBadge status={a.status} />
            <select value={a.status} onChange={(e) => patch({ status: e.target.value }, 'Status updated')} aria-label="Change status" id="profile-status">
              {ACCOUNT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
          <button className="btn" onClick={() => setEditing(true)} id="edit-account">Edit</button>
          {a.archived_at
            ? <button className="btn" onClick={() => patch({ archived_at: null }, 'Account restored')}>Restore</button>
            : <button className="btn" onClick={() => patch({ archived_at: new Date().toISOString() }, 'Account archived')} id="archive-account">Archive</button>}
        </div>
      </header>

      <div className="tabs" role="tablist">
        {[['overview', 'Overview'], ['activity', 'Activity'], ['notes', 'Notes'], ['orders', 'Order history']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="cols">
          <div>
            <section className="card">
              <h2>Studio</h2>
              <dl className="dl">
                <Row k="Account #">{a.account_number}</Row>
                <Row k="Status"><StatusBadge status={a.status} /></Row>
                <Row k="Category">{a.category}</Row>
                <Row k="Website">{a.website && <a href={extUrl(a.website)} target="_blank" rel="noreferrer">{a.website}</a>}</Row>
                <Row k="Instagram">{a.instagram && <a href={igUrl(a.instagram)} target="_blank" rel="noreferrer">{a.instagram}</a>}</Row>
                <Row k="Opened">{fmtDate(a.opened_on)}</Row>
                <Row k="Territory">{a.territory}</Row>
                <Row k="Last order">{fmtDate(a.last_order_date) || '—'}</Row>
                <Row k="Last contact">{fmtDate(a.last_contact_date) || '—'}</Row>
                {from && <Row k="Converted from"><Link to={`/prospects/${from.id}`}>prospect record</Link></Row>}
              </dl>
            </section>
            <section className="card">
              <h2>Buyer</h2>
              <dl className="dl">
                <Row k="Name">{a.buyer_name || '—'}</Row>
                <Row k="Email">{a.buyer_email && <a href={`mailto:${a.buyer_email}`}>{a.buyer_email}</a>}</Row>
                <Row k="Phone">{a.phone && <a href={`tel:${a.phone}`}>{a.phone}</a>}</Row>
              </dl>
            </section>
            <ContactsPanel accountId={a.id} />
          </div>
          <div><LocationPanel record={a} onSave={(p) => patch(p, 'Location updated')} /></div>
        </div>
      )}
      {tab === 'activity' && <ActivityPanel accountId={a.id} record={a} onContact={(d) => saveAccount(a.id, { last_contact_date: d })} />}
      {tab === 'notes' && <NotesPanel value={a.notes} onSave={(notes) => patch({ notes }, 'Notes saved')} />}
      {tab === 'orders' && (
        <section className="card placeholder">
          <h2>Order history</h2>
          <p>Coming in Phase 2. You'll be able to import order history reports, matched to this account by account number <span className="mono">{a.account_number}</span>, and see monthly and quarterly sales here.</p>
          <p className="muted">Last order date on file: {fmtDate(a.last_order_date) || 'none'}</p>
        </section>
      )}
      {editing && <AccountForm account={a} onClose={() => setEditing(false)} />}
    </div>
  );
}
