import { useState } from 'react';
import { CATEGORIES, OUTREACH_STATUSES } from '../lib/constants.js';
import { nullify } from '../lib/format.js';
import { useStore } from '../data/store.jsx';
import { Field, Modal } from './ui.jsx';

const BLANK = {
  studio_name: '', website: '', instagram: '', contact_name: '', contact_email: '', phone: '',
  street: '', city: '', state: '', zip: '', country: 'USA', category: '', potential_value: '',
  outreach_status: 'not_contacted', last_contact_date: '', next_follow_up_date: '', notes: '',
};

export default function ProspectForm({ prospect, onClose, onSaved }) {
  const { saveProspect, notify } = useStore();
  const [f, setF] = useState(() => Object.fromEntries(Object.keys(BLANK).map((k) => [k, prospect?.[k] ?? BLANK[k] ?? ''])));
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const data = nullify(f);
      data.outreach_status = f.outreach_status;
      data.potential_value = f.potential_value === '' ? null : Number(f.potential_value);
      const saved = await saveProspect(prospect?.id, data);
      notify(prospect ? 'Prospect updated' : 'Prospect added');
      onSaved?.(saved);
      onClose();
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  }

  return (
    <Modal title={prospect ? `Edit ${prospect.studio_name}` : 'Add prospect'} onClose={onClose} wide>
      <form onSubmit={submit} className="form" id="prospect-form">
        <div className="grid">
          <Field label="Studio name *"><input name="studio_name" required value={f.studio_name} onChange={set('studio_name')} /></Field>
          <Field label="Category">
            <input name="category" list="pcat-list" value={f.category} onChange={set('category')} />
            <datalist id="pcat-list">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field label="Outreach status">
            <select name="outreach_status" value={f.outreach_status} onChange={set('outreach_status')}>
              {OUTREACH_STATUSES.filter((s) => s.value !== 'converted' || prospect?.converted_account_id).map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="Website"><input name="website" value={f.website} onChange={set('website')} /></Field>
          <Field label="Instagram"><input name="instagram" value={f.instagram} onChange={set('instagram')} /></Field>
          <Field label="Potential sales value ($)"><input name="potential_value" type="number" min="0" step="100" value={f.potential_value} onChange={set('potential_value')} /></Field>
          <Field label="Contact name"><input name="contact_name" value={f.contact_name} onChange={set('contact_name')} /></Field>
          <Field label="Contact email"><input name="contact_email" type="email" value={f.contact_email} onChange={set('contact_email')} /></Field>
          <Field label="Phone"><input name="phone" type="tel" value={f.phone} onChange={set('phone')} /></Field>
          <Field label="Street address" span={2}><input name="street" value={f.street} onChange={set('street')} /></Field>
          <Field label="City"><input name="city" value={f.city} onChange={set('city')} /></Field>
          <Field label="State"><input name="state" value={f.state} onChange={set('state')} /></Field>
          <Field label="ZIP code"><input name="zip" value={f.zip} onChange={set('zip')} /></Field>
          <Field label="Country"><input name="country" value={f.country} onChange={set('country')} /></Field>
          <Field label="Last contact date"><input name="last_contact_date" type="date" value={f.last_contact_date} onChange={set('last_contact_date')} /></Field>
          <Field label="Next follow-up date"><input name="next_follow_up_date" type="date" value={f.next_follow_up_date} onChange={set('next_follow_up_date')} /></Field>
          <Field label="Notes" span={3}><textarea name="notes" rows={3} value={f.notes} onChange={set('notes')} /></Field>
        </div>
        {err && <div className="note err" role="alert">{err}</div>}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy} id="prospect-save">{prospect ? 'Save changes' : 'Add prospect'}</button>
        </div>
      </form>
    </Modal>
  );
}
