import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import L from 'leaflet';
import { useStore } from '../data/store.jsx';
import { ACCOUNT_STATUSES, PROSPECT_COLOR, statusMeta, outreachLabel } from '../lib/constants.js';
import { fmtDate, fullAddress } from '../lib/format.js';
import { uniq } from '../lib/filters.js';
import { addBaseLayer } from '../components/mapTiles.js';

const US_CENTER = [39.5, -98.35];

function popupNode(p, onOpen) {
  const el = document.createElement('div');
  el.className = 'pin-pop';
  const add = (tag, text, cls) => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; el.appendChild(n); return n; };
  add('strong', p.name || '(no name)');
  const badge = add('span', p.statusLabel, 'badge'); badge.style.setProperty('--c', p.color); badge.prepend(document.createElement('i'));
  const rows = p.isProspect
    ? [['Type', 'Prospect'], ['Address', p.address], ['Contact', p.buyer], ['Last contact', fmtDate(p.lastContact) || '—'], ['Next follow-up', fmtDate(p.followUp) || '—']]
    : [['Account #', p.number], ['Address', p.address], ['Buyer', p.buyer || '—'], ['Last order', fmtDate(p.lastOrder) || '—'], ['Last contact', fmtDate(p.lastContact) || '—']];
  const dl = document.createElement('dl'); el.appendChild(dl);
  for (const [k, v] of rows) { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v || ''; dl.append(dt, dd); }
  const b = document.createElement('button'); b.className = 'btn small primary'; b.textContent = 'Open profile'; b.onclick = onOpen; el.appendChild(b);
  return el;
}

