import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const GEOCODE_GAP_MS = import.meta.env.VITE_BACKEND === 'memory' ? 50 : 1100; // be polite to free geocoders

export function StoreProvider({ user, children }) {
  const [accounts, setAccounts] = useState([]);
  const [prospects, setProspects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [geo, setGeo] = useState({ running: false, done: 0, total: 0 });
  const geoBusy = useRef(false);
  const rerun = useRef({});
  const runGeocoderRef = useRef(null);
  const toastRef = useRef(null);
  const [toast, setToast] = useState(null);

  const notify = useCallback((msg, kind = 'ok') => {
    setToast({ msg, kind });
    clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const reload = useCallback(async () => {
    try {
      const [a, p] = await Promise.all([api.accounts.list(), api.prospects.list()]);
      setAccounts(a); setProspects(p); setError(null);
      return { accounts: a, prospects: p };
    } catch (e) { setError(e.message); return null; } finally { setLoading(false); }
  }, []);

  // Geocode every record whose address has not been resolved yet.
  const runGeocoder = useCallback(async (opts = {}) => {
    if (geoBusy.current) { rerun.current = { ...rerun.current, ...opts, want: true }; return; }
    geoBusy.current = true;
    try {
      const data = await reload();
      if (!data) return;
      const want = (r) => !r.archived_at && (r.geocode_status === 'pending' || (opts.retryFailed && r.geocode_status === 'failed'));
      const queue = [
        ...data.accounts.filter(want).map((r) => ['accounts', r]),
        ...data.prospects.filter((r) => want(r) && !r.converted_account_id).map((r) => ['prospects', r]),
      ];
      if (!queue.length) return;
      setGeo({ running: true, done: 0, total: queue.length });
      let i = 0;
      for (const [t, r] of queue) {
        const res = await api.geocode({ street: r.street, city: r.city, state: r.state, zip: r.zip, country: r.country });
        if (res?.transient) break; // service down: leave as pending, try again later
        const patch = res?.ok
          ? { latitude: res.lat, longitude: res.lng, geocode_status: 'ok', geocoded_address: res.matched, geocode_note: `${res.source}` }
          : { geocode_status: 'failed', geocode_note: res?.reason || 'Not found' };
        const saved = await api[t].update(r.id, patch);
        (t === 'accounts' ? setAccounts : setProspects)((list) => list.map((x) => (x.id === saved.id ? saved : x)));
        setGeo({ running: true, done: ++i, total: queue.length });
        await new Promise((ok) => setTimeout(ok, GEOCODE_GAP_MS));
      }
    } catch (e) {
      notify('Geocoding stopped: ' + e.message, 'err');
    } finally {
      geoBusy.current = false;
      setGeo((g) => ({ ...g, running: false }));
      if (rerun.current.want) {
        // Records were added or edited while we were busy: process them too.
        const next = rerun.current; rerun.current = {};
        setTimeout(() => runGeocoderRef.current(next), 0);
      }
    }
  }, [reload, notify]);
  runGeocoderRef.current = runGeocoder;

  useEffect(() => { if (user) reload().then(() => runGeocoder()); }, [user, reload, runGeocoder]);

  // Mutations: every change refreshes shared state so the map, tables and dashboard update together.
  const saveAccount = useCallback(async (id, data) => {
    const saved = id ? await api.accounts.update(id, data) : await api.accounts.create(data);
    setAccounts((l) => (id ? l.map((x) => (x.id === id ? saved : x)) : [...l, saved]));
    if (saved.geocode_status === 'pending') runGeocoder();
    return saved;
  }, [runGeocoder]);
  const saveProspect = useCallback(async (id, data) => {
    const saved = id ? await api.prospects.update(id, data) : await api.prospects.create(data);
    setProspects((l) => (id ? l.map((x) => (x.id === id ? saved : x)) : [...l, saved]));
    if (saved.geocode_status === 'pending') runGeocoder();
    return saved;
  }, [runGeocoder]);

  const value = { user, accounts, prospects, loading, error, reload, saveAccount, saveProspect, runGeocoder, geo, notify, toast };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
