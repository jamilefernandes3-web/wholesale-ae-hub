import { useCallback, useEffect, useState } from 'react';
import { api } from '../data/api.js';
import { useStore } from '../data/store.jsx';
import { ACTIVITY_TYPES, activityLabel } from '../lib/constants.js';
import { fmtDate, todayISO } from '../lib/format.js';

const CONTACT_TYPES = ['email', 'call', 'zoom', 'visit', 'line_sheet'];

export default function ActivityPanel({ accountId, prospectId, record, onContact, readOnly }) {
  const { notify } = useStore();
  const [items, setItems] = useState([]);
  const [f, setF] = useState({ activity_date: todayISO(), type: 'call', description: '', next_step: '' });
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api.activities.listFor({ accountId, prospectId }).then(setItems), [accountId, prospectId]);
  useEffect(() => { load(); }, [load]);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function add(e) {
    e.preventDefault();
    if (!f.description.trim()) return;
    setBusy(true);
    try {
      await api.activities.create({
        account_id: accountId || null, prospect_id: prospectId || null, activity_date: f.activity_date,
        type: f.type, description: f.description.trim(), next_step: f.next_step.trim() || null,
      });
      // Keep "last contact date" current when a real touchpoint is logged.
      if (CONTACT_TYPES.includes(f.type) && onContact && (!record.last_contact_date || f.activity_date > record.last_contact_date)) {
        await onContact(f.activity_date);
      }
      setF((s) => ({ ...s, description: '', next_step: '' }));
      notify('Activity recorded');
      load();
    } catch (err) { notify(err.message, 'err'); } finally { setBusy(false); }
  }
  async function remove(id) {
    await api.activities.remove(id);
    load();
  }

  return (
    <section className="card" id="activity">
      <h2>Activity timeline</h2>
      {!readOnly && (
        <form className="activity-form" onSubmit={add} id="activity-form">
          <input type="date" value={f.activity_date} onChange={set('activity_date')} required aria-label="Date" />
          <select value={f.type} onChange={set('type')} aria-label="Type" name="type">
            {ACTIVITY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <textarea placeholder="What happened?" value={f.description} onChange={set('description')} required rows={2} name="description" aria-label="Description" />
          <input placeholder="Next step (optional)" value={f.next_step} onChange={set('next_step')} name="next_step" aria-label="Next step" />
          <button className="btn primary" disabled={busy}>Add activity</button>
        </form>
      )}
      {items.length === 0 ? <p className="muted">No activity recorded yet.</p> : (
        <ol className="timeline">
          {items.map((a) => (
            <li key={a.id} className={'tl-' + a.type}>
              <div className="tl-head">
                <strong>{a.type === 'system' ? 'Update' : activityLabel(a.type)}</strong>
                <span className="muted">{fmtDate(a.activity_date)}</span>
                {a.prospect_id && accountId && a.type !== 'system' && <span className="chip">from prospect</span>}
                {a.type !== 'system' && !readOnly && <button className="link danger small" onClick={() => remove(a.id)} aria-label="Delete activity">Delete</button>}
              </div>
              <p>{a.description}</p>
              {a.next_step && <p className="next">Next step: {a.next_step}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