export default function MapPage() {
  const { accounts, prospects } = useStore();
  const nav = useNavigate();
  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const markers = useRef(new Map());
  const [f, setF] = useState({ state: '', city: '', status: '', category: '', prospects: true });
  const [q, setQ] = useState('');
  const fitKey = useRef('');
  const [tilesFailed, setTilesFailed] = useState(false);

  // Unified list of pins.
  const all = useMemo(() => [
    ...accounts.filter((a) => !a.archived_at).map((a) => ({
      id: a.id, key: 'a' + a.id, isProspect: false, name: a.studio_name, number: a.account_number, status: a.status,
      statusLabel: statusMeta(a.status).label, color: statusMeta(a.status).color, category: a.category, city: (a.city || '').trim(), state: (a.state || '').trim(),
      address: fullAddress(a), buyer: a.buyer_name, lastOrder: a.last_order_date, lastContact: a.last_contact_date,
      lat: a.latitude, lng: a.longitude, geo: a.geocode_status, href: `/accounts/${a.id}`,
    })),
    ...prospects.filter((p) => !p.archived_at && !p.converted_account_id).map((p) => ({
      id: p.id, key: 'p' + p.id, isProspect: true, name: p.studio_name, number: '', status: 'prospect',
      statusLabel: 'Prospect · ' + outreachLabel(p.outreach_status), color: PROSPECT_COLOR, category: p.category, city: (p.city || '').trim(), state: (p.state || '').trim(),
      address: fullAddress(p), buyer: p.contact_name, lastContact: p.last_contact_date, followUp: p.next_follow_up_date,
      lat: p.latitude, lng: p.longitude, geo: p.geocode_status, href: `/prospects/${p.id}`,
    })),
  ], [accounts, prospects]);

  const filtered = all.filter((p) =>
    (f.prospects || !p.isProspect) && (!f.state || p.state === f.state) && (!f.city || p.city === f.city) &&
    (!f.status || p.status === f.status) && (!f.category || p.category === f.category));
  const onMap = filtered.filter((p) => p.lat != null && p.lng != null);
  const offMap = filtered.filter((p) => p.lat == null || p.lng == null);
  const cities = uniq(all.filter((p) => !f.state || p.state === f.state).map((p) => p.city));

  useEffect(() => {
    const map = L.map(mapEl.current, { preferCanvas: false }).setView(US_CENTER, 4);
    addBaseLayer(map, () => setTilesFailed(true));
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => { map.stop(); map.off(); map.remove(); mapRef.current = null; };
  }, []);

  // Redraw pins whenever data or filters change, so edits show up immediately.
  useEffect(() => {
    const layer = layerRef.current; if (!layer) return;
    layer.clearLayers(); markers.current.clear();
    for (const p of onMap) {
      const m = L.circleMarker([p.lat, p.lng], { radius: 8, color: '#fff', weight: 2, fillColor: p.color, fillOpacity: 0.95, className: 'pin pin-' + p.status });
      m.bindPopup(() => popupNode(p, () => nav(p.href)), { minWidth: 220 });
      m.bindTooltip(p.name || '', { direction: 'top', offset: [0, -6] });
      m.addTo(layer); markers.current.set(p.key, m);
    }
    const key = JSON.stringify(f) + ':' + (onMap.length > 0);
    if (key !== fitKey.current && onMap.length) {
      fitKey.current = key;
      mapRef.current.fitBounds(L.latLngBounds(onMap.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 13 });
    }
  }, [onMap.map((p) => p.key + p.lat + p.lng + p.color + p.name).join('|'), JSON.stringify(f)]); // eslint-disable-line

  const results = q.trim() ? all.filter((p) => (p.name || '').toLowerCase().includes(q.trim().toLowerCase()) || p.number.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];
  function focus(p) {
    setQ('');
    const m = markers.current.get(p.key);
    if (m) { mapRef.current.setView(m.getLatLng(), 14); m.openPopup(); }
    else nav(p.href);
  }

  const counts = Object.fromEntries([...ACCOUNT_STATUSES.map((s) => [s.value, 0])]);
  onMap.forEach((p) => { counts[p.status] = (counts[p.status] || 0) + 1; });

  return (
    <div className="page map-page">
      <header className="page-head">
        <div><h1>Territory Map</h1><p className="muted" id="map-count">{onMap.length} on map{offMap.length ? ` · ${offMap.length} not mapped` : ''}</p></div>
      </header>
      <div className="toolbar">
        <div className="search-box">
          <input className="search" type="search" placeholder="Find studio or account #" value={q} onChange={(e) => setQ(e.target.value)} id="map-search" aria-label="Search map"
            onKeyDown={(e) => e.key === 'Enter' && results[0] && focus(results[0])} />
          {results.length > 0 && (
            <ul className="results">{results.map((p) => (
              <li key={p.key}><button onClick={() => focus(p)}><i style={{ background: p.color }} />{p.name}<span className="muted">{p.number || 'Prospect'}{p.lat == null ? ' · not mapped' : ''}</span></button></li>
            ))}</ul>
          )}
        </div>
        <select value={f.state} onChange={(e) => setF({ ...f, state: e.target.value, city: '' })} aria-label="State" id="map-state"><option value="">All states</option>{uniq(all.map((p) => p.state)).map((s) => <option key={s}>{s}</option>)}</select>
        <select value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} aria-label="City"><option value="">All cities</option>{cities.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Status" id="map-status"><option value="">All statuses</option>{ACCOUNT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}{s.value === 'prospect' ? 's' : ''}</option>)}</select>
        <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Category"><option value="">All categories</option>{uniq(all.map((p) => p.category)).map((s) => <option key={s}>{s}</option>)}</select>
        <label className="check"><input type="checkbox" checked={f.prospects} onChange={(e) => setF({ ...f, prospects: e.target.checked })} />Show prospects</label>
      </div>
      {tilesFailed && <div className="note warn">The background map couldn't load on this network (it may be blocked by a firewall or ad blocker). Pins still show at their real positions.</div>}
      <div className="map-wrap">
        <div ref={mapEl} className="map" id="territory-map" />
        <div className="legend">
          {ACCOUNT_STATUSES.map((s) => <span key={s.value}><i style={{ background: s.color }} />{s.label}{s.value === 'prospect' ? 's' : ''} <b>{counts[s.value] || 0}</b></span>)}
        </div>
      </div>
      {offMap.length > 0 && (
        <section className="card" id="not-mapped">
          <h2>Not on the map ({offMap.length})</h2>
          <p className="muted small">These records have a missing or unmatched address. Open one to fix the address or enter coordinates. Locations are never guessed.</p>
          <ul className="flag-list">
            {offMap.map((p) => (
              <li key={p.key}><Link to={p.href}>{p.name}</Link> <span className="muted">{p.number || 'Prospect'} · {p.address || 'no address'}</span>
                <span className={'geo-flag ' + p.geo}>{{ pending: 'Locating…', failed: 'Address not found', missing: 'No address' }[p.geo] || ''}</span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
