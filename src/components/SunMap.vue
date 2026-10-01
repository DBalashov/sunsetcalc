<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import L from 'leaflet';
import { formatTime, minutesOfDay } from '../lib/sun';
import { locale, t } from '../lib/i18n';
import { isMobile } from '../lib/media';

const props = defineProps({
  point: { type: Object, required: true }, // { lat, lng }
  day: { type: Object, default: null }, // результат computeDay
  sun: { type: Object, default: null }, // { bearing, altitude, time } для выбранного момента
  tz: { type: String, required: true },
  userLocation: { type: Object, default: null },
  heading: { type: Number, default: null }, // курс телефона (компас), градусы
});
const emit = defineEmits(['pick']);

const el = ref(null);
let map = null;
let overlay = null;
let userLayer = null;
let headingMarker = null;

const COLORS = {
  sunrise: '#f59e0b',
  sunset: '#e11d48',
  path: '#fbbf24',
  horizon: '#334155',
  sun: '#facc15',
};

onMounted(() => {
  map = L.map(el.value, {
    zoomControl: false,
    worldCopyJump: true,
    minZoom: 2,
  }).setView([props.point.lat, props.point.lng], 13);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);

  L.control.zoom({ position: 'bottomright' }).addTo(map);
  L.control.scale({ position: 'bottomright', imperial: false }).addTo(map);

  overlay = L.layerGroup().addTo(map);
  userLayer = L.layerGroup().addTo(map);

  map.on('click', (e) => emit('pick', e.latlng.wrap()));
  map.on('zoomend resize', draw);

  draw();
  drawUser();
  updateHeading();
});

onBeforeUnmount(() => {
  map?.remove();
  map = null;
});

watch(() => [props.point, props.day, props.sun, props.tz, locale.value, isMobile.value], draw);
watch(() => [props.userLocation, locale.value], drawUser);
watch(() => [props.heading, props.userLocation, props.point], updateHeading);

/**
 * Конус направления телефона — у синей точки пользователя, иначе у выбранной точки.
 * Маркер создаётся один раз, дальше меняется только CSS-поворот.
 */
function updateHeading() {
  if (!map) return;
  if (props.heading === null) {
    headingMarker?.remove();
    headingMarker = null;
    return;
  }
  const at = props.userLocation ?? props.point;
  if (!headingMarker) {
    headingMarker = L.marker([at.lat, at.lng], {
      interactive: false,
      keyboard: false,
      zIndexOffset: 1000,
      icon: L.divIcon({ className: 'map-label-anchor', iconSize: [0, 0], html: '<div class="heading-cone"></div>' }),
    }).addTo(map);
  } else {
    headingMarker.setLatLng([at.lat, at.lng]);
  }
  const cone = headingMarker.getElement()?.querySelector('.heading-cone');
  if (cone) cone.style.transform = `translate(-50%, -100%) rotate(${props.heading}deg)`;
}

function flyTo(lat, lng, zoom) {
  map?.flyTo([lat, lng], zoom ?? Math.max(map.getZoom(), 13), { duration: 1.2 });
}
defineExpose({ flyTo });

/** Радиус диаграммы в пикселях — от размера окна карты. */
function radius() {
  const size = map.getSize();
  return Math.min(size.x, size.y) * (isMobile.value ? 0.26 : 0.28);
}

/** Точка на экране в направлении bearing (градусы от севера) на расстоянии r пикселей. */
function polar(center, bearing, r) {
  const b = (bearing * Math.PI) / 180;
  return map.layerPointToLatLng(L.point(center.x + Math.sin(b) * r, center.y - Math.cos(b) * r));
}

/** Проекция положения солнца на диаграмму: зенит в центре, горизонт — окружность радиуса R. */
function skyPoint(center, R, bearing, altitude) {
  return polar(center, bearing, R * (1 - Math.max(0, altitude) / 90));
}

function label(latlng, html, cls) {
  return L.marker(latlng, {
    interactive: false,
    keyboard: false,
    icon: L.divIcon({ className: 'map-label-anchor', iconSize: [0, 0], html: `<div class="map-label ${cls}">${html}</div>` }),
  });
}

