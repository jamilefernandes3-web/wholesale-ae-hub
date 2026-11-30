export const TILE_URL = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
export const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';
const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Adds the base map. If the CARTO tiles can't load (some networks or blockers
// stop them), switch to standard OpenStreetMap tiles. Calls onFail if both fail.
export function addBaseLayer(map, onFail) {
  let loaded = 0, errors = 0, switched = false;
  const primary = L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 19 });
  primary.on('tileload', () => { loaded++; });
  primary.on('tileerror', () => {
    errors++;
    if (!switched && loaded === 0 && errors >= 3) {
      switched = true;
      map.removeLayer(primary);
      let ok = 0, bad = 0;
      const osm = L.tileLayer(OSM_URL, { attribution: OSM_ATTR, maxZoom: 19 }).addTo(map);
      osm.on('tileload', () => { ok++; });
      osm.on('tileerror', () => { bad++; if (ok === 0 && bad === 3) onFail?.(); });
    }
  });
  primary.addTo(map);
  // Keep the map sized to its box (sidebar toggles, window resizes, late layout).
  const ro = new ResizeObserver(() => { if (map._mapPane) map.invalidateSize(); });
  ro.observe(map.getContainer());
  map.on('unload', () => ro.disconnect());
  setTimeout(() => { if (map._mapPane) map.invalidateSize(); }, 200);
}

import L from 'leaflet';
// Leaflet can fire a delayed zoom-end after a map is removed (e.g. when you
// navigate away mid-zoom). Ignore it instead of throwing.
const origZoomEnd = L.Map.prototype._onZoomTransitionEnd;
L.Map.prototype._onZoomTransitionEnd = function patched() {
  if (!this._mapPane) return;
  origZoomEnd.call(this);
};
