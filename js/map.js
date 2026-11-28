// Las Piñas City map: barangay outlines, highlighting and cafe pins (Leaflet + OpenStreetMap).
import { escapeHTML } from './ui.js';

const LEAFLET = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet';
const STYLES = {
  normal: { color: '#80614e', weight: 1.5, fillColor: '#ae8d78', fillOpacity: 0.16 },
  hover: { color: '#594337', weight: 2, fillColor: '#ae8d78', fillOpacity: 0.34 },
  selected: { color: '#38271f', weight: 3.5, fillColor: '#594337', fillOpacity: 0.55 },
  faded: { color: '#ae8d78', weight: 1, fillColor: '#ede2d2', fillOpacity: 0.12 }
};

let leafletPromise = null;
let shapesPromise = null;

function addTag(tag, attributes) {
  return new Promise((resolve, reject) => {
    const element = Object.assign(document.createElement(tag), attributes);
    element.onload = resolve;
    element.onerror = () => { element.remove(); reject(new Error(`Could not load ${element.src || element.href}`)); };
    document.head.append(element);
  });
}

function loadLeaflet() {
  leafletPromise ??= Promise.all([
    addTag('link', {
      rel: 'stylesheet', href: `${LEAFLET}.css`, crossOrigin: '',
      integrity: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='
    }),
    addTag('script', {
      src: `${LEAFLET}.js`, crossOrigin: '',
      integrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
    })
  ]).then(() => window.L).catch(error => { leafletPromise = null; throw error; });
  return leafletPromise;
}

export function loadShapes() {
  shapesPromise ??= fetch(new URL('../data/las-pinas-barangays.geojson', import.meta.url))
    .then(response => {
      if (!response.ok) throw new Error('Could not load the barangay outlines.');
      return response.json();
    })
    .catch(error => { shapesPromise = null; throw error; });
  return shapesPromise;
}

// Draws the city in `element`. onSelect(name) runs when a barangay is clicked.
export async function createMap(element, { onSelect, onPinClick, bottomSpace = 0 } = {}) {
  const [L, shapes] = await Promise.all([loadLeaflet(), loadShapes()]);
  const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = L.map(element, { attributionControl: false, scrollWheelZoom: false, zoomSnap: 0.25, zoomAnimation: animate, fadeAnimation: animate });
  L.control.attribution({ prefix: false }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);

  const layers = new Map();
  let selected = '';
  const styleFor = name => !selected ? STYLES.normal : name === selected ? STYLES.selected : STYLES.faded;
  const outlines = L.geoJSON(shapes, {
    style: () => STYLES.normal,
    onEachFeature(feature, layer) {
      const { name } = feature.properties;
      layers.set(name, layer);
      layer.bindTooltip(escapeHTML(name), { sticky: true });
      layer.on({
        mouseover: () => { if (name !== selected) layer.setStyle(STYLES.hover); },
        mouseout: () => layer.setStyle(styleFor(name)),
        click: () => onSelect?.(name)
      });
    }
  }).addTo(map);

  const cityBounds = outlines.getBounds();
  const fit = (bounds, options) => map.fitBounds(bounds,
    { paddingTopLeft: [18, 18], paddingBottomRight: [18, 18 + bottomSpace], ...options });
  fit(cityBounds, { animate: false });
  map.setMaxBounds(cityBounds.pad(0.6));
  map.setMinZoom(11);
  // Pins have their own layer above the outlines, so a highlight never covers them.
  map.createPane('pins').style.zIndex = 450;
  const pins = L.layerGroup().addTo(map);

  // Keep the map correct when its container changes size.
  new ResizeObserver(() => {
    map.invalidateSize();
    fit(selected ? layers.get(selected).getBounds() : cityBounds, { animate: false });
  }).observe(element);

  return {
    // Highlight one barangay, or pass '' to show the whole city again.
    select(name) {
      selected = layers.has(name) ? name : '';
      layers.forEach((layer, key) => layer.setStyle(styleFor(key)));
      if (selected) layers.get(selected).bringToFront();
      fit(selected ? layers.get(selected).getBounds() : cityBounds, { animate });
    },
    // cafes: [{ id, name, latitude, longitude }]. Cafes without a location are skipped.
    setPins(cafes) {
      pins.clearLayers();
      cafes.filter(c => c.latitude != null && c.longitude != null).forEach(cafe => {
        const pin = L.circleMarker([Number(cafe.latitude), Number(cafe.longitude)],
          { pane: 'pins', radius: 8, color: '#fffaf0', weight: 3, fillColor: '#a0432f', fillOpacity: 1, bubblingMouseEvents: false });
        if (cafe.name) pin.bindTooltip(escapeHTML(cafe.name));
        if (onPinClick) pin.on('click', () => onPinClick(cafe.id));
        pin.addTo(pins);
      });
    }
  };
}
