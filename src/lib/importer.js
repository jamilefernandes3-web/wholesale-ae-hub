import Papa from 'papaparse';
import { ACCOUNT_IMPORT_FIELDS } from './constants.js';
import { normalizeAccountRow } from './normalize.js';
import { diffForUpdate, mergeRows } from './merge.js';

const clean = (s) => String(s ?? '').toLowerCase().replace(/[_\-.:]+/g, ' ').replace(/\s+/g, ' ').trim();

// Parse an uploaded File into { headers, rows } where rows are arrays of cell values.
export async function parseFile(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.txt') || file.type === 'text/csv') {
    const text = await file.text();
    return parseCsvText(text);
  }
  if (name.endsWith('.xlsx')) {
    const { readSheet } = await import('read-excel-file/browser');
    const rows = await readSheet(file); // first sheet
    return fromMatrix(rows);
  }
  if (name.endsWith('.xls')) throw new Error('Old .xls files are not supported. In Excel, use File > Save As > .xlsx or .csv, then upload again.');
  throw new Error('Please upload a .csv or .xlsx file.');
}

export function parseCsvText(text) {
  const res = Papa.parse(text.replace(/^﻿/, ''), { skipEmptyLines: 'greedy' });
  return fromMatrix(res.data);
}

function fromMatrix(matrix) {
  const rows = matrix.filter((r) => r && r.some((c) => c !== null && c !== undefined && String(c).trim() !== ''));
  if (!rows.length) throw new Error('The file has no data.');
  const headers = rows[0].map((h, i) => (h === null || h === undefined || String(h).trim() === '' ? `Column ${i + 1}` : String(h).trim()));
  return { headers, rows: rows.slice(1) };
}

// Guess a mapping header -> CRM field key.
export function autoMap(headers, fields = ACCOUNT_IMPORT_FIELDS) {
  const mapping = {};
  const used = new Set();
  headers.forEach((h, i) => {
    const c = clean(h);
    const f = fields.find((f) => !used.has(f.key) && (clean(f.label) === c || clean(f.key) === c || f.aliases.includes(c)));
    if (f) { mapping[i] = f.key; used.add(f.key); }
  });
  return mapping;
}

const normName = (s) => clean(s).replace(/\b(studio|studios|the|llc|inc)\b/g, '').replace(/\s+/g, ' ').trim();

// Build an import plan. existing: array of accounts already in the CRM.
export function buildPlan({ rows, mapping, existing }) {
  const byNumber = new Map(existing.map((a) => [a.account_number.trim().toLowerCase(), a]));
  const byNameCity = new Map();
  for (const a of existing) if (a.studio_name) byNameCity.set(`${normName(a.studio_name)}|${clean(a.city)}`, a);

  const seen = new Map(); // account number -> record index
  const records = [];
  rows.forEach((row, idx) => {
    const raw = {};
    for (const [col, key] of Object.entries(mapping)) if (key) raw[key] = row[col];
    const { data, warnings, errors } = normalizeAccountRow(raw);
    const rowNumber = idx + 2; // header is row 1
    if (errors.length) {
      records.push({ rowNumbers: [rowNumber], data, warnings, errors, action: 'error', changes: [] });
      return;
    }
    const k = data.account_number.toLowerCase();
    if (seen.has(k)) {
      const rec = records[seen.get(k)];
      rec.data = mergeRows(rec.data, data);
      rec.rowNumbers.push(rowNumber);
      rec.duplicateInFile = true;
      rec.warnings.push(...warnings);
      return;
    }
    seen.set(k, records.length);
    records.push({ rowNumbers: [rowNumber], data, warnings, errors: [], action: 'pending', changes: [] });
  });

  for (const rec of records) {
    if (rec.action === 'error') continue;
    const ex = byNumber.get(rec.data.account_number.toLowerCase());
    if (ex) {
      rec.existing = ex;
      rec.changes = diffForUpdate(ex, rec.data);
      rec.action = rec.changes.length ? 'update' : 'unchanged';
    } else {
      rec.action = 'insert';
      if (!rec.data.studio_name) rec.warnings.push('No studio name');
      const twin = rec.data.studio_name && byNameCity.get(`${normName(rec.data.studio_name)}|${clean(rec.data.city)}`);
      if (twin) rec.warnings.push(`Possible duplicate of account ${twin.account_number} (${twin.studio_name}) with a different account number`);
    }
    if (rec.duplicateInFile) rec.warnings.unshift(`Account number appears ${rec.rowNumbers.length} times in file (rows ${rec.rowNumbers.join(', ')}); merged into one record`);
    if (rec.action === 'insert' && !rec.data.street && !rec.data.city && rec.data.latitude == null) rec.warnings.push('No address: will not appear on map');
  }

  const count = (a) => records.filter((r) => r.action === a).length;
  return {
    records,
    summary: {
      totalRows: rows.length,
      insert: count('insert'),
      update: count('update'),
      unchanged: count('unchanged'),
      errors: count('error'),
      duplicatesInFile: records.filter((r) => r.duplicateInFile).length,
      warnings: records.filter((r) => r.warnings.length).length,
    },
  };
}
