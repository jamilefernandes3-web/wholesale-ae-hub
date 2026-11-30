import { ACCOUNT_STATUSES, DATE_FIELDS } from './constants.js';

export const isBlank = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

export function normalizeAccountNumber(v) {
  if (isBlank(v)) return '';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v);
  return String(v).trim();
}

const STATUS_WORDS = {
  active: 'active', open: 'active', current: 'active',
  new: 'new', 'new account': 'new', 'newly opened': 'new',
  prospect: 'prospect', lead: 'prospect',
  inactive: 'inactive', closed: 'inactive', dormant: 'inactive', lapsed: 'inactive',
  'high potential': 'high_potential', 'high-potential': 'high_potential', high_potential: 'high_potential', hp: 'high_potential',
};
export function normalizeStatus(v) {
  if (isBlank(v)) return null;
  const s = String(v).trim().toLowerCase();
  if (ACCOUNT_STATUSES.some((x) => x.value === s)) return s;
  return STATUS_WORDS[s] || undefined; // undefined = unrecognised
}

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

// Returns 'YYYY-MM-DD', null for blank, or undefined if unparseable.
export function normalizeDate(v) {
  if (isBlank(v)) return null;
  if (v instanceof Date) return isNaN(v) ? undefined : ymd(v);
  if (typeof v === 'number') {
    // Excel serial date (days since 1899-12-30)
    if (v > 20000 && v < 80000) return ymd(new Date(Date.UTC(1899, 11, 30) + v * 86400000));
    return undefined;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    let y = +m[3];
    if (y < 100) y += y > 50 ? 1900 : 2000;
    return valid(y, +m[1], +m[2]);
  }
  const d = new Date(s);
  if (!isNaN(d)) return ymd(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
  return undefined;
}
function valid(y, mo, d) {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return undefined;
  return ymd(dt);
}

export function normalizeCoord(v, kind) {
  if (isBlank(v)) return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).trim());
  if (!isFinite(n)) return undefined;
  const lim = kind === 'lat' ? 90 : 180;
  if (Math.abs(n) > lim || n === 0) return undefined;
  return n;
}

// Normalise one mapped row into account fields. Blank values are dropped
// (never sent), so they can never overwrite existing data.
export function normalizeAccountRow(raw) {
  const out = {};
  const warnings = [];
  const errors = [];
  for (const [key, value] of Object.entries(raw)) {
    if (key === 'account_number') {
      const n = normalizeAccountNumber(value);
      if (n) out.account_number = n;
      continue;
    }
    if (isBlank(value)) continue;
    if (key === 'status') {
      const s = normalizeStatus(value);
      if (s === undefined) warnings.push(`Status "${value}" not recognised; left unchanged`);
      else if (s) out.status = s;
    } else if (DATE_FIELDS.includes(key)) {
      const d = normalizeDate(value);
      if (d === undefined) warnings.push(`Invalid date in ${key.replace(/_/g, ' ')}: "${value}"`);
      else if (d) out[key] = d;
    } else if (key === 'latitude' || key === 'longitude') {
      const c = normalizeCoord(value, key === 'latitude' ? 'lat' : 'lng');
      if (c === undefined) warnings.push(`Invalid ${key}: "${value}" ignored`);
      else if (c !== null) out[key] = c;
    } else {
      out[key] = String(value).trim();
    }
  }
  splitNameAndNumber(out);
  splitFullAddress(out);
  if (!out.account_number) errors.push('Missing account number');
  if ((out.latitude == null) !== (out.longitude == null)) {
    warnings.push('Only one of latitude/longitude provided; ignored');
    delete out.latitude;
    delete out.longitude;
  }
  return { data: out, warnings, errors };
}

// "STUDIO NAME (9911338)" in the account column: the number in brackets is the
// account number and the text before it is the studio name.
export function splitNameAndNumber(out) {
  const m = (out.account_number || '').match(/^(.*\S)\s*\((\d{4,})\)\s*$/);
  if (!m) return;
  if (!out.studio_name) out.studio_name = m[1].trim();
  out.account_number = m[2];
}

// A whole address in the street column, e.g. "1 Main St\nFolsom, CA 95630\nUnited States"
// or "1 Main St, Folsom, CA 95630, United States". Fills only empty fields.
export function splitFullAddress(out) {
  if (!out.street) return;
  const flat = out.street.replace(/\s*\n\s*/g, ', ').replace(/\s+/g, ' ').trim();
  const m = flat.match(/^(.*?),\s*([^,]+?),?\s+([A-Za-z]{2})\s+(\d{5}(?:-\d{4})?)(?:,\s*(.+))?$/);
  if (!m) { out.street = flat; return; }
  out.street = m[1].trim();
  if (!out.city) out.city = m[2].trim();
  if (!out.state) out.state = m[3].toUpperCase();
  if (!out.zip) out.zip = m[4];
  if (!out.country && m[5]) out.country = /^united states( of america)?$|^usa?$/i.test(m[5].trim()) ? 'USA' : m[5].trim();
}
