import { useCallback, useEffect, useState } from 'react';
import { api } from '../data/api.js';

export default function ContactsPanel({ accountId, prospectId }) {
  const [items, setItems] = useState([]);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: '', role: '', email: '', phone: '' });
  const load = useCallback(() => api.contacts.listFor({ accountId, prospectId }).then(setItems), [accountId, prospectId]);
  useEffect(() => { load(); }, [load]);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function add(e) {
    e.preventDefault();
    if (!f.name.trim()) return;
    await api.contacts.create({ account_id: accountId || null, prospect_id: prospectId || null, ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null])) });
    setF({ name: '', role: '', email: '', phone: '' }); setAdding(false); load();
  }
  return (
    <section className="card">
      <div className="card-head"><h2>Additional contacts</h2>{!adding && <button className="link" onClick={() => setAdding(true)}>+ Add contact</button>}</div>
      {items.length === 0 && !adding && <p className="muted">No additional contacts.</p>}
      <ul className="contacts">
        {items.map((c) => (
          <li key={c.id}>
            <div><strong>{c.name}</strong>{c.role && <span className="muted"> · {c.role}</span>}</div>
            <div className="muted small">{[c.email, c.phone].filter(Boolean).join(' · ')}</div>
            <button className="link danger small" onClick={async () => { await api.contacts.remove(c.id); load(); }}>Remove</button>
          </li>
        ))}
      </ul>
      {adding && (
        <form className="mini-form" onSubmit={add}>
          <input placeholder="Name *" value={f.name} onChange={set('name')} required />
          <input placeholder="Role" value={f.role} onChange={set('role')} />
          <input placeholder="Email" type="email" value={f.email} onChange={set('email')} />
          <input placeholder="Phone" value={f.phone} onChange={set('phone')} />
          <div className="actions"><button type="button" className="btn" onClick={() => setAdding(false)}>Cancel</button><button className="btn primary">Save contact</button></div>
        </form>
      )}
    </section>
  );
}
