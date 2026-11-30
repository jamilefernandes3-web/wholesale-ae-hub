// In-browser backend with the same behaviour as the Supabase schema
// (unique account numbers, location rules, import merge, conversion).
// Used for automated tests and the offline demo only (VITE_BACKEND=memory).
import { isBlank } from '../lib/normalize.js';

const KEY = 'aehub-memory-db';
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
const now = () => new Date().toISOString();
const today = () => new Date().toISOString().slice(0, 10);
const clone = (x) => JSON.parse(JSON.stringify(x));

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; }
}
const ADDR = ['street', 'city', 'state', 'zip', 'country'];
const hasAddr = (r) => !isBlank(r.street) || !isBlank(r.city) || !isBlank(r.zip);

// Mirrors tg_location_rules() in the SQL migration.
function locationRules(old, row) {
  row.updated_at = now();
  if (!old) {
    if (row.latitude != null && row.longitude != null) {
      if (!['ok', 'manual'].includes(row.geocode_status)) row.geocode_status = 'manual';
    } else {
      row.latitude = null; row.longitude = null;
      row.geocode_status = hasAddr(row) ? 'pending' : 'missing';
    }
    return row;
  }
  const changed = ADDR.some((k) => (old[k] ?? null) !== (row[k] ?? null));
  if (changed && old.latitude === row.latitude && old.longitude === row.longitude) {
    Object.assign(row, { latitude: null, longitude: null, geocoded_address: null, geocode_note: null, geocode_status: hasAddr(row) ? 'pending' : 'missing' });
  }
  return row;
}
const norm = (n) => String(n || '').trim().toLowerCase();

// Known test addresses only. Anything else is reported as unmatched; nothing is guessed.
const TEST_GEOCODES = {
  '1 dr carlton b goodlett pl|san francisco|ca': [37.77929, -122.41922, '1 DR CARLTON B GOODLETT PL, SAN FRANCISCO, CA, 94102'],
  '200 n spring st|los angeles|ca': [34.05357, -118.24273, '200 N SPRING ST, LOS ANGELES, CA, 90012'],
  '600 4th ave|seattle|wa': [47.60357, -122.32945, '600 4TH AVE, SEATTLE, WA, 98104'],
  '1221 sw 4th ave|portland|or': [45.51516, -122.67917, '1221 SW 4TH AVE, PORTLAND, OR, 97204'],
  '1437 bannock st|denver|co': [39.73955, -104.99079, '1437 BANNOCK ST, DENVER, CO, 80202'],
};

