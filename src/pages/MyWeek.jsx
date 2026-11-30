import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../data/api.js';
import { useStore } from '../data/store.jsx';
import { TASK_TYPES, taskType } from '../lib/constants.js';
import { todayISO } from '../lib/format.js';
import { addDays, dayName, dayNum, daysBetween, fmtDuration, shortDate, weekStart } from '../lib/dates.js';

const DURATIONS = [0, 15, 30, 45, 60, 90, 120, 180, 240];

function Chip({ t, onClick }) {
  const m = taskType(t.type);
  return (
    <button type="button" className={'wk-chip' + (t.done ? ' done' : '')} style={{ background: m.bg, color: m.ink }} onClick={onClick} title={t.title}>
      {t.title}
    </button>
  );
}

// Free-text picker that resolves to an account or prospect.
function useLinkOptions() {
  const { accounts, prospects } = useStore();
  return useMemo(() => [
    ...accounts.filter((a) => !a.archived_at).map((a) => ({ label: `${a.studio_name || a.account_number} · #${a.account_number}`, account_id: a.id })),
    ...prospects.filter((p) => !p.archived_at && !p.converted_account_id).map((p) => ({ label: `${p.studio_name} · prospect`, prospect_id: p.id })),
  ], [accounts, prospects]);
}

function AddTask({ date, onAdd, placeholder }) {
  const options = useLinkOptions();
  const [f, setF] = useState({ title: '', type: date ? 'visit' : 'todo', duration: 0, link: '', key: false });
  const [open, setOpen] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (!f.title.trim()) return;
    const link = options.find((o) => o.label === f.link);
    await onAdd({
      title: f.title.trim(), type: f.type, duration_minutes: f.duration || null, task_date: date || null,
      is_key_date: !!date && f.key, account_id: link?.account_id || null, prospect_id: link?.prospect_id || null,
    });
    setF((s) => ({ ...s, title: '', link: '', key: false }));
  }
  return (
    <form className="wk-add" onSubmit={submit}>
      <div className="wk-add-row">
        <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onFocus={() => setOpen(true)} placeholder={placeholder} aria-label="New task" name="task-title" />
        <button className="btn primary" aria-label="Add">Add</button>
      </div>
      {open && (
        <div className="wk-add-more">
          <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} aria-label="Type" name="task-type">
            {TASK_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <select value={f.duration} onChange={(e) => setF({ ...f, duration: +e.target.value })} aria-label="Duration" name="task-duration">
            {DURATIONS.map((d) => <option key={d} value={d}>{d ? fmtDuration(d) : 'No time'}</option>)}
          </select>
          <input list="wk-links" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="Link a studio (optional)" aria-label="Link studio" name="task-link" />
          {date && <label className="check"><input type="checkbox" checked={f.key} onChange={(e) => setF({ ...f, key: e.target.checked })} />Key date</label>}
        </div>
      )}
      <datalist id="wk-links">{options.map((o) => <option key={o.label} value={o.label} />)}</datalist>
    </form>
  );
}

function TaskRow({ t, onToggle, onRemove, onMove, nameOf }) {
  const m = taskType(t.type);
  const link = nameOf(t);
  return (
    <li className={'wk-task' + (t.done ? ' done' : '')}>
      <input type="checkbox" checked={!!t.done} onChange={() => onToggle(t)} aria-label={`Done: ${t.title}`} />
      <div className="wk-task-body">
        <span className="wk-task-title">{t.title}{t.duration_minutes ? <span className="muted"> · {fmtDuration(t.duration_minutes)}</span> : null}</span>
        <span className="wk-task-meta">
          <span className="wk-dot" style={{ background: m.ink }} />{m.label}
          {t.is_key_date && <b> · key date</b>}
          {link && <> · <Link to={link.href}>{link.name}</Link></>}
        </span>
      </div>
      {onMove && <input type="date" className="wk-move" value={t.task_date || ''} onChange={(e) => onMove(t, e.target.value || null)} aria-label="Schedule" title="Schedule for a day" />}
      <button className="icon-btn small" onClick={() => onRemove(t)} aria-label={`Delete ${t.title}`}>×</button>
    </li>
  );
}

