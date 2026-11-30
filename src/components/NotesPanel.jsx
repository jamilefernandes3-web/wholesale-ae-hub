import { useEffect, useState } from 'react';

export default function NotesPanel({ value, onSave, title = 'Account notes' }) {
  const [text, setText] = useState(value || '');
  const [saved, setSaved] = useState(true);
  useEffect(() => { setText(value || ''); setSaved(true); }, [value]);
  return (
    <section className="card">
      <div className="card-head"><h2>{title}</h2><span className="muted small">{saved ? 'Saved' : 'Unsaved changes'}</span></div>
      <textarea className="notes" rows={7} value={text} id="notes-text" placeholder="Buyer preferences, studio details, best times to reach them…"
        onChange={(e) => { setText(e.target.value); setSaved(false); }} />
      <div className="actions"><button className="btn primary" disabled={saved} id="notes-save" onClick={async () => { await onSave(text.trim() || null); setSaved(true); }}>Save notes</button></div>
    </section>
  );
}