export function createMemoryBackend() {
  let db = load() || { user: null, accounts: [], prospects: [], activities: [], contacts: [], import_batches: [], tasks: [], routine_blocks: [] };
  db.tasks ||= []; db.routine_blocks ||= [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
  const listeners = new Set();
  const uid = () => db.user?.id;
  const mine = (t) => db[t].filter((r) => r.owner_id === uid());
  const need = () => { if (!uid()) throw new Error('Not signed in'); };
  const dupNumber = (n, exceptId) => mine('accounts').some((a) => norm(a.account_number) === norm(n) && a.id !== exceptId);
  const dupErr = () => Object.assign(new Error('That account number already exists. Account numbers must be unique.'), { code: '23505' });

  const insert = (t, d) => {
    need();
    const row = { id: uuid(), owner_id: uid(), created_at: now(), ...d };
    if (t === 'accounts') {
      if (isBlank(row.account_number)) throw new Error('Account number is required');
      if (dupNumber(row.account_number)) throw dupErr();
      row.status ||= 'new'; row.country ||= 'USA';
    }
    if (t === 'prospects') { row.outreach_status ||= 'not_contacted'; row.country ||= 'USA'; }
    if (t === 'accounts' || t === 'prospects') locationRules(null, row);
    db[t].push(row); save();
    return clone(row);
  };
  const update = (t, id, patch) => {
    need();
    const i = db[t].findIndex((r) => r.id === id && r.owner_id === uid());
    if (i < 0) throw new Error('Not found');
    const old = db[t][i];
    if (t === 'accounts' && patch.account_number !== undefined) {
      if (isBlank(patch.account_number)) throw new Error('Account number is required');
      if (dupNumber(patch.account_number, id)) throw dupErr();
    }
    const row = { ...old, ...patch };
    if (t === 'accounts' || t === 'prospects') locationRules(old, row);
    db[t][i] = row; save();
    return clone(row);
  };
  const get = (t, id) => { const r = mine(t).find((r) => r.id === id); if (!r) throw new Error('Not found'); return clone(r); };

  return {
    kind: 'memory',
    auth: {
      async getUser() { return db.user; },
      onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
      async signIn(email, password) {
        if (!email || !password || password.length < 6) throw new Error('Invalid login credentials');
        db.user = { id: 'test-user-' + norm(email), email }; save(); listeners.forEach((l) => l(db.user));
      },
      async signUp(email, password) { await this.signIn(email, password); return { needsConfirm: false }; },
      async resetPassword() {},
      async updatePassword() {},
      async signOut() { db.user = null; save(); listeners.forEach((l) => l(null)); },
    },
    accounts: {
      list: async () => clone(mine('accounts')),
      get: async (id) => get('accounts', id),
      create: async (d) => insert('accounts', d),
      update: async (id, p) => update('accounts', id, p),
    },
    prospects: {
      list: async () => clone(mine('prospects')),
      get: async (id) => get('prospects', id),
      create: async (d) => insert('prospects', d),
      update: async (id, p) => update('prospects', id, p),
      async convert(id, accountNumber, status) {
        const p = get('prospects', id);
        if (p.converted_account_id) throw new Error('Prospect already converted');
        if (dupNumber(accountNumber)) throw dupErr();
        const a = insert('accounts', {
          account_number: accountNumber.trim(), studio_name: p.studio_name, status: status || 'new', category: p.category,
          website: p.website, instagram: p.instagram, buyer_name: p.contact_name, buyer_email: p.contact_email, phone: p.phone,
          street: p.street, city: p.city, state: p.state, zip: p.zip, country: p.country, latitude: p.latitude, longitude: p.longitude,
          geocode_status: p.latitude != null ? 'ok' : p.geocode_status, geocoded_address: p.geocoded_address,
          opened_on: today(), last_contact_date: p.last_contact_date, notes: p.notes, converted_from_prospect_id: p.id,
        });
        db.activities.forEach((x) => { if (x.prospect_id === id) x.account_id = a.id; });
        db.contacts.forEach((x) => { if (x.prospect_id === id) x.account_id = a.id; });
        insert('activities', { account_id: a.id, prospect_id: id, type: 'system', activity_date: today(),
          description: 'Converted from prospect' + (p.potential_value != null ? ` (potential value $${p.potential_value})` : '') });
        update('prospects', id, { converted_account_id: a.id, converted_at: now(), outreach_status: 'converted' });
        return a.id;
      },
    },
    activities: {
      listFor: async ({ accountId, prospectId }) => clone(mine('activities')
        .filter((a) => (accountId ? a.account_id === accountId : a.prospect_id === prospectId))
        .sort((a, b) => b.activity_date.localeCompare(a.activity_date) || b.created_at.localeCompare(a.created_at))),
      create: async (d) => insert('activities', { activity_date: today(), ...d }),
      remove: async (id) => { db.activities = db.activities.filter((a) => a.id !== id); save(); },
    },
    contacts: {
      listFor: async ({ accountId, prospectId }) => clone(mine('contacts').filter((c) => (accountId ? c.account_id === accountId : c.prospect_id === prospectId))),
      create: async (d) => insert('contacts', d),
      remove: async (id) => { db.contacts = db.contacts.filter((a) => a.id !== id); save(); },
    },
    tasks: {
      list: async () => clone(mine('tasks')),
      create: async (d) => insert('tasks', { done: false, type: 'todo', is_key_date: false, ...d }),
      update: async (id, p) => update('tasks', id, { ...p, updated_at: now() }),
      remove: async (id) => { db.tasks = db.tasks.filter((t) => t.id !== id); save(); },
    },
    routine: {
      list: async () => clone(mine('routine_blocks').sort((a, b) => a.position - b.position)),
      create: async (d) => insert('routine_blocks', { position: 0, ...d }),
      update: async (id, p) => update('routine_blocks', id, p),
      remove: async (id) => { db.routine_blocks = db.routine_blocks.filter((t) => t.id !== id); save(); },
    },
    imports: {
      // Mirrors public.import_accounts(): blanks never overwrite, number never changes.
      async runAccounts({ rows, fileName, mapping, totalRows, errors }) {
        need();
        let inserted = 0, updated = 0, unchanged = 0; const changes = [];
        for (const r of rows) {
          const ex = mine('accounts').find((a) => norm(a.account_number) === norm(r.account_number));
          if (ex) {
            const patch = {};
            for (const [k, v] of Object.entries(r)) if (k !== 'account_number' && !isBlank(v)) patch[k] = v;
            if (patch.latitude != null && patch.longitude != null) patch.geocode_status = 'manual';
            const differs = Object.entries(patch).some(([k, v]) => k !== 'geocode_status' && String(ex[k] ?? '') !== String(v));
            if (differs) { update('accounts', ex.id, patch); updated++; changes.push({ account_number: ex.account_number, action: 'updated' }); }
            else unchanged++;
          } else {
            insert('accounts', { status: 'active', ...r }); inserted++;
            changes.push({ account_number: r.account_number, action: 'inserted' });
          }
        }
        return insert('import_batches', { kind: 'accounts', file_name: fileName, column_mapping: mapping, total_rows: totalRows,
          inserted, updated, unchanged, errors: errors.length, details: { changes, errors } });
      },
      history: async () => clone(mine('import_batches').sort((a, b) => b.created_at.localeCompare(a.created_at))),
    },
    async geocode(a) {
      await new Promise((r) => setTimeout(r, 30));
      const hit = TEST_GEOCODES[[a.street, a.city, a.state].map(norm).join('|')];
      if (hit) return { ok: true, lat: hit[0], lng: hit[1], matched: hit[2], source: 'Test fixture' };
      if (!a.street && !a.city && !a.zip) return { ok: false, reason: 'No address provided' };
      return { ok: false, reason: 'Address could not be matched. Check the street, city, state and ZIP.' };
    },
  };
}