function Routine() {
  const { notify } = useStore();
  const [rows, setRows] = useState([]);
  const [f, setF] = useState({ label: '', value: '' });
  const [editing, setEditing] = useState(null);
  const load = useCallback(() => api.routine.list().then(setRows).catch((e) => notify(e.message, 'err')), [notify]);
  useEffect(() => { load(); }, [load]);
  async function add(e) {
    e.preventDefault();
    if (!f.label.trim()) return;
    await api.routine.create({ label: f.label.trim(), value: f.value.trim() || null, position: rows.length });
    setF({ label: '', value: '' }); load();
  }
  async function save(r, patch) { await api.routine.update(r.id, patch); setEditing(null); load(); }
  return (
    <section className="card wk-routine">
      <h2 className="wk-eyebrow">Weekly routine</h2>
      {rows.length === 0 && <p className="muted small">Your regular rhythm, e.g. Studio visits · Tue &amp; Thu, Follow-up calls · mornings, Line sheets · Fridays.</p>}
      <ul>
        {rows.map((r) => (
          <li key={r.id}>
            {editing === r.id ? (
              <form className="wk-routine-edit" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.target); save(r, { label: fd.get('label'), value: fd.get('value') || null }); }}>
                <input name="label" defaultValue={r.label} autoFocus aria-label="Label" />
                <input name="value" defaultValue={r.value || ''} aria-label="When" />
                <button className="btn small primary">Save</button>
              </form>
            ) : (
              <>
                <button className="wk-routine-label" onClick={() => setEditing(r.id)}>{r.label}</button>
                <strong onClick={() => setEditing(r.id)}>{r.value}</strong>
                <button className="icon-btn small" onClick={async () => { await api.routine.remove(r.id); load(); }} aria-label={`Remove ${r.label}`}>×</button>
              </>
            )}
          </li>
        ))}
      </ul>
      <form className="wk-routine-edit" onSubmit={add}>
        <input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="Block (e.g. Studio visits)" aria-label="Routine block" name="routine-label" />
        <input value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} placeholder="When (e.g. Tue & Thu)" aria-label="Routine when" name="routine-value" />
        <button className="btn small">Add</button>
      </form>
    </section>
  );
}

