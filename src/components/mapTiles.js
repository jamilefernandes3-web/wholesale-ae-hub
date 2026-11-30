export const TILE_URL = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
export const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

import L from 'leaflet';
// Leaflet can fire a delayed zoom-end after a map is removed (e.g. when you
// navigate away mid-zoom). Ignore it instead of throwing.
const origZoomEnd = L.Map.prototype._onZoomTransitionEnd;
L.Map.prototype._onZoomTransitionEnd = function patched() {
  if (!this._mapPane) return;
  origZoomEnd.call(this);
};