function draw() {
  if (!map || !overlay) return;
  overlay.clearLayers();

  const center = map.latLngToLayerPoint([props.point.lat, props.point.lng]);
  const R = radius();

  // горизонт
  const ring = [];
  for (let a = 0; a < 360; a += 3) ring.push(polar(center, a, R));
  L.polygon(ring, {
    color: COLORS.horizon, weight: 1.5, opacity: 0.55, dashArray: '4 6',
    fillColor: '#0f172a', fillOpacity: 0.06, interactive: false,
  }).addTo(overlay);

  // круги высоты 30° и 60°
  for (const alt of [30, 60]) {
    const r = R * (1 - alt / 90);
    const pts = [];
    for (let a = 0; a < 360; a += 4) pts.push(polar(center, a, r));
    L.polygon(pts, { color: COLORS.horizon, weight: 1, opacity: 0.25, fill: false, interactive: false }).addTo(overlay);
  }

  // стороны света
  for (const [i, name] of t('cardinal').entries()) {
    const bearing = i * 90;
    L.polyline([polar(center, bearing, R * 0.94), polar(center, bearing, R * 1.04)], {
      color: COLORS.horizon, weight: 2, opacity: 0.6, interactive: false,
    }).addTo(overlay);
    label(polar(center, bearing, R * 1.1), name, 'cardinal').addTo(overlay);
  }

  const day = props.day;
  if (day) {
    // траектория солнца
    for (const segment of day.path) {
      const pts = segment.map((p) => skyPoint(center, R, p.bearing, p.altitude));
      L.polyline(pts, { color: '#78350f', weight: 7, opacity: 0.18, interactive: false }).addTo(overlay);
      L.polyline(pts, { color: COLORS.path, weight: 3.5, opacity: 0.95, interactive: false }).addTo(overlay);

      // часовые отметки
      for (const p of segment) {
        if (minutesOfDay(new Date(p.t), props.tz) % 60 !== 0) continue;
        const ll = skyPoint(center, R, p.bearing, p.altitude);
        L.circleMarker(ll, { radius: 3, color: '#92400e', weight: 1, fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(overlay);
        // у самого горизонта подписи налезают на лучи рассвета/заката
        if (p.altitude > 4) label(ll, formatTime(new Date(p.t), props.tz).slice(0, 2), 'hour').addTo(overlay);
      }
    }

    if (day.sunrise) drawRay(center, R, day.sunrise, 'sunrise', t('sunrise'), COLORS.sunrise);
    if (day.sunset) drawRay(center, R, day.sunset, 'sunset', t('sunset'), COLORS.sunset);
  }

  // солнце в выбранный момент
  const sun = props.sun;
  if (sun && sun.altitude > -0.833) {
    const ll = skyPoint(center, R, sun.bearing, sun.altitude);
    L.polyline([map.layerPointToLatLng(center), ll], {
      color: COLORS.sun, weight: 2, opacity: 0.9, dashArray: '2 5', interactive: false,
    }).addTo(overlay);
    // тень от вертикального объекта — в противоположную сторону
    L.polyline([map.layerPointToLatLng(center), polar(center, (sun.bearing + 180) % 360, R * 0.35)], {
      color: '#1e293b', weight: 3, opacity: 0.45, interactive: false,
    }).addTo(overlay);
    L.circleMarker(ll, { radius: 16, stroke: false, fillColor: COLORS.sun, fillOpacity: 0.3, interactive: false }).addTo(overlay);
    L.circleMarker(ll, { radius: 9, color: '#b45309', weight: 2, fillColor: COLORS.sun, fillOpacity: 1, interactive: false }).addTo(overlay);
  }

  // выбранная точка
  L.circleMarker([props.point.lat, props.point.lng], {
    radius: 7, color: '#0f172a', weight: 3, fillColor: '#fff', fillOpacity: 1, interactive: false,
  }).addTo(overlay);
}

function drawRay(center, R, ev, cls, title, color) {
  const from = map.layerPointToLatLng(center);
  const reach = isMobile.value ? 1.22 : 1.3;
  const to = polar(center, ev.bearing, R * reach);
  L.polyline([from, to], { color: '#fff', weight: 8, opacity: 0.7, interactive: false }).addTo(overlay);
  L.polyline([from, to], { color, weight: 4.5, opacity: 1, interactive: false }).addTo(overlay);
  L.circleMarker(polar(center, ev.bearing, R), {
    radius: 6, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1, interactive: false,
  }).addTo(overlay);
  label(
    polar(center, ev.bearing, R * reach),
    `<span class="t">${title}</span><b>${formatTime(ev.time, props.tz)}</b><span class="a">${ev.bearing.toFixed(1)}°</span>`,
    cls,
  ).addTo(overlay);
}

function drawUser() {
  if (!map || !userLayer) return;
  userLayer.clearLayers();
  const u = props.userLocation;
  if (!u) return;
  if (u.accuracy && u.accuracy < 5000) {
    L.circle([u.lat, u.lng], { radius: u.accuracy, color: '#3b82f6', weight: 1, fillOpacity: 0.08, interactive: false }).addTo(userLayer);
  }
  L.circleMarker([u.lat, u.lng], { radius: 6, color: '#fff', weight: 2, fillColor: '#3b82f6', fillOpacity: 1 })
    .bindTooltip(t('youAreHere'))
    .addTo(userLayer);
}
</script>

<template>
  <div ref="el" class="sun-map" />
</template>

<style>
.sun-map {
  position: absolute;
  inset: 0;
  cursor: crosshair;
}
.sun-map.leaflet-container {
  cursor: crosshair;
  font-family: inherit;
}

.map-label-anchor {
  background: none;
  border: none;
}
.map-label {
  position: absolute;
  left: 0;
  top: 0;
  transform: translate(-50%, -50%);
  white-space: nowrap;
  pointer-events: none;
}
.map-label.cardinal {
  font-weight: 700;
  font-size: 15px;
  color: #0f172a;
  text-shadow: 0 0 3px #fff, 0 0 3px #fff, 0 0 3px #fff;
}
.map-label.hour {
  transform: translate(6px, -120%);
  font-size: 11px;
  font-weight: 600;
  color: #78350f;
  text-shadow: 0 0 2px #fff, 0 0 2px #fff, 0 0 2px #fff;
}
.map-label.sunrise,
.map-label.sunset {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 999px;
  color: #fff;
  font-size: 15px;
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.25);
}
.map-label.sunrise { background: #d97706; }
.map-label.sunset { background: #e11d48; }
.map-label .t { font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.9; }
.map-label b { font-size: 18px; }
.map-label .a { font-size: 13px; opacity: 0.9; }
</style>

<style>
/* приглушаем подложку, чтобы диаграмма солнца читалась лучше */
.sun-map .leaflet-tile-pane {
  filter: saturate(0.55) brightness(1.03);
}
</style>

<style>
.heading-cone {
  position: absolute;
  left: 0;
  top: 0;
  width: 150px;
  height: 120px;
  transform-origin: 50% 100%;
  pointer-events: none;
  background: radial-gradient(circle at 50% 100%, rgb(37 99 235 / 0.75), rgb(37 99 235 / 0.25) 55%, rgb(37 99 235 / 0) 72%);
  clip-path: polygon(50% 100%, 0 0, 100% 0);
}

@media (max-width: 768px) {
  /* нижний угол занят шторкой панели — переносим контролы наверх */
  .sun-map .leaflet-bottom.leaflet-right {
    top: 0;
    bottom: auto;
  }
  .sun-map .leaflet-control-scale {
    display: none;
  }
  .map-label.sunrise,
  .map-label.sunset {
    gap: 6px;
    padding: 4px 9px;
    font-size: 13px;
  }
  .map-label .t { display: none; }
  .map-label b { font-size: 15px; }
  .map-label .a { font-size: 12px; }
  .map-label.cardinal { font-size: 13px; }
  .map-label.hour { font-size: 10px; }
}
</style>
