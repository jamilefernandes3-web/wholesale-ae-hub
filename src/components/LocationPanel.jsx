import { useState } from 'react';
import { fullAddress } from '../lib/format.js';
import { useStore } from '../data/store.jsx';
import MiniMap from './MiniMap.jsx';

// Shows where a record is pinned and lets the user fix unresolved addresses.
export default function LocationPanel({ record, onSave }) {
  const { runGeocoder } = useStore();
  const [manual, setManual] = useState(false);
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [err, setErr] = useState(null);
  const pinned = record.latitude != null && record.longitude != null;

  async function saveManual(e) {
    e.preventDefault();
    const a = parseFloat(lat), b = parseFloat(lng);
    if (!(Math.abs(a) <= 90 && Math.abs(b) <= 180) || isNaN(a) || isNaN(b)) return setErr('Enter valid coordinates, e.g. 34.0522 and -118.2437');
    await onSave({ latitude: a, longitude: b, geocode_status: 'manual', geocode_note: 'Entered manually', geocoded_address: null });
    setManual(false);
  }

  return (
    <section className="card">
      <h2>Location</h2>
      <p>{fullAddress(record) || <span className="muted">No address on file</span>}</p>
      {pinned ? (
        <>
          <MiniMap lat={record.latitude} lng={record.longitude} status={record.status || 'prospect'} />
          <p className="muted small">{record.geocode_status === 'manual' ? 'Pin placed from entered coordinates.' : `Matched: ${record.geocoded_address || ''} (${record.geocode_note || ''})`}</p>
        </>
      ) : (
        <div className={'note ' + (record.geocode_status === 'pending' ? '' : 'warn')} id="geo-warning">
          {record.geocode_status === 'pending' && 'Looking up this address…'}
          {record.geocode_status === 'missing' && 'No address on file, so this record is not on the map. Edit it to add an address.'}
          {record.geocode_status === 'failed' && <>This address could not be found ({record.geocode_note}). Fix the address, or enter coordinates.</>}
        </div>
      )}
      <div className="actions left">
        {record.geocode_status === 'failed' && <button className="btn" onClick={async () => { await onSave({ geocode_status: 'pending' }); runGeocoder(); }}>Retry lookup</button>}
        {!manual && <button className="link" onClick={() => setManual(true)}>{pinned ? 'Correct pin coordinates' : 'Enter coordinates'}</button>}
      </div>
      {manual && (
        <form className="mini-form" onSubmit={saveManual}>
          <input placeholder="Latitude" value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" />
          <input placeholder="Longitude" value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" />
          {err && <div className="note err">{err}</div>}
          <div className="actions"><button type="button" className="btn" onClick={() => setManual(false)}>Cancel</button><button className="btn primary">Save pin</button></div>
        </form>
      )}
    </section>
  );
}
