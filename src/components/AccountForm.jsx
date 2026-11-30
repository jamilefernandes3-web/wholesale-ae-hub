import { useState } from 'react';
import { ACCOUNT_STATUSES, CATEGORIES } from '../lib/constants.js';
import { nullify } from '../lib/format.js';
import { useStore } from '../data/store.jsx';
import { Field, Modal } from './ui.jsx';

const BLANK = {
  account_number: '', studio_name: '', status: 'new', category: '', website: '', instagram: '',
  buyer_name: '', buyer_email: '', phone: '', street: '', city: '', state: '', zip: '', country: 'USA',
  opened_on: '', territory: '', last_order_date: '', last_contact_date: '', notes: '',
};
const FIELDS = Object.keys(BLANK);

export default function AccountForm({ account, onClose, onSaved }) {
  const { saveAccount, accounts, notify } = useStore();
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, account?.[k] ?? BLANK[k] ?? ''])));
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const territories = [...new Set(accounts.map((a) => a.territory).filter(Boolean))];

  async function submit(e) {
    e.preventDefault();
    setErr(null);
    const num = f.account_number.trim();
    if (!num) return setErr('Account number is required.');
    const clash = accounts.find((a) => a.id !== account?.id && a.account_number.trim().toLowerCase() === num.toLowerCase());
    if (clash) return setErr(`Account number ${num} is already used by ${clash.studio_name || 'another account'}${clash.archived_at ? ' (archived)' : ''}.`);
    setBusy(true);
    try {
      const data = nullify(f);
      data.status = f.status;
      const saved = await saveAccount(account?.id, data);
      notify(account ? 'Account updated' : 'Account added');
      onSaved?.(saved);
      onClose();
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  }

  return (
    <Modal title={account ? `Edit ${account.studio_name || 'account'}` : 'Add new account'} onClose={onClose} wide>
      <form onSubmit={submit} className="form" id="account-form">
        <h3>Business</h3>
        <div className="grid">
          <Field label="Studio name *"><input name="studio_name" required value={f.studio_name} onChange={set('studio_name')} /></Field>
          <Field label="Account number *"><input name="account_number" required value={f.account_number} onChange={set('account_number')} /></Field>
          <Field label="Status">
            <select name="status" value={f.status} onChange={set('status')}>
              {ACCOUNT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="Category">
            <input name="category" list="cat-list" value={f.category} onChange={set('category')} />
            <datalist id="cat-list">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field label="Website"><input name="website" value={f.website} onChange={set('website')} placeholder="studio.com" /></Field>
          <Field label="Instagram"><input name="instagram" value={f.instagram} onChange={set('instagram')} placeholder="@handle" /></Field>
        </div>
        <h3>Buyer contact</h3>
        <div className="grid">
          <Field label="Buyer name"><input name="buyer_name" value={f.buyer_name} onChange={set('buyer_name')} /></Field>
          <Field label="Buyer email"><input name="buyer_email" type="email" value={f.buyer_email} onChange={set('buyer_email')} /></Field>
          <Field label="Phone"><input name="phone" type="tel" value={f.phone} onChange={set('phone')} /></Field>
        </div>
        <h3>Location</h3>
        <div className="grid">
          <Field label="Street address" span={2}><input name="street" value={f.street} onChange={set('street')} /></Field>
          <Field label="City"><input name="city" value={f.city} onChange={set('city')} /></Field>
          <Field label="State"><input name="state" value={f.state} onChange={set('state')} maxLength={40} /></Field>
          <Field label="ZIP code"><input name="zip" value={f.zip} onChange={set('zip')} /></Field>
          <Field label="Country"><input name="country" value={f.country} onChange={set('country')} /></Field>
        </div>
        <p className="hint">The address is geocoded automatically for the map. If it can't be matched, the account is flagged for you to fix.</p>
        <h3>Account details</h3>
        <div className="grid">
          <Field label="Opening date"><input name="opened_on" type="date" value={f.opened_on} onChange={set('opened_on')} /></Field>
          <Field label="Territory">
            <input name="territory" list="terr-list" value={f.territory} onChange={set('territory')} />
            <datalist id="terr-list">{territories.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field label="Last order date"><input name="last_order_date" type="date" value={f.last_order_date} onChange={set('last_order_date')} /></Field>
          <Field label="Last contact date"><input name="last_contact_date" type="date" value={f.last_contact_date} onChange={set('last_contact_date')} /></Field>
          <Field label="General notes" span={3}><textarea name="notes" rows={3} value={f.notes} onChange={set('notes')} /></Field>
        </div>
        {err && <div className="note err" role="alert">{err}</div>}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy} id="account-save">{account ? 'Save changes' : 'Add account'}</button>
        </div>
      </form>
    </Modal>
  );
}
