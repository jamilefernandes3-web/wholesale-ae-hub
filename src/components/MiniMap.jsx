import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { statusMeta } from '../lib/constants.js';
import { TILE_URL, TILE_ATTR } from './mapTiles.js';

export default function MiniMap({ lat, lng, status, color }) {
  const el = useRef(null);
  useEffect(() => {
    const map = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false }).setView([lat, lng], 14);
    L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 19 }).addTo(map);
    const c = color || statusMeta(status).color;
    L.circleMarker([lat, lng], { radius: 9, color: '#fff', weight: 2, fillColor: c, fillOpacity: 1 }).addTo(map);
    return () => { map.stop(); map.off(); map.remove(); };
  }, [lat, lng, status, color]);
  return <div ref={el} className="mini-map" />;
}
