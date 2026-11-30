import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../data/store.jsx';
import { api } from '../data/api.js';
import { IMPORT_TYPES } from '../lib/constants.js';
import { autoMap, buildPlan, parseFile } from '../lib/importer.js';

const STEPS = ['Upload', 'Match columns', 'Preview', 'Done'];
const ACTION_LABEL = { insert: 'New', update: 'Update', unchanged: 'No change', error: 'Error' };
const show = (v) => (v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v));

export default function ImportPage() {
  const { accounts, reload, runGeocoder, notify } = useStore();
  const [step, setStep] = useState(0);
  const [type] = useState(IMPORT_TYPES[0]);
  const [file, setFile] = useState(null);
  const [parsed, setParsed] = useState(null);
  const [mapping, setMapping] = useState({});
  const [err, setErr] = useState(null);
  const [view, setView] = useState('all');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function onFile(fl) {
    setErr(null);
    if (!fl) return;
    try {
      const p = await parseFile(fl);
      setFile(fl); setParsed(p); setMapping(autoMap(p.headers, type.fields)); setStep(1);
    } catch (e) { setErr(e.message); }
  }

  const plan = useMemo(() => (step >= 2 && parsed ? buildPlan({ rows: parsed.rows, mapping, existing: accounts }) : null), [step, parsed, mapping, accounts]);
  const mappedKeys = Object.values(mapping).filter(Boolean);
  const dupKeys = mappedKeys.filter((k, i) => mappedKeys.indexOf(k) !== i);
  const hasNumber = mappedKeys.includes('account_number');

  async function doImport() {
    setBusy(true); setErr(null);
    try {
      const good = plan.records.filter((r) => r.action === 'insert' || r.action === 'update');
      const errors = plan.records.filter((r) => r.action === 'error').map((r) => ({ rows: r.rowNumbers, errors: r.errors }));
      const named = Object.fromEntries(Object.entries(mapping).filter(([, v]) => v).map(([i, v]) => [parsed.headers[i], v]));
      const batch = await api.imports.runAccounts({ rows: good.map((r) => r.data), fileName: file.name, mapping: named, totalRows: parsed.rows.length, errors });
      setResult({ batch, plan });
      setStep(3);
      await reload();
      notify('Import complete');
      runGeocoder();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  const reset = () => { setStep(0); setFile(null); setParsed(null); setMapping({}); setResult(null); setErr(null); };
  const visible = plan ? plan.records.filter((r) => view === 'all' || (view === 'attention' ? r.action === 'error' || r.warnings.length : r.action === view)) : [];

  return (
    <div className="page">
      <header className="page-head"><div><h1>Import accounts</h1><p className="muted">Upload a company account report (Excel .xlsx or CSV). Existing accounts are matched by account number.</p></div></header>
      <ol className="steps">{STEPS.map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''}>{i + 1}. {s}</li>)}</ol>
      {err && <div className="note err" role="alert">{err}</div>}

      {step === 0 && (
        <section className="card">
          <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files[0]); }}>
            <input type="file" accept=".csv,.xlsx,text/csv" onChange={(e) => onFile(e.target.files[0])} id="import-file" />
            <strong>Choose a file or drop it here</strong>
            <span className="muted">.xlsx or .csv · first row must be column headers</span>
          </label>
          <p className="muted small">Report types: <b>{type.label}</b>. {IMPORT_TYPES.filter((t) => !t.enabled).map((t) => t.label).join(', ')} will use this same importer.</p>
          <ul className="muted small rules">
            <li>Blank cells never overwrite information already in the CRM.</li>
            <li>Account numbers are kept exactly as in your file and never changed on existing accounts.</li>
            <li>Rows repeated in the file are merged; rows without an account number are skipped and listed.</li>
          </ul>
        </section>
      )}

      {step === 1 && parsed && (
        <section className="card">
          <div className="card-head"><h2>Match columns in "{file.name}"</h2><span className="muted">{parsed.rows.length} rows</span></div>
          <p className="muted small">We matched what we could. Choose a CRM field for each column you want to import, or leave it as "Don't import".</p>
          <div className="table-wrap">
            <table className="table" id="mapping-table">
              <thead><tr><th>File column</th><th>Sample values</th><th>CRM field</th></tr></thead>
              <tbody>{parsed.headers.map((h, i) => (
                <tr key={i}>
                  <td className="strong">{h}</td>
                  <td className="muted small">{parsed.rows.slice(0, 3).map((r) => show(r[i])).filter(Boolean).join(' · ')}</td>
                  <td>
                    <select value={mapping[i] || ''} onChange={(e) => setMapping({ ...mapping, [i]: e.target.value })} data-col={h} aria-label={`Field for ${h}`}>
                      <option value="">Don't import</option>
                      {type.fields.map((f) => <option key={f.key} value={f.key}>{f.label}{f.required ? ' *' : ''}</option>)}
                    </select>
                  </td>
                </tr>))}
              </tbody>
            </table>
          </div>
          {!hasNumber && <div className="note warn">Match a column to Account number. It is required to identify accounts.</div>}
          {dupKeys.length > 0 && <div className="note warn">Each CRM field can be used once. Fix: {[...new Set(dupKeys)].join(', ')}</div>}
          <div className="actions"><button className="btn" onClick={reset}>Back</button><button className="btn primary" disabled={!hasNumber || dupKeys.length > 0} onClick={() => setStep(2)} id="to-preview">Preview import</button></div>
        </section>
      )}

      {step === 2 && plan && (
        <section className="card">
          <h2>Preview</h2>
          <div className="summary" id="import-preview-summary">
            <div><b>{plan.summary.insert}</b>new accounts</div>
            <div><b>{plan.summary.update}</b>updates</div>
            <div><b>{plan.summary.unchanged}</b>no change</div>
            <div className={plan.summary.duplicatesInFile ? 'warn' : ''}><b>{plan.summary.duplicatesInFile}</b>duplicate numbers in file</div>
            <div className={plan.summary.errors ? 'err' : ''}><b>{plan.summary.errors}</b>errors (skipped)</div>
          </div>
          <div className="seg">{[['all', 'All'], ['insert', 'New'], ['update', 'Updates'], ['unchanged', 'No change'], ['attention', 'Needs attention']].map(([k, l]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>)}</div>
          <div className="table-wrap tall">
            <table className="table" id="preview-table">
              <thead><tr><th>Row</th><th>Account #</th><th>Studio</th><th>Result</th><th>Details</th></tr></thead>
              <tbody>{visible.map((r, i) => (
                <tr key={i} className={'act-' + r.action}>
                  <td className="nowrap">{r.rowNumbers.join(', ')}</td>
                  <td className="mono">{r.data.account_number || '—'}</td>
                  <td>{r.data.studio_name || r.existing?.studio_name}</td>
                  <td><span className={'chip act ' + r.action}>{ACTION_LABEL[r.action]}</span></td>
                  <td className="small">
                    {r.errors.map((e) => <div key={e} className="err-text">{e}</div>)}
                    {r.warnings.map((w) => <div key={w} className="warn-text">{w}</div>)}
                    {r.action === 'update' && r.changes.map((c) => <div key={c.field}><b>{c.field.replace(/_/g, ' ')}</b>: <s className="muted">{show(c.from) || 'blank'}</s> → {show(c.to)}</div>)}
                  </td>
                </tr>))}
              </tbody>
            </table>
          </div>
          <div className="actions">
            <button className="btn" onClick={() => setStep(1)}>Back</button>
            <button className="btn primary" disabled={busy || plan.summary.insert + plan.summary.update === 0} onClick={doImport} id="run-import">
              {busy ? 'Importing…' : `Import ${plan.summary.insert + plan.summary.update} records`}
            </button>
          </div>
        </section>
      )}

      {step === 3 && result && (
        <section className="card" id="import-result">
          <h2>Import summary</h2>
          <div className="summary">
            <div><b>{result.batch.inserted}</b>accounts added</div>
            <div><b>{result.batch.updated}</b>accounts updated</div>
            <div><b>{result.batch.unchanged + result.plan.summary.unchanged}</b>unchanged</div>
            <div className={result.batch.errors ? 'err' : ''}><b>{result.batch.errors}</b>rows skipped</div>
          </div>
          {result.plan.records.some((r) => r.action === 'error' || r.warnings.length) && (
            <>
              <h3>Records that need attention</h3>
              <ul className="flag-list">{result.plan.records.filter((r) => r.action === 'error' || r.warnings.length).map((r, i) => (
                <li key={i}>Row {r.rowNumbers.join(', ')} {r.data.account_number && <span className="mono">#{r.data.account_number}</span>}: {[...r.errors, ...r.warnings].join('; ')}</li>
              ))}</ul>
            </>
          )}
          <p className="muted small">New and changed addresses are being located on the map now. Any that can't be matched will be flagged on the map page.</p>
          <div className="actions left"><Link className="btn primary" to="/accounts">View accounts</Link><Link className="btn" to="/map">Open map</Link><button className="btn" onClick={reset}>Import another file</button></div>
        </section>
      )}
    </div>
  );
}
