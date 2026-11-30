export const fmtDate = (d) => {
  if (!d) return '';
  const [y, m, day] = String(d).slice(0, 10).split('-').map(Number);
  if (!y) return '';
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
export const fmtMoney = (n) => (n == null || n === '' ? '' : Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }));
export const fullAddress = (r) => [r.street, [r.city, [r.state, r.zip].filter(Boolean).join(' ')].filter(Boolean).join(', '), r.country && r.country !== 'USA' ? r.country : ''].filter(Boolean).join(', ');
export const extUrl = (u) => (!u ? '' : /^https?:\/\//i.test(u) ? u : 'https://' + u);
export const igUrl = (h) => (!h ? '' : /^https?:\/\//i.test(h) ? h : 'https://instagram.com/' + h.replace(/^@/, ''));
export const daysAgo = (iso) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null);
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// Treat empty strings from forms as null so the DB stores real blanks.
export const nullify = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' && v.trim() === '' ? null : typeof v === 'string' ? v.trim() : v]));
