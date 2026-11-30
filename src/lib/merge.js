import { isBlank } from './normalize.js';
import { ADDRESS_FIELDS } from './constants.js';

const MERGEABLE = [
  'studio_name', 'status', 'category', 'website', 'instagram', 'buyer_name', 'buyer_email', 'phone',
  'street', 'city', 'state', 'zip', 'country', 'latitude', 'longitude', 'opened_on', 'territory',
  'last_order_date', 'last_contact_date', 'notes',
];

const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

// Compute the changes an import row would make to an existing account.
// Blank incoming values are ignored; the account number is never changed.
export function diffForUpdate(existing, incoming) {
  const changes = [];
  for (const f of MERGEABLE) {
    const v = incoming[f];
    if (isBlank(v)) continue;
    if (f === 'latitude' || f === 'longitude') {
      if (Number(existing[f]) === Number(v)) continue;
    } else if (same(existing[f], v)) continue;
    changes.push({ field: f, from: existing[f] ?? null, to: v });
  }
  return changes;
}

// Merge two rows of the same file that share an account number (later non-blank wins).
export function mergeRows(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) if (!isBlank(v)) out[k] = v;
  return out;
}

export const addressChanged = (changes) => changes.some((c) => ADDRESS_FIELDS.includes(c.field));