export default function MyWeek() {
  const { accounts, prospects, notify } = useStore();
  const today = todayISO();
  const [tasks, setTasks] = useState([]);
  const [start, setStart] = useState(weekStart(today));
  const [sel, setSel] = useState(today);
  const [showDone, setShowDone] = useState(false);

  const load = useCallback(() => api.tasks.list().then(setTasks).catch((e) => notify(e.message, 'err')), [notify]);
  useEffect(() => { load(); }, [load]);

  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const byDay = (d) => tasks.filter((t) => t.task_date === d);
  // Prospect follow-ups show up automatically on their day.
  const followUps = (d) => prospects.filter((p) => p.next_follow_up_date === d && !p.archived_at && !p.converted_account_id);
  const keyDates = tasks.filter((t) => t.is_key_date && t.task_date && t.task_date >= today && !t.done).sort((a, b) => a.task_date.localeCompare(b.task_date));
  const nextKey = keyDates[0];
  const undated = tasks.filter((t) => !t.task_date && (showDone || !t.done));
  const overdue = tasks.filter((t) => t.task_date && t.task_date < today && !t.done);

  const nameOf = (t) => {
    if (t.account_id) { const a = accounts.find((x) => x.id === t.account_id); return a && { name: a.studio_name || a.account_number, href: `/accounts/${a.id}` }; }
    if (t.prospect_id) { const p = prospects.find((x) => x.id === t.prospect_id); return p && { name: p.studio_name, href: `/prospects/${p.id}` }; }
    return null;
  };
  const replace = (row) => setTasks((l) => l.map((x) => (x.id === row.id ? row : x)));
  const add = async (d) => { try { const row = await api.tasks.create(d); setTasks((l) => [...l, row]); } catch (e) { notify(e.message, 'err'); } };
  const toggle = async (t) => replace(await api.tasks.update(t.id, { done: !t.done, done_at: t.done ? null : new Date().toISOString() }));
  const remove = async (t) => { await api.tasks.remove(t.id); setTasks((l) => l.filter((x) => x.id !== t.id)); };
  const move = async (t, d) => replace(await api.tasks.update(t.id, { task_date: d }));

  const selTasks = byDay(sel);
  const selLabel = sel === today ? `Today · ${dayName(sel)} ${dayNum(sel)}` : `${dayName(sel, 'long')} · ${shortDate(sel)}`;
  const mins = selTasks.filter((t) => !t.done).reduce((s, t) => s + (t.duration_minutes || 0), 0);

  return (
    <div className="page my-week">
      <header className="page-head">
        <div>
          <h1>My <em>week</em></h1>
          <p className="muted">{shortDate(start)} – {shortDate(addDays(start, 6))}</p>
        </div>
        <div className="head-actions">
          {nextKey && <span className="wk-pill">{nextKey.title} {daysBetween(today, nextKey.task_date) === 0 ? 'today' : `in ${daysBetween(today, nextKey.task_date)} day${daysBetween(today, nextKey.task_date) > 1 ? 's' : ''}`}</span>}
          <button className="btn" onClick={() => setStart(addDays(start, -7))} aria-label="Previous week">‹</button>
          <button className="btn" onClick={() => { setStart(weekStart(today)); setSel(today); }}>This week</button>
          <button className="btn" onClick={() => setStart(addDays(start, 7))} aria-label="Next week">›</button>
        </div>
      </header>

      {keyDates.length > 0 && (
        <div className="wk-keys">{keyDates.slice(0, 5).map((t) => { const m = taskType(t.type); return (
          <button key={t.id} className="wk-key" style={{ background: m.bg, color: m.ink }} onClick={() => { setStart(weekStart(t.task_date)); setSel(t.task_date); }}>{t.title} · {shortDate(t.task_date)}</button>
        ); })}</div>
      )}

      <div className="wk-strip" id="week-strip">
        {days.map((d) => (
          <div key={d} className={'wk-day' + (d === today ? ' today' : '') + (d === sel ? ' sel' : '')} onClick={() => setSel(d)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSel(d)} data-date={d}>
            <div className="wk-day-head">{dayName(d).toLowerCase()} <b>{dayNum(d)}</b></div>
            <div className="wk-chips">
              {byDay(d).map((t) => <Chip key={t.id} t={t} onClick={() => setSel(d)} />)}
              {followUps(d).map((p) => <Link key={p.id} to={`/prospects/${p.id}`} className="wk-chip" style={{ background: taskType('follow_up').bg, color: taskType('follow_up').ink }} onClick={(e) => e.stopPropagation()}>follow up · {p.studio_name}</Link>)}
            </div>
          </div>
        ))}
      </div>

      <div className="wk-grid">
        <div>
          <section className="card" id="day-card">
            <div className="card-head"><h2 className="wk-eyebrow">{selLabel}</h2>{mins > 0 && <span className="muted small">{fmtDuration(mins)} planned</span>}</div>
            {selTasks.length === 0 && followUps(sel).length === 0 && <p className="muted small">Nothing planned yet.</p>}
            <ul className="wk-list">
              {selTasks.map((t) => <TaskRow key={t.id} t={t} onToggle={toggle} onRemove={remove} nameOf={nameOf} onMove={move} />)}
              {followUps(sel).map((p) => (
                <li key={p.id} className="wk-task auto"><span className="wk-dot big" style={{ background: taskType('follow_up').ink }} />
                  <div className="wk-task-body"><span className="wk-task-title">Follow up with <Link to={`/prospects/${p.id}`}>{p.studio_name}</Link></span><span className="wk-task-meta">From prospect follow-up date</span></div></li>
              ))}
            </ul>
            <AddTask date={sel} onAdd={add} placeholder={`Add to ${sel === today ? 'today' : dayName(sel, 'long')}…`} />
          </section>

          <section className="card" id="todo-card">
            <div className="card-head"><h2 className="wk-eyebrow">To-dos · anytime</h2>
              <label className="check small"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />Show done</label></div>
            {overdue.length > 0 && (
              <div className="wk-overdue">
                <p className="small"><b>{overdue.length} unfinished from earlier days</b></p>
                <ul className="wk-list">{overdue.map((t) => <TaskRow key={t.id} t={t} onToggle={toggle} onRemove={remove} nameOf={nameOf} onMove={move} />)}</ul>
              </div>
            )}
            {undated.length === 0 && overdue.length === 0 && <p className="muted small">No open to-dos.</p>}
            <ul className="wk-list">{undated.map((t) => <TaskRow key={t.id} t={t} onToggle={toggle} onRemove={remove} nameOf={nameOf} onMove={move} />)}</ul>
            <AddTask onAdd={add} placeholder="Add a to-do…" />
          </section>
        </div>
        <Routine />
      </div>
    </div>
  );
}
