// Geocodes a real postal address. Tries the US Census Bureau geocoder first
// (accurate for US street addresses), then OpenStreetMap Nominatim.
// Returns { ok:false } when no match is found: coordinates are never guessed.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type Addr = { street?: string; city?: string; state?: string; zip?: string; country?: string };
const UA = 'WholesaleAEHub/1.0 (personal CRM geocoder)';
const isUS = (c?: string) => !c || /^(us|usa|united states( of america)?)$/i.test(c.trim());

async function census(a: Addr) {
  if (!a.street || !isUS(a.country)) return null;
  const line = [a.street, a.city, a.state, a.zip].filter(Boolean).join(', ');
  const u = new URL('https://geocoding.geo.census.gov/geocoder/locations/onelineaddress');
  u.search = new URLSearchParams({ address: line, benchmark: 'Public_AR_Current', format: 'json' }).toString();
  const r = await fetch(u, { headers: { 'User-Agent': UA } });
  if (!r.ok) return null;
  const m = (await r.json())?.result?.addressMatches?.[0];
  if (!m) return null;
  return { lat: m.coordinates.y, lng: m.coordinates.x, matched: m.matchedAddress, source: 'US Census', precision: 'address' };
}

async function nominatim(a: Addr, withStreet: boolean) {
  const u = new URL('https://nominatim.openstreetmap.org/search');
  const p: Record<string, string> = { format: 'jsonv2', limit: '1', addressdetails: '0' };
  if (withStreet && a.street) p.street = a.street;
  if (a.city) p.city = a.city;
  if (a.state) p.state = a.state;
  if (a.zip) p.postalcode = a.zip;
  p.country = a.country || 'USA';
  u.search = new URLSearchParams(p).toString();
  const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'en' } });
  if (!r.ok) return null;
  const m = (await r.json())?.[0];
  if (!m) return null;
  return { lat: +m.lat, lng: +m.lon, matched: m.display_name, source: 'OpenStreetMap', precision: withStreet && a.street ? 'address' : 'city' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const a: Addr = await req.json();
    if (!a.street && !a.city && !a.zip) return json({ ok: false, reason: 'No address provided' });
    const hit = (await census(a).catch(() => null)) || (await nominatim(a, true));
    if (hit) return json({ ok: true, ...hit });
    return json({ ok: false, reason: 'Address could not be matched. Check the street, city, state and ZIP.' });
  } catch (e) {
    return json({ ok: false, transient: true, reason: 'Geocoding service error: ' + (e as Error).message });
  }
});
