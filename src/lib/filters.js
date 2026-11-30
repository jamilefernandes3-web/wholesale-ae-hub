export const uniq = (arr) => [...new Set(arr.map((x) => (x || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
export const matchesQuery = (r, q, keys) => {
  if (!q) return true;
  const s = q.trim().toLowerCase();
  return keys.some((k) => String(r[k] ?? '').toLowerCase().includes(s));
};
export function sortRows(rows, key, dir) {
  const m = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[key] ?? '', y = b[key] ?? '';
    if (x === '' && y !== '') return 1;
    if (y === '' && x !== '') return -1;
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * m;
    return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' }) * m;
  });
}
