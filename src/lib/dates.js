// Local-date helpers (YYYY-MM-DD strings, weeks start Monday).
const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const weekStart = (s) => { const d = parse(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return iso(d); };
export const dayName = (s, style = 'short') => parse(s).toLocaleDateString('en-US', { weekday: style });
export const dayNum = (s) => parse(s).getDate();
export const shortDate = (s) => parse(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
export const fmtDuration = (m) => (!m ? '' : m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`);
