import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { api } from '../data/api.js';
import { ACCOUNT_STATUSES, OUTREACH_STATUSES } from '../lib/constants.js';
import { extUrl, fmtDate, fmtMoney, igUrl } from '../lib/format.js';
import { Field, Modal, ProspectBadge } from '../components/ui.jsx';
import ProspectForm from '../components/ProspectForm.jsx';
import ActivityPanel from '../components/ActivityPanel.jsx';
import ContactsPanel from '../components/ContactsPanel.jsx';
import NotesPanel from '../components/NotesPanel.jsx';
import LocationPanel from '../components/LocationPanel.jsx';

const Row = ({ k, children }) => (children ? <><dt>{k}</dt><dd>{children}</dd></> : null);

function ConvertDialog({ p, onClose }) {
  const { accounts, reload, notify } = useStore();
  const nav = useNavigate();
  const [num, setNum] = useState('');
  const [status, setStatus] = useState('new');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  async function go(e) {
    e.preventDefault();
    const n = num.trim();
    if (!n) return setErr('Enter the account number assigned to this studio.');
    if (accounts.some((a) => a.account_number.trim().toLowerCase() === n.toLowerCase())) return setErr(`Account number ${n} already exists.`);
    setBusy(true);
    try {
      const id = await api.prospects.convert(p.id, n, status);
      await reload();
      notify(`${p.studio_name} is now an account`);
      nav(`/accounts/${id}`);
    } catch (e2) { setErr(e2.message); setBusy(false); }
  }
  return (
    <Modal title={`Convert ${p.studio_name} to an account`} onClose={onClose}>
      <form className="form" onSubmit={go} id="convert-form">
        <p className="muted">All prospect details, contacts, notes and activity history carry over to the new account.</p>
        <Field label="Account number *"><input name="account_number" value={num} onChange={(e) => setNum(e.target.value)} autoFocus required /></Field>
        <Field label="Starting status"><select value={status} onChange={(e) => setStatus(e.target.value)} name="status">{ACCOUNT_STATUSES.filter((s) => s.value !== 'prospect').map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></Field>
        {err && <div className="note err" role="alert">{err}</div>}
        <div className="actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} id="convert-submit">Convert to account</button></div>
      </form>
    </Modal>
  );
}

export default function ProspectProfile() {
  const { id } = useParams();
  const { prospects, accounts, saveProspect, notify, loading } = useStore();
  const [editing, setEditing] = useState(false);
  const [converting, setConverting] = useState(false);
  const p = prospects.find((x) => x.id === id);
  if (!p) return <div className="page">{loading ? 'Loading…' : <>Prospect not found. <Link to="/prospects">Back</Link></>}</div>;
  const acct = p.converted_account_id && accounts.find((a) => a.id === p.converted_account_id);
  const patch = async (x, msg) => { try { await saveProspect(p.id, x); if (msg) notify(msg); } catch (e) { notify(e.message, 'err'); } };
  const done = !!p.converted_account_id;

  return (
    <div className="page profile">
      <Link to="/prospects" className="back">← Prospects</Link>
      <header className="page-head">
        <div>
          <h1>{p.studio_name}</h1>
          <p className="muted"><ProspectBadge /> {p.category}{p.potential_value != null && ` · ${fmtMoney(p.potential_value)} potential`}</p>
          {done && <div className="note ok">Converted on {fmtDate(p.converted_at)}. {acct && <Link to={`/accounts/${acct.id}`}>Open account {acct.account_number}</Link>}</div>}
        </div>
        {!done && (
          <div className="head-actions">
            <select value={p.outreach_status} onChange={(e) => patch({ outreach_status: e.target.value }, 'Outreach status updated')} aria-label="Outreach status">
              {OUTREACH_STATUSES.filter((s) => s.value !== 'converted').map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <button className="btn" onClick={() => setEditing(true)}>Edit</button>
            {p.archived_at ? <button className="btn" onClick={() => patch({ archived_at: null }, 'Restored')}>Restore</button>
              : <button className="btn" onClick={() => patch({ archived_at: new Date().toISOString() }, 'Archived')}>Archive</button>}
            <button className="btn primary" onClick={() => setConverting(true)} id="convert-prospect">Convert to account</button>
          </div>
        )}
      </header>
      <div className="cols">
        <div>
          <section className="card">
            <h2>Details</h2>
            <dl className="dl">
              <Row k="Contact">{p.contact_name || '—'}</Row>
              <Row k="Email">{p.contact_email && <a href={`mailto:${p.contact_email}`}>{p.contact_email}</a>}</Row>
              <Row k="Phone">{p.phone}</Row>
              <Row k="Website">{p.website && <a href={extUrl(p.website)} target="_blank" rel="noreferrer">{p.website}</a>}</Row>
              <Row k="Instagram">{p.instagram && <a href={igUrl(p.instagram)} target="_blank" rel="noreferrer">{p.instagram}</a>}</Row>
              <Row k="Last contact">{fmtDate(p.last_contact_date) || '—'}</Row>
              <Row k="Next follow-up">{fmtDate(p.next_follow_up_date) || '—'}</Row>
            </dl>
          </section>
          <ActivityPanel prospectId={p.id} record={p} readOnly={done} onContact={(d) => saveProspect(p.id, { last_contact_date: d })} />
        </div>
        <div>
          <LocationPanel record={p} onSave={(x) => patch(x, 'Location updated')} />
          <NotesPanel title="Notes" value={p.notes} onSave={(notes) => patch({ notes }, 'Notes saved')} />
          <ContactsPanel prospectId={p.id} />
        </div>
      </div>
      {editing && <ProspectForm prospect={p} onClose={() => setEditing(false)} />}
      {converting && <ConvertDialog p={p} onClose={() => setConverting(false)} />}
    </div>
  );
}
