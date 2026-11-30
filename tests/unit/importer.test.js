import { describe, expect, it } from 'vitest';
import { autoMap, buildPlan, parseCsvText } from '../../src/lib/importer.js';
import { normalizeDate, normalizeStatus, normalizeAccountRow } from '../../src/lib/normalize.js';

const CSV = `Customer #,Account Name,Status,Type,Buyer,Email,Address,City,State,Zip,Last Order
0012345,Core Pilates SF,Active,Pilates,Ana Ruiz,ana@core.com,1 Dr Carlton B Goodlett Pl,San Francisco,CA,94102,3/14/2026
88001,Flow Yoga LA,new,Yoga,,,200 N Spring St,Los Angeles,CA,90012,
88001,,,,,flow@yoga.com,,,,,
,No Number Studio,Active,Barre,,,,,,,
77007,Existing Barre,,,,,,,,,2026-10-01`;

describe('import parsing and mapping', () => {
  const { headers, rows } = parseCsvText(CSV);
  it('reads headers and keeps leading zeros in account numbers', () => {
    expect(headers[0]).toBe('Customer #');
    expect(rows[0][0]).toBe('0012345');
  });
  it('auto-maps common report headers', () => {
    const m = autoMap(headers);
    expect(m[0]).toBe('account_number');
    expect(m[1]).toBe('studio_name');
    expect(m[4]).toBe('buyer_name');
    expect(m[10]).toBe('last_order_date');
  });
  it('plans inserts, updates, duplicates and errors', () => {
    const existing = [{ id: 'x', account_number: '77007', studio_name: 'Existing Barre', buyer_name: 'Keep Me', city: 'Denver', last_order_date: '2025-01-01' }];
    const plan = buildPlan({ rows, mapping: autoMap(headers), existing });
    const by = (n) => plan.records.find((r) => r.data.account_number === n);
    expect(by('0012345').action).toBe('insert');
    expect(by('88001').duplicateInFile).toBe(true);
    expect(by('88001').data.buyer_email).toBe('flow@yoga.com');
    expect(by('88001').data.studio_name).toBe('Flow Yoga LA'); // blank duplicate row did not erase
    const upd = by('77007');
    expect(upd.action).toBe('update');
    expect(upd.changes).toEqual([{ field: 'last_order_date', from: '2025-01-01', to: '2026-10-01' }]); // blank buyer not overwritten
    expect(plan.summary.errors).toBe(1);
    expect(plan.summary).toMatchObject({ insert: 2, update: 1, duplicatesInFile: 1 });
  });
  it('flags a possible duplicate with a different account number', () => {
    const existing = [{ id: 'y', account_number: 'A-1', studio_name: 'The Core Pilates SF Studio', city: 'San Francisco' }];
    const plan = buildPlan({ rows, mapping: autoMap(headers), existing });
    expect(plan.records.find((r) => r.data.account_number === '0012345').warnings.join(' ')).toMatch(/Possible duplicate of account A-1/);
  });
});

describe('normalisation', () => {
  it('parses dates in several formats', () => {
    expect(normalizeDate('3/14/2026')).toBe('2026-03-14');
    expect(normalizeDate('2026-03-14')).toBe('2026-03-14');
    expect(normalizeDate(46095)).toBe('2026-03-14');
    expect(normalizeDate('2/30/2026')).toBeUndefined();
  });
  it('maps status words', () => {
    expect(normalizeStatus('High Potential')).toBe('high_potential');
    expect(normalizeStatus('Closed')).toBe('inactive');
    expect(normalizeStatus('???')).toBeUndefined();
  });
  it('drops blanks and invalid coordinates', () => {
    const r = normalizeAccountRow({ account_number: ' 55 ', studio_name: '  ', latitude: '999', longitude: '-122' });
    expect(r.data).toEqual({ account_number: '55' });
    expect(r.warnings.length).toBeGreaterThan(0);
  });
});

describe('real report formats', () => {
  it('splits "NAME (number)" into studio name and account number', () => {
    const r = normalizeAccountRow({ account_number: 'EVERYDAY YOGA (9803076)' });
    expect(r.data).toMatchObject({ account_number: '9803076', studio_name: 'EVERYDAY YOGA' });
  });
  it('keeps a plain account number as-is', () => {
    expect(normalizeAccountRow({ account_number: 'PDX-77' }).data.account_number).toBe('PDX-77');
  });
  it('splits a multi-line address', () => {
    const r = normalizeAccountRow({ account_number: '1', street: '360 PALLADIO PKWY #405\nFOLSOM, CA 95630\nUnited States', state: 'CA' });
    expect(r.data).toMatchObject({ street: '360 PALLADIO PKWY #405', city: 'FOLSOM', state: 'CA', zip: '95630', country: 'USA' });
  });
  it('splits a one-line address', () => {
    const r = normalizeAccountRow({ account_number: '1', street: '11420 N VENTURA AVE, STE 112, OJAI, CA 93023, United States' });
    expect(r.data).toMatchObject({ street: '11420 N VENTURA AVE, STE 112', city: 'OJAI', state: 'CA', zip: '93023' });
  });
});
