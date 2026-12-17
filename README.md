# SunsetCalc

A map that shows which side of the horizon the sun rises and sets on anywhere in the world, plus exact sunrise and sunset times for any date.

**Live app: [sunset.sapp.gratis](https://sunset.sapp.gratis)**

![SunsetCalc: Rome, 17 December](docs/screenshot.jpg)

## Features

- **Full-screen map** (OpenStreetMap + Leaflet). Click anywhere to drop a point, and a sun diagram is drawn on top of the map:
  - sunrise and sunset rays with time and azimuth;
  - the sun's daily path with hour marks (the higher the sun, the closer to the center);
  - the sun's position at the selected moment and the shadow cast by a vertical object.
- **Sunrise and sunset times**, solar noon, day length and its change from the previous day, golden hour, civil twilight.
- **Times in the selected point's time zone**; if it differs from yours, your local time is shown too.
- **Your location** is detected by the browser on start; without access the map opens on Rome.
- **Polar day and polar night** are handled explicitly.
- **Phone compass**: a heading cone on the map and hints on how many degrees to turn towards sunrise or sunset. Open the page with `?debug=1` to see raw sensor data.
- **English and Russian** UI, switchable on the fly.
- **Responsive layout**: on phones the panel becomes a bottom sheet.
- **Installable as an app (PWA)** on Android and iOS; map areas you have already viewed work offline.

All calculations run in the browser, with no backend or external APIs (apart from map tiles).

## Tech stack

Vue 3, PrimeVue 4 (Aura theme), Leaflet, [SunCalc](https://github.com/mourner/suncalc) 2.x, [tz-lookup](https://github.com/darkskyapp/tz-lookup-oss), Vite, vite-plugin-pwa.

## Getting started

Requires Node.js 20+.

```bash
npm install
npm run dev        # http://localhost:5173
```

Build and check the production version (the service worker exists only there):

```bash
npm run build
npm run preview    # http://localhost:4173
```

Installing on a phone, geolocation and the compass require the site to be served over HTTPS (`localhost` is the exception).

App icons are generated from `public/logo.svg`:

```bash
npx pwa-assets-generator --override
```

## Project structure

| Path | Contents |
| --- | --- |
| `src/lib/sun.js` | sun calculations, time zone handling |
| `src/lib/i18n.js` | EN/RU translations |
| `src/lib/compass.js` | compass from orientation sensors |
| `src/lib/install.js` | PWA install flow |
| `src/components/SunMap.vue` | map and sun diagram |
| `src/components/SidePanel.vue` | side panel / mobile bottom sheet |
| `src/components/CompassControl.vue` | compass button and heading chip |
| `src/App.vue` | app state, geolocation |

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
